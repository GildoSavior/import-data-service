import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import nock from "nock";
import { readFileSync } from "fs";
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { randomUUID } from "crypto";
import {
  getTestDb,
  closeTestDb,
  truncateAll,
  isTestDbAvailable,
} from "../helpers/testDb.js";
import { ProductRepository } from "../../src/persistence/repositories/ProductRepository.js";
import { SearchJobRepository } from "../../src/persistence/repositories/SearchJobRepository.js";
import { EbayClient } from "../../src/clients/ebay/EbayClient.js";
import { resetClientCache } from "../../src/clients/index.js";

const tokenResponse = JSON.parse(
  readFileSync("test/fixtures/ebay/token-response.json", "utf-8")
);
const searchResponse = JSON.parse(
  readFileSync("test/fixtures/ebay/search-iphone.json", "utf-8")
);

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6380";
const TEST_QUEUE = "search-flow-test";
const TEST_PREFIX = "import-data:test-search-flow";

describe.skipIf(!isTestDbAvailable())("Search flow end-to-end (integration)", () => {
  let queue: Queue;
  let worker: Worker;
  let connection: IORedis;
  let productRepo: ProductRepository;
  let jobRepo: SearchJobRepository;

  beforeAll(async () => {
    const db = await getTestDb();
    productRepo = new ProductRepository(db);
    jobRepo = new SearchJobRepository(db);

    connection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });

    queue = new Queue(TEST_QUEUE, {
      connection: connection.duplicate(),
      prefix: TEST_PREFIX,
    });

    // Worker inline com as dependências de teste
    worker = new Worker(
      TEST_QUEUE,
      async (job) => {
        const { jobId, query, maxResults, filters } = job.data as {
          jobId: string;
          query: string;
          maxResults: number;
          filters?: Record<string, unknown>;
        };
        await jobRepo.markRunning(jobId);
        try {
          const client = new EbayClient({ clientId: "t", clientSecret: "t" });
          const results = await client.search({ query, maxResults, filters: filters as never });
          const productIds = await productRepo.upsertMany(results);
          await jobRepo.markCompleted(jobId, results.length);
          return { jobId, resultCount: results.length, productIds };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          await jobRepo.markFailed(jobId, msg);
          throw err;
        }
      },
      { connection: connection.duplicate(), prefix: TEST_PREFIX }
    );
    await worker.waitUntilReady();
  });

  beforeEach(async () => {
    await truncateAll();
    resetClientCache();
    nock.disableNetConnect();
  });

  afterAll(async () => {
    await worker.close();
    await queue.close();
    const keys = await connection.keys(`${TEST_PREFIX}:*`);
    if (keys.length > 0) await connection.del(...keys);
    await connection.quit();
    nock.cleanAll();
    nock.enableNetConnect();
  });

  it("enqueues a search, worker runs it, products are persisted, job marked completed", async () => {
    nock("https://api.ebay.com")
      .post("/identity/v1/oauth2/token")
      .reply(200, tokenResponse);
    nock("https://api.ebay.com")
      .get("/buy/browse/v1/item_summary/search")
      .query(true)
      .reply(200, searchResponse);

    const jobId = randomUUID();
    await jobRepo.create({ id: jobId, marketplace: "ebay", query: "iphone 15" });

    const bullJob = await queue.add(
      "search",
      { jobId, marketplace: "ebay", query: "iphone 15", maxResults: 3 },
      { jobId }
    );

    // Espera completar (timeout 10s)
    const start = Date.now();
    let state = await bullJob.getState();
    while (state !== "completed" && state !== "failed" && Date.now() - start < 10_000) {
      await new Promise((r) => setTimeout(r, 100));
      state = await bullJob.getState();
    }

    expect(state).toBe("completed");

    // Confere DB: produtos persistidos
    const total = await productRepo.count();
    expect(total).toBe(3);

    // Confere search_jobs
    const searchJob = await jobRepo.findById(jobId);
    expect(searchJob?.status).toBe("completed");
    expect(searchJob?.resultCount).toBe(3);
  });

  it("marks job as failed if the client throws", async () => {
    // Sem mocks para o token → EbayAuth vai falhar (nock desabilita network)
    nock("https://api.ebay.com")
      .post("/identity/v1/oauth2/token")
      .reply(500, { error: "server_error" });

    const jobId = randomUUID();
    await jobRepo.create({ id: jobId, marketplace: "ebay", query: "boom" });

    const bullJob = await queue.add(
      "search",
      { jobId, marketplace: "ebay", query: "boom", maxResults: 3 },
      { jobId, attempts: 1 } // sem retries no teste
    );

    const start = Date.now();
    let state = await bullJob.getState();
    while (state !== "failed" && state !== "completed" && Date.now() - start < 10_000) {
      await new Promise((r) => setTimeout(r, 100));
      state = await bullJob.getState();
    }

    expect(state).toBe("failed");

    const searchJob = await jobRepo.findById(jobId);
    expect(searchJob?.status).toBe("failed");
    expect(searchJob?.errorMessage).toBeDefined();
  });
});
