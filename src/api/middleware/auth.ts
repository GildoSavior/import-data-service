import { FastifyInstance, FastifyRequest } from "fastify";
import { timingSafeEqual } from "crypto";
import { env } from "../../config/env.js";
import { UnauthorizedError } from "../errors/index.js";

const PUBLIC_ROUTES = new Set(["/health", "/ready", "/metrics"]);

function isPublicRoute(url: string): boolean {
  const path = url.split("?")[0];
  return PUBLIC_ROUTES.has(path);
}

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

function extractApiKey(request: FastifyRequest): string | undefined {
  const header = request.headers["x-api-key"];
  if (typeof header === "string" && header.length > 0) return header;

  const query = (request.query as Record<string, unknown> | undefined)?.apiKey;
  if (typeof query === "string" && query.length > 0) return query;

  return undefined;
}

async function apiKeyGuard(request: FastifyRequest): Promise<void> {
  if (isPublicRoute(request.url)) return;

  const provided = extractApiKey(request);
  if (!provided) {
    throw new UnauthorizedError("Missing X-API-Key header or apiKey query parameter");
  }
  if (!safeCompare(provided, env.API_KEY)) {
    throw new UnauthorizedError("Invalid API key");
  }
}

export async function registerAuth(app: FastifyInstance): Promise<void> {
  app.addHook("onRequest", apiKeyGuard);
}
