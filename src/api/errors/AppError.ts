export interface AppErrorOptions {
  code: string;
  message: string;
  statusCode: number;
  details?: unknown;
  cause?: unknown;
}

export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(options: AppErrorOptions) {
    super(options.message, { cause: options.cause });
    this.name = "AppError";
    this.code = options.code;
    this.statusCode = options.statusCode;
    this.details = options.details;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super({
      code: "validation_error",
      message,
      statusCode: 400,
      details,
    });
    this.name = "ValidationError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Missing or invalid API key") {
    super({
      code: "unauthorized",
      message,
      statusCode: 401,
    });
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Access denied") {
    super({
      code: "forbidden",
      message,
      statusCode: 403,
    });
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super({
      code: "not_found",
      message,
      statusCode: 404,
    });
    this.name = "NotFoundError";
  }
}

export class ConflictError extends AppError {
  constructor(message: string, details?: unknown) {
    super({
      code: "conflict",
      message,
      statusCode: 409,
      details,
    });
    this.name = "ConflictError";
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many requests") {
    super({
      code: "rate_limit_exceeded",
      message,
      statusCode: 429,
    });
    this.name = "RateLimitError";
  }
}

export class UpstreamError extends AppError {
  constructor(message: string, details?: unknown, cause?: unknown) {
    super({
      code: "upstream_error",
      message,
      statusCode: 502,
      details,
      cause,
    });
    this.name = "UpstreamError";
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message: string, details?: unknown) {
    super({
      code: "service_unavailable",
      message,
      statusCode: 503,
      details,
    });
    this.name = "ServiceUnavailableError";
  }
}
