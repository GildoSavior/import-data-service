import { FastifyInstance } from "fastify";
import { ProductRepository } from "../../persistence/repositories/ProductRepository.js";

const productRepo = new ProductRepository();

export async function dbTestRoutes(app: FastifyInstance): Promise<void> {
  app.post("/db-test/seed", async () => {
    const ids = await productRepo.upsertMany([
      {
        marketplace: "ebay",
        externalId: `test-${Date.now()}`,
        title: "Test iPhone 15 128GB",
        productUrl: "https://ebay.com/test",
        seller: "test_seller",
        sellerRating: 99.5,
        sellerReviewCount: 1234,
        condition: "new",
        priceUsd: 749.0,
        shippingUsd: 25.0,
        metadata: { test: true, source: "db-test" },
      },
    ]);
    const product = ids[0] !== undefined ? await productRepo.findById(ids[0]) : null;
    return { ok: true, product };
  });

  app.get("/db-test/count", async () => {
    const total = await productRepo.count();
    return { products: total };
  });

  app.get("/db-test/latest", async () => {
    const rows = await productRepo.findMany({ limit: 10 });
    return { rows };
  });

  app.delete("/db-test/reset", async () => {
    await productRepo.deleteAll();
    return { ok: true };
  });
}
