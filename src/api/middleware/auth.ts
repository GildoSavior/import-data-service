import { FastifyInstance, FastifyRequest } from "fastify";
import { timingSafeEqual } from "crypto";
import { env } from "../../config/env.js";
import { UnauthorizedError } from "../errors/index.js";

const PUBLIC_ROUTES = new Set(["/health", "/ready", "/metrics"]);

function isPublicRoute(url: string): boolean {
  // Retira query string
  const path = url.split("?")[0];
  return PUBLIC_ROUTES.has(path);
}

function safeCompare(a: string, b: string): boolean {
  // Se comprimentos diferem, ainda comparamos versões preenchidas
  // para manter timing constante (não retorna cedo).
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    // Faz uma comparação dummy para não vazar timing
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

async function apiKeyGuard(request: FastifyRequest): Promise<void> {
  if (isPublicRoute(request.url)) {
    return;
  }

  const provided = request.headers["x-api-key"];

  if (typeof provided !== "string" || provided.length === 0) {
    throw new UnauthorizedError("Missing X-API-Key header");
  }

  if (!safeCompare(provided, env.API_KEY)) {
    throw new UnauthorizedError("Invalid API key");
  }
}

export async function registerAuth(app: FastifyInstance): Promise<void> {
  app.addHook("onRequest", apiKeyGuard);
}
