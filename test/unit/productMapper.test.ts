import { describe, it, expect } from "vitest";
import { toDomain, toInsert } from "../../src/persistence/mappers/productMapper.js";
import type { Product as DbProduct } from "../../src/persistence/schema.js";

const fakeDbRow = (overrides: Partial<DbProduct> = {}): DbProduct => ({
  id: 1,
  marketplace: "ebay",
  externalId: "abc123",
  title: "iPhone 15",
  productUrl: "https://ebay.com/i/abc123",
  imageUrl: null,
  seller: "topseller",
  sellerRating: "99.50",
  sellerReviewCount: 5000,
  condition: "new",
  lastPriceUsd: "749.00",
  lastShippingUsd: "25.00",
  metadata: { foo: "bar" },
  firstSeenAt: new Date("2026-01-01T10:00:00Z"),
  lastSeenAt: new Date("2026-01-02T10:00:00Z"),
  ...overrides,
});

describe("productMapper.toDomain", () => {
  it("converts a fully populated db row to a domain product", () => {
    const row = fakeDbRow();
    const domain = toDomain(row);

    expect(domain.marketplace).toBe("ebay");
    expect(domain.sellerRating).toBe(99.5);
    expect(domain.lastPriceUsd).toBe(749);
    expect(domain.lastShippingUsd).toBe(25);
    expect(domain.metadata).toEqual({ foo: "bar" });
  });

  it("maps null numeric fields to undefined", () => {
    const row = fakeDbRow({
      sellerRating: null,
      lastPriceUsd: null,
      lastShippingUsd: null,
    });
    const domain = toDomain(row);

    expect(domain.sellerRating).toBeUndefined();
    expect(domain.lastPriceUsd).toBeUndefined();
    expect(domain.lastShippingUsd).toBeUndefined();
  });

  it("throws for an unknown marketplace", () => {
    const row = fakeDbRow({ marketplace: "shopee" });
    expect(() => toDomain(row)).toThrow(/Unknown marketplace/);
  });

  it("maps invalid condition to null", () => {
    const row = fakeDbRow({ condition: "brand_new" });
    const domain = toDomain(row);
    expect(domain.condition).toBeNull();
  });
});

describe("productMapper.toInsert", () => {
  it("serializes number prices to string", () => {
    const insert = toInsert({
      marketplace: "amazon",
      externalId: "B0XYZ",
      title: "MacBook",
      productUrl: "https://amazon.com/dp/B0XYZ",
      priceUsd: 1499.99,
      shippingUsd: 0,
    });

    expect(insert.lastPriceUsd).toBe("1499.99");
    expect(insert.lastShippingUsd).toBe("0");
  });

  it("maps undefined optional fields to null", () => {
    const insert = toInsert({
      marketplace: "ebay",
      externalId: "xyz",
      title: "Something",
      productUrl: "https://ebay.com/x",
    });

    expect(insert.seller).toBeNull();
    expect(insert.sellerRating).toBeNull();
    expect(insert.metadata).toBeNull();
  });
});
