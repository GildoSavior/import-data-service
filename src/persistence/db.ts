import { drizzle, PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "../config/env.js";
import { logger } from "../observability/logger.js";
import * as schema from "./schema.js";

const client = postgres(env.DATABASE_URL, {
  max: 10, // pool size
  idle_timeout: 20,
  connect_timeout: 10,
  onnotice: (notice) => logger.debug({ notice }, "postgres notice"),
});

export const db: PostgresJsDatabase<typeof schema> = drizzle(client, {
  schema,
  logger: env.NODE_ENV === "development",
});

export async function closeDb(): Promise<void> {
  await client.end({ timeout: 5 });
}

// Health check dedicado (para o /ready evoluir depois)
export async function pingDb(): Promise<boolean> {
  try {
    await client`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
