import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),

  DATABASE_URL: z.string().url().startsWith("postgresql://"),
  REDIS_URL: z.string().url().startsWith("redis://"),

  API_KEY: z.string().min(16, "API_KEY deve ter pelo menos 16 caracteres"),

  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(5),

  // Credenciais de marketplaces são opcionais nesta fase — serão obrigatórias
  // apenas quando os clientes forem implementados
  EBAY_CLIENT_ID: z.string().optional(),
  EBAY_CLIENT_SECRET: z.string().optional(),
  EBAY_MARKETPLACE_ID: z.string().default("EBAY_US"),
  AMAZON_ACCESS_KEY: z.string().optional(),
  AMAZON_SECRET_KEY: z.string().optional(),
  AMAZON_PARTNER_TAG: z.string().optional(),
  ALIEXPRESS_APP_KEY: z.string().optional(),
  ALIEXPRESS_APP_SECRET: z.string().optional(),
  ALIEXPRESS_ACCESS_TOKEN: z.string().optional(),

  // Cálculo de custo de importação para Angola
  EXCHANGE_RATE_USD_KZ: z.coerce.number().positive().default(1111),
  SHIPPING_USD_SMARTPHONE: z.coerce.number().nonnegative().default(40),
  SHIPPING_USD_LAPTOP: z.coerce.number().nonnegative().default(150),
  SHIPPING_USD_TABLET: z.coerce.number().nonnegative().default(60),
  SHIPPING_USD_DEFAULT: z.coerce.number().nonnegative().default(50),
  CUSTOMS_DUTY_PCT: z.coerce.number().min(0).max(100).default(16),
  CARD_LOADING_PCT: z.coerce.number().min(0).max(100).default(2),
  CARD_PURCHASE_PCT: z.coerce.number().min(0).max(100).default(3),
  IVA_ON_CARD_FEES_PCT: z.coerce.number().min(0).max(100).default(14),

  // Telegram (usado pelo n8n, não pelo próprio backend)
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_CHAT_ID: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("❌ Invalid environment configuration:\n");
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
    }
    console.error("\nCheck your .env file against .env.example");
    process.exit(1);
  }
  return parsed.data;
}

export const env = loadEnv();
