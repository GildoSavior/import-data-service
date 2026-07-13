import { FastifyInstance } from "fastify";
import postgres from "postgres";
import { Redis } from "ioredis";
import { env } from "../../config/env.js";

interface CheckResult {
  ok: boolean;
  latencyMs?: number;
  error?: string;
}

async function checkPostgres(): Promise<CheckResult> {
  const start = Date.now();
  const sql = postgres(env.DATABASE_URL, { max: 1, connect_timeout: 3 });
  try {
    await sql`SELECT 1`;
    return { ok: true, latencyMs: Date.now() - start };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    await sql.end({ timeout: 1 });
  }
}

async function checkRedis(): Promise<CheckResult> {
  const start = Date.now();
  const redis = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    connectTimeout: 3000,
    maxRetriesPerRequest: 1,
  });
  try {
    await redis.connect();
    await redis.ping();
    return { ok: true, latencyMs: Date.now() - start };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    redis.disconnect();
  }
}

export async function readyRoutes(app: FastifyInstance): Promise<void> {
  app.get("/ready", async (_request, reply) => {
    const [postgres, redis] = await Promise.all([
      checkPostgres(),
      checkRedis(),
    ]);

    const allOk = postgres.ok && redis.ok;
    const statusCode = allOk ? 200 : 503;

    reply.code(statusCode).send({
      status: allOk ? "ready" : "not_ready",
      timestamp: new Date().toISOString(),
      checks: { postgres, redis },
    });
  });
}
