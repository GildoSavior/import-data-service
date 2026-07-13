import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import {
  getTestDb,
  closeTestDb,
  truncateAll,
  isTestDbAvailable,
} from "../helpers/testDb.js";
import { ProductRepository } from "../../src/persistence/repositories/ProductRepository.js";
import { ProductUpsert } from "../../src/domain/Product.js";

describe.skipIf(!isTestDbAvailable())(
  "ProductRepository pagination & history (integration)",
  () => {
    let repo: ProductRepository;

    beforeAll(async () => {
      const db = await getTestDb();
      repo = new ProductRepository(db);
    });

    beforeEach(async () => {
      await truncateAll();
    });

    afterAll(async () => {
      await closeTestDb();
    });

    async function seedFive(): Promise<void> {
      const items: ProductUpsert[] = [
        {
          marketplace: "ebay",
          externalId: "e1",
          title: "eBay cheap",
          productUrl: "u1",
          priceUsd: 50,
          sellerRating: 98,
        },
        {
          marketplace: "ebay",
          externalId: "e2",
          title: "eBay mid",
          productUrl: "u2",
          priceUsd: 200,
          sellerRating: 99.5,
        },
        {
          marketplace: "amazon",
          externalId: "a1",
          title: "Amazon expensive",
          productUrl: "u3",
          priceUsd: 800,
          sellerRating: 95,
        },
        {
          marketplace: "amazon",
          externalId: "a2",
          title: "Amazon mid",
          productUrl: "u4",
          priceUsd: 300,
          sellerRating: 97,
        },
        {
          marketplace: "aliexpress",
          externalId: "x1",
          title: "Ali cheap",
          productUrl: "u5",
          priceUsd: 30,
          sellerRating: 96,
        },
      ];
      await repo.upsertMany(items);
    }

    it("returns paginated results with total count", async () => {
      await seedFive();
      const result = await repo.findWithPagination({ limit: 2, offset: 0 });

      expect(result.total).toBe(5);
      expect(result.items).toHaveLength(2);
    });

    it("respects offset for subsequent pages", async () => {
      await seedFive();
      const page1 = await repo.findWithPagination({ limit: 2, offset: 0 });
      const page2 = await repo.findWithPagination({ limit: 2, offset: 2 });
      const page3 = await repo.findWithPagination({ limit: 2, offset: 4 });

      expect(page1.items).toHaveLength(2);
      expect(page2.items).toHaveLength(2);
      expect(page3.items).toHaveLength(1);

      const ids = [
        ...page1.items.map((i) => i.id),
        ...page2.items.map((i) => i.id),
        ...page3.items.map((i) => i.id),
      ];
      expect(new Set(ids).size).toBe(5); // sem duplicados
    });

    it("filters by marketplace", async () => {
      await seedFive();
      const result = await repo.findWithPagination({
        marketplace: "ebay",
        limit: 50,
        offset: 0,
      });
      expect(result.total).toBe(2);
      expect(result.items.every((i) => i.marketplace === "ebay")).toBe(true);
    });

    it("filters by price range", async () => {
      await seedFive();
      const result = await repo.findWithPagination({
        minPriceUsd: 100,
        maxPriceUsd: 500,
        limit: 50,
        offset: 0,
      });
      expect(result.total).toBe(2); // eBay mid (200) + Amazon mid (300)
      expect(
        result.items.every((i) => (i.lastPriceUsd ?? 0) >= 100 && (i.lastPriceUsd ?? 0) <= 500)
      ).toBe(true);
    });

    it("filters by minRating", async () => {
      await seedFive();
      const result = await repo.findWithPagination({
        minRating: 99,
        limit: 50,
        offset: 0,
      });
      expect(result.total).toBe(1); // só eBay mid (99.5)
      expect(result.items[0]?.sellerRating).toBeGreaterThanOrEqual(99);
    });

    it("sorts by price ascending", async () => {
      await seedFive();
      const result = await repo.findWithPagination({
        sort: "price_asc",
        limit: 50,
        offset: 0,
      });
      const prices = result.items.map((i) => i.lastPriceUsd ?? 0);
      const sorted = [...prices].sort((a, b) => a - b);
      expect(prices).toEqual(sorted);
    });

    it("returns price history in descending order", async () => {
      const [id] = await repo.upsertMany([
        {
          marketplace: "ebay",
          externalId: "h1",
          title: "H",
          productUrl: "u",
          priceUsd: 100,
        },
      ]);
      // Segundo snapshot (mesmo produto, preço diferente)
      await repo.upsertMany([
        {
          marketplace: "ebay",
          externalId: "h1",
          title: "H",
          productUrl: "u",
          priceUsd: 90,
        },
      ]);
      await repo.upsertMany([
        {
          marketplace: "ebay",
          externalId: "h1",
          title: "H",
          productUrl: "u",
          priceUsd: 85,
        },
      ]);

      const history = await repo.getPriceHistory(id!);
      expect(history).toHaveLength(3);
      // Mais recente primeiro
      expect(history[0]?.priceUsd).toBe(85);
      expect(history[2]?.priceUsd).toBe(100);
    });

    it("respects history limit", async () => {
      const [id] = await repo.upsertMany([
        {
          marketplace: "ebay",
          externalId: "hl",
          title: "H",
          productUrl: "u",
          priceUsd: 100,
        },
      ]);
      for (let i = 0; i < 5; i++) {
        await repo.upsertMany([
          {
            marketplace: "ebay",
            externalId: "hl",
            title: "H",
            productUrl: "u",
            priceUsd: 100 - i,
          },
        ]);
      }
      const history = await repo.getPriceHistory(id!, 3);
      expect(history).toHaveLength(3);
    });
  }
);
