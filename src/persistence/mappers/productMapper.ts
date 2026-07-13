import { Product, ProductUpsert, Marketplace, ProductCondition } from "../../domain/Product.js";
import type { Product as DbProduct, NewProduct } from "../schema.js";

function parseNumeric(value: string | null): number | undefined {
  if (value === null) return undefined;
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : undefined;
}

function toNumericString(value: number | undefined): string | null {
  if (value === undefined || !Number.isFinite(value)) return null;
  return value.toString();
}

function parseCondition(value: string | null): ProductCondition {
  if (value === "new" || value === "used" || value === "refurbished") {
    return value;
  }
  return null;
}

function parseMarketplace(value: string): Marketplace {
  if (value === "ebay" || value === "amazon" || value === "aliexpress") {
    return value;
  }
  throw new Error(`Unknown marketplace: ${value}`);
}

export function toDomain(row: DbProduct): Product {
  return {
    id: row.id,
    marketplace: parseMarketplace(row.marketplace),
    externalId: row.externalId,
    title: row.title,
    productUrl: row.productUrl,
    imageUrl: row.imageUrl ?? undefined,
    seller: row.seller ?? undefined,
    sellerRating: parseNumeric(row.sellerRating),
    sellerReviewCount: row.sellerReviewCount ?? undefined,
    condition: parseCondition(row.condition),
    lastPriceUsd: parseNumeric(row.lastPriceUsd),
    lastShippingUsd: parseNumeric(row.lastShippingUsd),
    metadata: (row.metadata as Record<string, unknown> | null) ?? undefined,
    firstSeenAt: row.firstSeenAt,
    lastSeenAt: row.lastSeenAt,
  };
}

export function toInsert(upsert: ProductUpsert): NewProduct {
  return {
    marketplace: upsert.marketplace,
    externalId: upsert.externalId,
    title: upsert.title,
    productUrl: upsert.productUrl,
    imageUrl: upsert.imageUrl ?? null,
    seller: upsert.seller ?? null,
    sellerRating: toNumericString(upsert.sellerRating),
    sellerReviewCount: upsert.sellerReviewCount ?? null,
    condition: upsert.condition ?? null,
    lastPriceUsd: toNumericString(upsert.priceUsd),
    lastShippingUsd: toNumericString(upsert.shippingUsd),
    metadata: upsert.metadata ?? null,
  };
}
