import { FastifyInstance } from "fastify";
import { db } from "../../persistence/db.js";
import { products, priceHistory } from "../../persistence/schema.js";
import { count, desc } from "drizzle-orm";

export async function dbTestRoutes(app: FastifyInstance): Promise<void> {
  // Insert de teste + leitura de volta
  app.post("/db-test/seed", async () => {
    const [inserted] = await db
      .insert(products)
      .values({
        marketplace: "ebay",
        externalId: `test-${Date.now()}`,
        title: "Test iPhone 15 128GB",
        productUrl: "https://ebay.com/test",
        seller: "test_seller",
        sellerRating: "99.5",
        sellerReviewCount: 1234,
        condition: "new",
        lastPriceUsd: "749.00",
        lastShippingUsd: "25.00",
        metadata: { test: true, source: "db-test" },
      })
      .returning();

    await db.insert(priceHistory).values({
      productId: inserted.id,
      priceUsd: "749.00",
      shippingUsd: "25.00",
    });

    return { ok: true, product: inserted };
  });

  // Contagem de linhas nas tabelas
  app.get("/db-test/count", async () => {
    const [productCount] = await db
      .select({ count: count() })
      .from(products);
    const [priceCount] = await db
      .select({ count: count() })
      .from(priceHistory);
    return {
      products: productCount?.count ?? 0,
      priceHistory: priceCount?.count ?? 0,
    };
  });

  // Listar últimos 10 products
  app.get("/db-test/latest", async () => {
    const rows = await db
      .select()
      .from(products)
      .orderBy(desc(products.lastSeenAt))
      .limit(10);
    return { rows };
  });

  // Limpar tudo (útil em dev)
  app.delete("/db-test/reset", async () => {
    await db.delete(priceHistory);
    await db.delete(products);
    return { ok: true };
  });
}
