import { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";
import { AppError, ValidationError } from "../errors/index.js";

interface ErrorResponse {
  error: string;
  message: string;
  details?: unknown;
  requestId?: string;
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    // 1. Erros da nossa hierarquia
    if (error instanceof AppError) {
      request.log.warn(
        { err: error, code: error.code, statusCode: error.statusCode },
        "AppError thrown"
      );
      const body: ErrorResponse = {
        error: error.code,
        message: error.message,
      };
      if (error.details !== undefined) body.details = error.details;
      reply.code(error.statusCode).send(body);
      return;
    }

    // 2. ZodError (validação de schemas) → ValidationError
    if (error instanceof ZodError) {
      const validation = new ValidationError(
        "Invalid request payload",
        error.flatten()
      );
      request.log.warn({ err: validation }, "Zod validation failed");
      reply.code(validation.statusCode).send({
        error: validation.code,
        message: validation.message,
        details: validation.details,
      });
      return;
    }

    // 3. Rate limit do Fastify
    if (error.statusCode === 429) {
      request.log.warn({ url: request.url }, "Rate limit exceeded");
      reply.code(429).send({
        error: "rate_limit_exceeded",
        message: "Too many requests, slow down",
      });
      return;
    }

    // 4. Validação nativa do Fastify (ajv)
    if (error.validation) {
      request.log.warn({ err: error }, "Request validation failed");
      reply.code(400).send({
        error: "validation_error",
        message: "Invalid request",
        details: error.validation,
      });
      return;
    }

    // 5. Erros com statusCode conhecido (4xx) — repassar sem vazar detalhes internos
    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      request.log.warn({ err: error }, "Client error");
      reply.code(error.statusCode).send({
        error: error.name || "client_error",
        message: error.message,
      });
      return;
    }

    // 6. Tudo o resto = 500 (não vazar detalhes internos em produção)
    request.log.error({ err: error }, "Unhandled internal error");
    reply.code(500).send({
      error: "internal_error",
      message: "Internal server error",
    });
  });

  // 404 uniforme com o mesmo formato
  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send({
      error: "not_found",
      message: `Route ${request.method} ${request.url} not found`,
    });
  });
}
