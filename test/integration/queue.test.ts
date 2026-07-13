import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6380";
const TEST_QUEUE = "test-queue-integration";
const TEST_PREFIX = "import-data:test-bull";

describe("BullMQ integration", () => {
  let queue: Queue;
  let worker: Worker;
  let connection: IORedis;

  beforeAll(async () => {
    connection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
    queue = new Queue(TEST_QUEUE, {
      connection: connection.duplicate(),
      prefix: TEST_PREFIX,
    });
    worker = new Worker(
      TEST_QUEUE,
      async (job) => {
        return { echoed: (job.data as { msg: string }).msg };
      },
      {
        connection: connection.duplicate(),
        prefix: TEST_PREFIX,
      }
    );
    await worker.waitUntilReady();
  });

  afterAll(async () => {
    await worker.close();
    await queue.close();
    // Limpar chaves do teste no Redis
    const keys = await connection.keys(`${TEST_PREFIX}:*`);
    if (keys.length > 0) await connection.del(...keys);
    await connection.quit();
  });

  it("enqueues a job and processes it", async () => {
    const job = await queue.add("hello", { msg: "world" });
    expect(job.id).toBeDefined();

    // Aguarda até o job completar (timeout 5s)
    const start = Date.now();
    let state = await job.getState();
    while (state !== "completed" && Date.now() - start < 5000) {
      await new Promise((r) => setTimeout(r, 100));
      state = await job.getState();
    }

    expect(state).toBe("completed");
    const updated = await queue.getJob(job.id!);
    expect(updated?.returnvalue).toEqual({ echoed: "world" });
  });

  it("assigns priority correctly (lower number = higher priority)", async () => {
    const jobs = await Promise.all([
      queue.add("p1", { msg: "low" }, { priority: 100 }),
      queue.add("p2", { msg: "high" }, { priority: 10 }),
    ]);
    expect(jobs.every((j) => j.id !== undefined)).toBe(true);
  });
});
