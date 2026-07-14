import "dotenv/config";
import postgres from "postgres";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";

async function main(): Promise<void> {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error("DATABASE_URL required");
    process.exit(1);
  }

  const client = postgres(dbUrl, { max: 1 });
  const migrationsDir = "./src/persistence/migrations";
  const rawMigrations = readdirSync(migrationsDir)
    .filter((f) => f.endsWith("_raw.sql") || f.startsWith("0001_"))
    .sort();

  console.log(`Found ${rawMigrations.length} raw migrations`);

  for (const file of rawMigrations) {
    if (file === "0000_" || !file.endsWith(".sql")) continue;
    const path = join(migrationsDir, file);
    const sql = readFileSync(path, "utf-8");
    console.log(`Applying ${file}...`);
    await client.unsafe(sql);
    console.log(`  ✅ ${file}`);
  }

  await client.end();
  console.log("Raw migrations complete");
}

void main();
