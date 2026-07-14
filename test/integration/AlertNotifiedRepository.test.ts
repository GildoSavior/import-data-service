import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import {
  getTestDb,
  closeTestDb,
  truncateAll,
  isTestDbAvailable,
} from "../helpers/testDb.js";
import { ProductRepository } from "../../src/persistence/repositories/ProductRepository.js";
import { AlertNotifiedRepository } from "../../src/persistence/repositories/AlertNotifiedRepository.js";

describe.skipIf(!isTestDbAvailable())(
  "AlertNotifiedRepository (integration)",
  () => {
    let productRepo: ProductRepository;
    let alertRepo: AlertNotifiedRepository;
    let productId: number;

    beforeAll(async () => {
      const db = await getTestDb();
      productRepo = new ProductRepository(db);
      alertRepo = new AlertNotifiedRepository(db);
    });

    beforeEach(async () => {
      await truncateAll();
      const [id] = await productRepo.upsertMany([
        {
          marketplace: "ebay",
          externalId: "alert-test",
          title: "Alert Test Product",
          productUrl: "https://ebay.com/alert-test",
          seller: "s",
          sellerRating: 99,
          sellerReviewCount: 500,
          condition: "new",
          priceUsd: 100,
        },
      ]);
      productId = id!;
    });

    afterAll(async () => {
      await closeTestDb();
    });

    it("wasNotified returns false initially", async () => {
      const result = await alertRepo.wasNotified(productId, "opportunity_detected");
      expect(result).toBe(false);
    });

    it("marks as notified and confirms with wasNotified", async () => {
      await alertRepo.markNotified(productId, "opportunity_detected", { source: "test" });
      const result = await alertRepo.wasNotified(productId, "opportunity_detected");
      expect(result).toBe(true);
    });

    it("markNotified is idempotent (safe to call multiple times)", async () => {
      await alertRepo.markNotified(productId, "opportunity_detected");
      await alertRepo.markNotified(productId, "opportunity_detected");
      await alertRepo.markNotified(productId, "opportunity_detected");
      const records = await alertRepo.findByProductId(productId);
      expect(records).toHaveLength(1);
    });

    it("supports multiple alert types for the same product", async () => {
      await alertRepo.markNotified(productId, "opportunity_detected");
      await alertRepo.markNotified(productId, "price_drop");
      const records = await alertRepo.findByProductId(productId);
      expect(records).toHaveLength(2);
    });

    it("records action after notification", async () => {
      await alertRepo.markNotified(productId, "opportunity_detected");
      await alertRepo.recordAction(productId, "opportunity_detected", "bought");
      const records = await alertRepo.findByProductId(productId);
      expect(records[0]?.action).toBe("bought");
      expect(records[0]?.actionAt).toBeDefined();
    });
  }
);
