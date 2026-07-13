import { FastifyInstance } from "fastify";
import { randomUUID } from "crypto";
import { searchQueue } from "../../queue/queue.js";
import { JOB_NAMES } from "../../queue/jobs.js";
import {
  echoJobRequestSchema,
  jobIdParamSchema,
} from "../schemas/jobs.schema.js";
import { ValidationError, NotFoundError } from "../errors/index.js";

const PRIORITY_MAP = { low: 100, normal: 50, high: 10 } as const;

export async function jobsRoutes(app: FastifyInstance): Promise<void> {
  // POST /jobs/echo — enfileira um job de teste
  app.post("/jobs/echo", async (request, reply) => {
    const parsed = echoJobRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Invalid payload", parsed.error.flatten());
    }

    const jobId = randomUUID();
    const { message, delayMs, priority } = parsed.data;

    await searchQueue.add(
      JOB_NAMES.ECHO,
      { message, delayMs },
      {
        jobId,
        priority: PRIORITY_MAP[priority],
      }
    );

    reply.code(202).send({
      jobId,
      status: "queued",
      priority,
    });
  });

  // GET /jobs/:id — estado do job
  app.get("/jobs/:id", async (request) => {
    const parsed = jobIdParamSchema.safeParse(request.params);
    if (!parsed.success) {
      throw new ValidationError("Invalid id", parsed.error.flatten());
    }

    const job = await searchQueue.getJob(parsed.data.id);
    if (!job) {
      throw new NotFoundError(`Job ${parsed.data.id} not found`);
    }

    const state = await job.getState();

    return {
      jobId: job.id,
      name: job.name,
      state, // waiting | active | completed | failed | delayed | paused
      progress: job.progress,
      attemptsMade: job.attemptsMade,
      failedReason: job.failedReason,
      timestamp: job.timestamp,
      processedOn: job.processedOn,
      finishedOn: job.finishedOn,
    };
  });

  // GET /jobs/:id/result — resultado (se completed)
  app.get("/jobs/:id/result", async (request, reply) => {
    const parsed = jobIdParamSchema.safeParse(request.params);
    if (!parsed.success) {
      throw new ValidationError("Invalid id", parsed.error.flatten());
    }

    const job = await searchQueue.getJob(parsed.data.id);
    if (!job) {
      throw new NotFoundError(`Job ${parsed.data.id} not found`);
    }

    const state = await job.getState();
    if (state !== "completed") {
      reply.code(409).send({
        error: "not_ready",
        message: `Job is ${state}, not completed`,
        state,
      });
      return;
    }

    return {
      jobId: job.id,
      state,
      result: job.returnvalue,
    };
  });
}
