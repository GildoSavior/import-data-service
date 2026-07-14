export type CardGroup = "local" | "international";
// "local"    = BCI, Kamba (aplica taxas de 2% e 3% com IVA)
// "international" = RedotPay, ByBit, MyFin, Revolut (sem taxas de cartão)

export type ProductCategory =
  | "smartphone"
  | "laptop"
  | "tablet"
  | "other";

export interface ImportCostInput {
  productPriceUsd: number;
  shippingUsd?: number;         // se undefined, estima por categoria
  category?: ProductCategory;   // se undefined, tenta inferir do título
  productTitle?: string;        // usado se category não for passada
  cardGroup: CardGroup;
  exchangeRate?: number;        // se undefined, usa env
}

export interface ImportCostBreakdown {
  // Inputs eco (para transparência)
  productPriceUsd: number;
  shippingUsd: number;
  category: ProductCategory;
  cardGroup: CardGroup;
  exchangeRate: number;

  // Etapas em Kz
  productKz: number;
  shippingKz: number;
  cardBaseKz: number;              // produto + envio em Kz

  cardLoadingFeeKz: number;        // 0 se cardGroup=international
  cardLoadingIvaKz: number;        // 0 se cardGroup=international
  cardPurchaseFeeKz: number;       // 0 se cardGroup=international
  cardPurchaseIvaKz: number;       // 0 se cardGroup=international

  customsDutyKz: number;           // 16% sobre productKz apenas

  totalKz: number;                 // soma final
  totalUsdEquivalent: number;      // total_kz / exchange_rate
}
