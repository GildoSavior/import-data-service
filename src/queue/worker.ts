import { Worker, Job } from "bullmq";
import { duplicateRedis } from "../infra/redis.js";
import { logger } from "../observability/logger.js";
import { env } from "../config/env.js";
import { QUEUE_NAME, QUEUE_PREFIX, RATE_LIMITS } from "./queue.js";
import {
  JOB_NAMES,
  EchoPayload,
  EchoResult,
  SearchPayload,
  SearchResult,
} from "./jobs.js";
import { getClient } from "../clients/index.js";
import { ProductRepository } from "../persistence/repositories/ProductRepository.js";
import { SearchJobRepository } from "../persistence/repositories/SearchJobRepository.js";

const productRepo = new ProductRepository();
const jobRepo = new SearchJobRepository();

// ---------- Echo handler ----------
async function processEcho(job: Job<EchoPayload>): Promise<EchoResult> {
  const start = Date.now();
  const log = logger.child({ jobId: job.id, jobName: job.name });

  log.info({ payload: job.data }, "Processing echo job");
  await job.updateProgress(10);

  if (job.data.delayMs && job.data.delayMs > 0) {
    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(job.data.delayMs ?? 0, 30_000))
    );
  }
  await job.updateProgress(90);

  const result: EchoResult = {
    echoed: job.data.message,
    processedAt: new Date().toISOString(),
    durationMs: Date.now() - start,
  };

  log.info({ result }, "Echo job completed");
  return result;
}

// ---------- Search handler ----------
async function processSearchJob(job: Job<SearchPayload>): Promise<SearchResult> {
  const start = Date.now();
  const { jobId, marketplace, query, maxResults, filters } = job.data;
  const log = logger.child({ jobId, marketplace, query });

  log.info({ maxResults }, "Search job started");
  await jobRepo.markRunning(jobId);
  await job.updateProgress(10);

  try {
    const client = getClient(marketplace);
    const results = await client.search({ query, maxResults, filters });
    await job.updateProgress(60);

    log.info({ count: results.length }, "Persisting products");
    const productIds = await productRepo.upsertMany(results);
    await job.updateProgress(90);

    await jobRepo.markCompleted(jobId, results.length);
    const durationMs = Date.now() - start;

    log.info({ resultCount: results.length, durationMs }, "Search job completed");

    return {
      jobId,
      marketplace,
      query,
      resultCount: results.length,
      productIds,
      results,
      durationMs,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    log.error({ err: errMsg }, "Search job failed");
    await jobRepo.markFailed(jobId, errMsg);
    throw err; // BullMQ vai fazer retry se attempts < max
  }
}

// ---------- Dispatcher ----------
async function processJob(job: Job): Promise<unknown> {
  switch (job.name) {
    case JOB_NAMES.ECHO:
      return processEcho(job as Job<EchoPayload>);
    case JOB_NAMES.SEARCH:
      return processSearchJob(job as Job<SearchPayload>);
    default:
      throw new Error(`Unknown job name: ${job.name}`);
  }
}

// Usar o rate limiter mais restritivo (Amazon) como default global.
// Rate limiting fino por marketplace faz-se no cliente (futuro).
export const searchWorker = new Worker(QUEUE_NAME, processJob, {
  connection: duplicateRedis(),
  prefix: QUEUE_PREFIX,
  concurrency: env.WORKER_CONCURRENCY,
  limiter: {
    max: RATE_LIMITS.ebay.max,
    duration: RATE_LIMITS.ebay.durationMs,
  },
});

searchWorker.on("ready", () => {
  logger.info(
    {
      concurrency: env.WORKER_CONCURRENCY,
      limiter: `${RATE_LIMITS.ebay.max}/${RATE_LIMITS.ebay.durationMs}ms`,
    },
    "🔧 Worker ready and listening"
  );
});

searchWorker.on("error", (err) => {
  logger.error({ err }, "Worker error");
});

searchWorker.on("failed", (job, err) => {
  logger.error(
    { jobId: job?.id, jobName: job?.name, err: err.message },
    "Worker: job failed"
  );
});

export async function closeWorker(): Promise<void> {
  await searchWorker.close();
}
