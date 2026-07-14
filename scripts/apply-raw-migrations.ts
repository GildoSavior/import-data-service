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
  // Ficheiros SQL criados manualmente (views etc.), fora do fluxo drizzle-kit.
  // Convenção: terminam em "_view.sql" ou "_raw.sql". NÃO usar prefixos
  // numéricos como filtro — colidem com migrations geradas pelo drizzle-kit.
  const rawMigrations = readdirSync(migrationsDir)
    .filter((f) => f.endsWith("_raw.sql") || f.endsWith("_view.sql"))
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
