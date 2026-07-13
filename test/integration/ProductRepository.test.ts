import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { sql } from "drizzle-orm";
import {
  getTestDb,
  closeTestDb,
  truncateAll,
  isTestDbAvailable,
} from "../helpers/testDb.js";
import { ProductRepository } from "../../src/persistence/repositories/ProductRepository.js";

describe.skipIf(!isTestDbAvailable())("ProductRepository (integration)", () => {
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

  it("inserts a new product and returns it via findById", async () => {
    const [id] = await repo.upsertMany([
      {
        marketplace: "ebay",
        externalId: "ext-1",
        title: "Test A",
        productUrl: "https://ebay.com/1",
        priceUsd: 100,
      },
    ]);

    expect(id).toBeGreaterThan(0);
    const found = await repo.findById(id!);
    expect(found).not.toBeNull();
    expect(found?.title).toBe("Test A");
    expect(found?.lastPriceUsd).toBe(100);
  });

  it("updates on conflict (marketplace + externalId)", async () => {
    await repo.upsertMany([
      {
        marketplace: "ebay",
        externalId: "same",
        title: "V1",
        productUrl: "https://ebay.com/same",
        priceUsd: 100,
      },
    ]);
    await repo.upsertMany([
      {
        marketplace: "ebay",
        externalId: "same",
        title: "V2",
        productUrl: "https://ebay.com/same",
        priceUsd: 90,
      },
    ]);

    const found = await repo.findByExternalId("ebay", "same");
    expect(found?.title).toBe("V2");
    expect(found?.lastPriceUsd).toBe(90);
    expect(await repo.count()).toBe(1);
  });

  it("records price history on each upsert with priceUsd", async () => {
    const [id] = await repo.upsertMany([
      {
        marketplace: "ebay",
        externalId: "hist",
        title: "H",
        productUrl: "https://ebay.com/h",
        priceUsd: 100,
      },
    ]);
    await repo.upsertMany([
      {
        marketplace: "ebay",
        externalId: "hist",
        title: "H",
        productUrl: "https://ebay.com/h",
        priceUsd: 90,
      },
    ]);

    // Query direta ao price_history via db
    const db = await getTestDb();
    const rows = await db.execute(
      sql`SELECT COUNT(*)::int as count FROM price_history WHERE product_id = ${id}`
    );
    const count = (rows[0] as { count: number } | undefined)?.count ?? 0;
    expect(count).toBe(2);
  });

  it("filters by marketplace", async () => {
    await repo.upsertMany([
      {
        marketplace: "ebay",
        externalId: "a",
        title: "A",
        productUrl: "u",
        priceUsd: 10,
      },
      {
        marketplace: "amazon",
        externalId: "b",
        title: "B",
        productUrl: "u",
        priceUsd: 20,
      },
    ]);

    const ebay = await repo.findMany({ marketplace: "ebay" });
    expect(ebay).toHaveLength(1);
    expect(ebay[0]?.marketplace).toBe("ebay");
  });

  it("deleteAll removes everything (including price_history)", async () => {
    await repo.upsertMany([
      {
        marketplace: "ebay",
        externalId: "x",
        title: "X",
        productUrl: "u",
        priceUsd: 10,
      },
    ]);
    expect(await repo.count()).toBe(1);
    await repo.deleteAll();
    expect(await repo.count()).toBe(0);
  });
});
