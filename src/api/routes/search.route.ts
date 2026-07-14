import { FastifyInstance } from "fastify";
import { randomUUID } from "crypto";
import { searchQueue } from "../../queue/queue.js";
import { JOB_NAMES } from "../../queue/jobs.js";
import { SearchJobRepository } from "../../persistence/repositories/SearchJobRepository.js";
import {
  searchRequestSchema,
  searchBatchRequestSchema,
} from "../schemas/search.schema.js";
import { ValidationError } from "../errors/index.js";

const PRIORITY_MAP = { low: 100, normal: 50, high: 10 } as const;
const jobRepo = new SearchJobRepository();

export async function searchRoutes(app: FastifyInstance): Promise<void> {
  // POST /search — enfileira uma busca
  app.post("/search", async (request, reply) => {
    const parsed = searchRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Invalid payload", parsed.error.flatten());
    }

    const jobId = randomUUID();
    const { marketplace, query, maxResults, filters, priority } = parsed.data;

    // 1. Registar em search_jobs
    await jobRepo.create({ id: jobId, marketplace, query });

    // 2. Enfileirar
    await searchQueue.add(
      JOB_NAMES.SEARCH,
      { jobId, marketplace, query, maxResults, filters },
      {
        jobId,
        priority: PRIORITY_MAP[priority],
      }
    );

    reply.code(202).send({
      jobId,
      status: "queued",
      marketplace,
      query,
      priority,
    });
  });

  // POST /search/batch — enfileira várias buscas de uma vez
  app.post("/search/batch", async (request, reply) => {
    const parsed = searchBatchRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Invalid payload", parsed.error.flatten());
    }

    const items = await Promise.all(
      parsed.data.map(async (item) => {
        const jobId = randomUUID();
        await jobRepo.create({
          id: jobId,
          marketplace: item.marketplace,
          query: item.query,
        });
        await searchQueue.add(
          JOB_NAMES.SEARCH,
          {
            jobId,
            marketplace: item.marketplace,
            query: item.query,
            maxResults: item.maxResults,
            filters: item.filters,
          },
          {
            jobId,
            priority: PRIORITY_MAP[item.priority],
          }
        );
        return { jobId, marketplace: item.marketplace, query: item.query };
      })
    );

    reply.code(202).send({
      jobs: items,
      total: items.length,
    });
  });
}
