import Fastify, { FastifyBaseLogger, FastifyInstance } from "fastify";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { logger } from "../observability/logger.js";
import { registerAuth } from "./middleware/auth.js";
import { registerErrorHandler } from "./middleware/errorHandler.js";
import { healthRoutes } from "./routes/health.route.js";
import { readyRoutes } from "./routes/ready.route.js";
import { protectedRoutes } from "./routes/protected.route.js";
import { productsRoutes } from "./routes/products.route.js";
import { jobsRoutes } from "./routes/jobs.route.js";
import { registerBullBoard } from "./routes/bullBoard.route.js";
import { searchRoutes } from "./routes/search.route.js";
import { opportunitiesRoutes } from "./routes/opportunities.route.js";
import { debugRoutes } from "./routes/debug.route.js";
import { importCostRoutes } from "./routes/importCost.route.js";

export async function buildServer(): Promise<FastifyInstance> {
  const app = Fastify({
    // Cast avoids Fastify narrowing FastifyInstance's logger generic to the
    // concrete pino type, which breaks assignability in contravariant positions.
    loggerInstance: logger as FastifyBaseLogger,
    trustProxy: true,
    bodyLimit: 1_048_576, // 1 MB
  });

  await app.register(helmet, {
    contentSecurityPolicy: false, // Bull Board precisa de scripts inline
  });

  await app.register(rateLimit, {
    max: 100,
    timeWindow: "1 minute",
    allowList: ["127.0.0.1"],
  });

  // Error handler primeiro (para capturar erros do onRequest da auth)
  registerErrorHandler(app);

  // Auth guard (rotas públicas: /health, /ready, /metrics)
  await registerAuth(app);

  // Rotas públicas
  await app.register(healthRoutes);
  await app.register(readyRoutes);

  // Rotas protegidas
  await app.register(protectedRoutes);
  await app.register(productsRoutes);
  await app.register(jobsRoutes);
  await app.register(searchRoutes);
  await app.register(opportunitiesRoutes);
  await app.register(importCostRoutes);
  await app.register(debugRoutes);
  await registerBullBoard(app);

  return app;
}
