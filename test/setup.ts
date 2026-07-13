import "dotenv/config";

if (!process.env.TEST_DATABASE_URL) {
  console.warn(
    "⚠️  TEST_DATABASE_URL not set. Integration tests will be skipped."
  );
}
