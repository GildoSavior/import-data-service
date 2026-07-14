import { Marketplace, ProductCondition } from "./Product.js";
import { ImportCostBreakdown, CardGroup } from "./ImportCost.js";

export interface Opportunity {
  productId: number;
  marketplace: Marketplace;
  title: string;
  productUrl: string;
  imageUrl?: string;
  seller: string;
  sellerRating: number;
  sellerReviewCount: number;
  condition: ProductCondition;
  currentPriceUsd: number;
  currentShippingUsd?: number;
  medianPriceUsd: number;
  avgPriceUsd: number;
  minPriceUsd: number;
  maxPriceUsd: number;
  samplesCount: number;
  discountPct: number;
  lastSeenAt: Date;

  // Enriquecimento: custo de importação (opcional, calculado pelo repository)
  importCost?: ImportCostBreakdown;
}
