import Fastify, { FastifyBaseLogger, FastifyInstance } from "fastify";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { logger } from "../observability/logger.js";
import { healthRoutes } from "./routes/health.route.js";
import { readyRoutes } from "./routes/ready.route.js";

export async function buildServer(): Promise<FastifyInstance> {
  const app = Fastify({
    // Cast avoids Fastify v4 narrowing FastifyInstance's logger generic to the
    // concrete pino type, which breaks assignability in contravariant positions.
    logger: logger as FastifyBaseLogger,
    trustProxy: true,
    bodyLimit: 1_048_576, // 1 MB
    disableRequestLogging: false,
  });

  await app.register(helmet, {
    contentSecurityPolicy: false, // API não serve HTML
  });

  await app.register(rateLimit, {
    max: 100,
    timeWindow: "1 minute",
    allowList: ["127.0.0.1"],
  });

  // Rotas
  await app.register(healthRoutes);
  await app.register(readyRoutes);

  // Error handler
  app.setErrorHandler((error, request, reply) => {
    request.log.error({ err: error }, "Unhandled error");
    const statusCode = error.statusCode ?? 500;
    reply.code(statusCode).send({
      error: statusCode >= 500 ? "internal_error" : error.name,
      message: statusCode >= 500 ? "Internal server error" : error.message,
    });
  });

  // 404 handler
  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send({
      error: "not_found",
      message: `Route ${request.method} ${request.url} not found`,
    });
  });

  return app;
}
