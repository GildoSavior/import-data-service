import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { sql } from "drizzle-orm";
import {
  getTestDb,
  closeTestDb,
  truncateAll,
  isTestDbAvailable,
} from "../helpers/testDb.js";
import { ProductRepository } from "../../src/persistence/repositories/ProductRepository.js";
import { OpportunityRepository } from "../../src/persistence/repositories/OpportunityRepository.js";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

async function injectHistory(
  db: PostgresJsDatabase<Record<string, never>>,
  productId: number,
  prices: number[]
): Promise<void> {
  const now = Date.now();
  const spreadMs = 25 * 24 * 3600 * 1000; // 25 dias
  const gap = spreadMs / prices.length;
  for (let i = 0; i < prices.length; i++) {
    const recordedAt = new Date(now - spreadMs + i * gap);
    await db.execute(sql`
      INSERT INTO price_history (product_id, price_usd, recorded_at)
      VALUES (${productId}, ${prices[i]!.toString()}, ${recordedAt.toISOString()})
    `);
  }
}

describe.skipIf(!isTestDbAvailable())(
  "OpportunityRepository (integration)",
  () => {
    let productRepo: ProductRepository;
    let oppRepo: OpportunityRepository;
    let db: Awaited<ReturnType<typeof getTestDb>>;

    beforeAll(async () => {
      db = await getTestDb();
      productRepo = new ProductRepository(db);
      oppRepo = new OpportunityRepository(db);
    });

    beforeEach(async () => {
      await truncateAll();
    });

    afterAll(async () => {
      await closeTestDb();
    });

    it("returns product as opportunity when current price is >15% below median", async () => {
      const [id] = await productRepo.upsertMany([
        {
          marketplace: "ebay",
          externalId: "opp-1",
          title: "Big Discount Product",
          productUrl: "https://ebay.com/opp-1",
          seller: "big_seller",
          sellerRating: 98,
          sellerReviewCount: 500,
          condition: "new",
          priceUsd: 70, // <- muito abaixo da mediana
        },
      ]);

      // Histórico: mediana ~100
      await injectHistory(db as never, id!, [100, 100, 100, 100, 100, 100, 100]);

      const result = await oppRepo.findOpportunities({ limit: 10, offset: 0 });

      expect(result.total).toBe(1);
      expect(result.items[0]?.productId).toBe(id);
      expect(result.items[0]?.currentPriceUsd).toBe(70);
      expect(result.items[0]?.medianPriceUsd).toBe(100);
      expect(result.items[0]?.discountPct).toBeGreaterThan(15);
    });

    it("excludes products with low seller rating", async () => {
      const [id] = await productRepo.upsertMany([
        {
          marketplace: "ebay",
          externalId: "lowrating",
          title: "Bad Seller",
          productUrl: "https://ebay.com/lowrating",
          seller: "sketchy",
          sellerRating: 90, // <-- abaixo de 95
          sellerReviewCount: 500,
          condition: "new",
          priceUsd: 50,
        },
      ]);
      await injectHistory(db as never, id!, [100, 100, 100, 100, 100, 100]);

      const result = await oppRepo.findOpportunities({ limit: 10, offset: 0 });
      expect(result.total).toBe(0);
    });

    it("excludes products with low review count", async () => {
      const [id] = await productRepo.upsertMany([
        {
          marketplace: "ebay",
          externalId: "fewreviews",
          title: "Few Reviews",
          productUrl: "https://ebay.com/fewreviews",
          seller: "newby",
          sellerRating: 99,
          sellerReviewCount: 50, // <-- abaixo de 100
          condition: "new",
          priceUsd: 50,
        },
      ]);
      await injectHistory(db as never, id!, [100, 100, 100, 100, 100, 100]);

      const result = await oppRepo.findOpportunities({ limit: 10, offset: 0 });
      expect(result.total).toBe(0);
    });

    it("excludes products with too few history samples", async () => {
      const [id] = await productRepo.upsertMany([
        {
          marketplace: "ebay",
          externalId: "few-samples",
          title: "Not enough data",
          productUrl: "https://ebay.com/few-samples",
          seller: "seller",
          sellerRating: 99,
          sellerReviewCount: 500,
          condition: "new",
          priceUsd: 50,
        },
      ]);
      // Só 3 pontos - abaixo do mínimo de 5
      await injectHistory(db as never, id!, [100, 100, 100]);

      const result = await oppRepo.findOpportunities({ limit: 10, offset: 0 });
      expect(result.total).toBe(0);
    });

    it("filters by marketplace", async () => {
      const [ebayId] = await productRepo.upsertMany([
        {
          marketplace: "ebay",
          externalId: "e-opp",
          title: "eBay Opp",
          productUrl: "u",
          seller: "s",
          sellerRating: 99,
          sellerReviewCount: 500,
          condition: "new",
          priceUsd: 60,
        },
      ]);
      await injectHistory(db as never, ebayId!, [100, 100, 100, 100, 100, 100]);

      const result = await oppRepo.findOpportunities({
        marketplace: "ebay",
        limit: 10,
        offset: 0,
      });
      expect(result.total).toBe(1);

      const otherResult = await oppRepo.findOpportunities({
        marketplace: "amazon",
        limit: 10,
        offset: 0,
      });
      expect(otherResult.total).toBe(0);
    });

    it("filters by minDiscountPct", async () => {
      const [id] = await productRepo.upsertMany([
        {
          marketplace: "ebay",
          externalId: "mild-discount",
          title: "Mild",
          productUrl: "u",
          seller: "s",
          sellerRating: 99,
          sellerReviewCount: 500,
          condition: "new",
          priceUsd: 82, // ~18% desconto
        },
      ]);
      await injectHistory(db as never, id!, [100, 100, 100, 100, 100, 100]);

      // Threshold 25% — não deve mostrar
      const strict = await oppRepo.findOpportunities({
        minDiscountPct: 25,
        limit: 10,
        offset: 0,
      });
      expect(strict.total).toBe(0);

      // Threshold 15% — deve mostrar
      const loose = await oppRepo.findOpportunities({
        minDiscountPct: 15,
        limit: 10,
        offset: 0,
      });
      expect(loose.total).toBe(1);
    });

    it("orders by discount_pct DESC", async () => {
      const products = await productRepo.upsertMany([
        {
          marketplace: "ebay",
          externalId: "mild",
          title: "Mild",
          productUrl: "u1",
          seller: "s1",
          sellerRating: 99,
          sellerReviewCount: 500,
          condition: "new",
          priceUsd: 80, // ~20% off
        },
        {
          marketplace: "ebay",
          externalId: "huge",
          title: "Huge",
          productUrl: "u2",
          seller: "s2",
          sellerRating: 99,
          sellerReviewCount: 500,
          condition: "new",
          priceUsd: 40, // ~60% off
        },
      ]);
      await injectHistory(db as never, products[0]!, [100, 100, 100, 100, 100, 100]);
      await injectHistory(db as never, products[1]!, [100, 100, 100, 100, 100, 100]);

      const result = await oppRepo.findOpportunities({ limit: 10, offset: 0 });
      expect(result.items[0]?.title).toBe("Huge");
      expect(result.items[1]?.title).toBe("Mild");
    });
  }
);
