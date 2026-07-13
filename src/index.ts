import { buildServer } from "./api/server.js";
import { env } from "./config/env.js";
import { logger } from "./observability/logger.js";
import { searchWorker, closeWorker } from "./queue/worker.js";
import { closeQueue } from "./queue/queue.js";
import { closeRedis } from "./infra/redis.js";
import { closeDb } from "./persistence/db.js";

async function main(): Promise<void> {
  const app = await buildServer();

  try {
    await app.listen({ port: env.PORT, host: "0.0.0.0" });
    logger.info(
      { port: env.PORT, env: env.NODE_ENV, workerReady: searchWorker.isRunning() },
      "🚀 import-data-service is running"
    );
  } catch (err) {
    logger.error({ err }, "Failed to start server");
    process.exit(1);
  }

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, "Shutdown signal received");
    try {
      await app.close();
      logger.info("HTTP server closed");
      await closeWorker();
      logger.info("Worker closed");
      await closeQueue();
      logger.info("Queue closed");
      await closeDb();
      logger.info("Database connection closed");
      await closeRedis();
      logger.info("Redis connection closed");
      process.exit(0);
    } catch (err) {
      logger.error({ err }, "Error during shutdown");
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

void main();
