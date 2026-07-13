import { Worker, Job } from "bullmq";
import { duplicateRedis } from "../infra/redis.js";
import { logger } from "../observability/logger.js";
import { env } from "../config/env.js";
import { QUEUE_NAME, QUEUE_PREFIX } from "./queue.js";
import { JOB_NAMES, EchoPayload, EchoResult } from "./jobs.js";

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

// Dispatcher — decide qual handler chamar com base no nome do job
async function process(job: Job): Promise<unknown> {
  switch (job.name) {
    case JOB_NAMES.ECHO:
      return processEcho(job as Job<EchoPayload>);
    default:
      throw new Error(`Unknown job name: ${job.name}`);
  }
}

export const searchWorker = new Worker(QUEUE_NAME, process, {
  connection: duplicateRedis(),
  prefix: QUEUE_PREFIX,
  concurrency: env.WORKER_CONCURRENCY,
});

searchWorker.on("ready", () => {
  logger.info(
    { concurrency: env.WORKER_CONCURRENCY },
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
