import { Queue, QueueEvents } from "bullmq";
import { duplicateRedis } from "../infra/redis.js";
import { logger } from "../observability/logger.js";

export const QUEUE_NAME = "search-queue";
const QUEUE_PREFIX = "import-data:bull";

// Queue precisa da sua própria conexão
export const searchQueue = new Queue(QUEUE_NAME, {
  connection: duplicateRedis(),
  prefix: QUEUE_PREFIX,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 5_000 },
    removeOnComplete: { age: 3600, count: 1000 },
    removeOnFail: { age: 24 * 3600 },
  },
});

// QueueEvents também precisa da sua conexão dedicada
export const searchQueueEvents = new QueueEvents(QUEUE_NAME, {
  connection: duplicateRedis(),
  prefix: QUEUE_PREFIX,
});

searchQueueEvents.on("completed", ({ jobId }) => {
  logger.info({ jobId }, "Job completed");
});
searchQueueEvents.on("failed", ({ jobId, failedReason }) => {
  logger.error({ jobId, failedReason }, "Job failed");
});
searchQueueEvents.on("stalled", ({ jobId }) => {
  logger.warn({ jobId }, "Job stalled");
});

export async function closeQueue(): Promise<void> {
  await searchQueue.close();
  await searchQueueEvents.close();
}

export { QUEUE_PREFIX };
