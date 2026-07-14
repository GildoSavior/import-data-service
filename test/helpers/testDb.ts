import { readFileSync } from "fs";
import { sql } from "drizzle-orm";
import { drizzle, PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "../../src/persistence/schema.js";

let client: ReturnType<typeof postgres> | null = null;
let db: PostgresJsDatabase<typeof schema> | null = null;

export function isTestDbAvailable(): boolean {
  return typeof process.env.TEST_DATABASE_URL === "string";
}

export async function getTestDb(): Promise<PostgresJsDatabase<typeof schema>> {
  if (db) return db;

  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error("TEST_DATABASE_URL is required for integration tests");
  }

  client = postgres(url, { max: 1 });
  db = drizzle(client, { schema });

  await migrate(db, { migrationsFolder: "./src/persistence/migrations" });

  // Aplicar raw migrations (views etc.)
  const rawFiles = ["0001_opportunities_view.sql"];
  for (const file of rawFiles) {
    const rawSql = readFileSync(`./src/persistence/migrations/${file}`, "utf-8");
    await client!.unsafe(rawSql);
  }

  return db;
}

export async function closeTestDb(): Promise<void> {
  if (client) {
    await client.end();
    client = null;
    db = null;
  }
}

export async function truncateAll(): Promise<void> {
  const database = await getTestDb();
  // TRUNCATE com CASCADE limpa priceHistory pela FK
  await database.execute(
    sql`TRUNCATE TABLE price_history, products, search_jobs RESTART IDENTITY CASCADE`
  );
}
