export type Marketplace = "ebay" | "amazon" | "aliexpress";
export type ProductCondition = "new" | "used" | "refurbished" | null;

export interface Product {
  id: number;
  marketplace: Marketplace;
  externalId: string;
  title: string;
  productUrl: string;
  imageUrl?: string;
  seller?: string;
  sellerRating?: number;
  sellerReviewCount?: number;
  condition: ProductCondition;
  lastPriceUsd?: number;
  lastShippingUsd?: number;
  metadata?: Record<string, unknown>;
  firstSeenAt: Date;
  lastSeenAt: Date;
}

// Payload para criar/atualizar um produto (sem id, sem timestamps auto)
export interface ProductUpsert {
  marketplace: Marketplace;
  externalId: string;
  title: string;
  productUrl: string;
  imageUrl?: string;
  seller?: string;
  sellerRating?: number;
  sellerReviewCount?: number;
  condition?: ProductCondition;
  priceUsd?: number;
  shippingUsd?: number;
  metadata?: Record<string, unknown>;
}

export interface PricePoint {
  productId: number;
  priceUsd: number;
  shippingUsd?: number;
  recordedAt: Date;
}
