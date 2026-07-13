import { Redis } from "ioredis";
import { env } from "../config/env.js";
import { logger } from "../observability/logger.js";

// Conexão principal (comandos gerais, cache, etc.)
export const redis: Redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null, // requisito do BullMQ
  enableReadyCheck: true,
  lazyConnect: false,
});

redis.on("connect", () => logger.info("Redis: connected"));
redis.on("ready", () => logger.info("Redis: ready"));
redis.on("error", (err) => logger.error({ err }, "Redis: error"));
redis.on("close", () => logger.warn("Redis: connection closed"));
redis.on("reconnecting", () => logger.warn("Redis: reconnecting"));

/**
 * Cria uma conexão duplicada. BullMQ workers e QueueEvents exigem
 * suas próprias conexões (não podem partilhar com Queue).
 */
export function duplicateRedis(): Redis {
  return redis.duplicate();
}

export async function closeRedis(): Promise<void> {
  await redis.quit();
}

export async function pingRedis(): Promise<boolean> {
  try {
    const pong = await redis.ping();
    return pong === "PONG";
  } catch {
    return false;
  }
}
