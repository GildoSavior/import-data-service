import "dotenv/config";

const nodeEnv = process.env.NODE_ENV;
const port = process.env.PORT;

console.log("🚀 import-data-service starting...");
console.log(`Environment: ${nodeEnv}`);
console.log(`Port: ${port}`);
console.log("✅ Skeleton ready. Next steps: docker-compose (Postgres + Redis)");
