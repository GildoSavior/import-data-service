import { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../../persistence/db.js";
import { sql } from "drizzle-orm";
import { ValidationError, NotFoundError } from "../errors/index.js";
import { ProductRepository } from "../../persistence/repositories/ProductRepository.js";

const seedHistorySchema = z.object({
  productId: z.number().int().positive(),
  prices: z.array(z.number().positive()).min(5),
  spreadDays: z.number().int().min(1).max(90).default(30),
});

const productRepo = new ProductRepository();

export async function debugRoutes(app: FastifyInstance): Promise<void> {
  // Injecta histórico simulado num produto (para testar detecção de oportunidades sem esperar 30 dias)
  app.post("/debug/seed-history", async (request) => {
    const parsed = seedHistorySchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Invalid payload", parsed.error.flatten());
    }
    const { productId, prices, spreadDays } = parsed.data;

    const product = await productRepo.findById(productId);
    if (!product) {
      throw new NotFoundError(`Product ${productId} not found`);
    }

    // Distribuir os preços uniformemente ao longo dos spreadDays passados
    const now = Date.now();
    const spreadMs = spreadDays * 24 * 3600 * 1000;
    const gap = spreadMs / prices.length;

    for (let i = 0; i < prices.length; i++) {
      const recordedAt = new Date(now - spreadMs + i * gap);
      await db.execute(sql`
        INSERT INTO price_history (product_id, price_usd, recorded_at)
        VALUES (${productId}, ${prices[i]!.toString()}, ${recordedAt.toISOString()})
      `);
    }

    return {
      ok: true,
      productId,
      inserted: prices.length,
      spreadDays,
      note: "The current product last_price_usd was NOT changed. To make it appear as an opportunity, ensure the last_price_usd is < 85% of the median of these injected prices, and that the product is 'last seen' within 24h.",
    };
  });

  // Força o last_seen_at do produto para agora (útil se um produto ficou stale)
  app.post("/debug/touch-product/:id", async (request) => {
    const id = parseInt((request.params as { id: string }).id, 10);
    if (isNaN(id)) throw new ValidationError("Invalid id");
    await db.execute(sql`UPDATE products SET last_seen_at = NOW() WHERE id = ${id}`);
    return { ok: true };
  });
}
