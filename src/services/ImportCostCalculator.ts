import { env } from "../config/env.js";
import {
  ImportCostInput,
  ImportCostBreakdown,
  ProductCategory,
  CardGroup,
} from "../domain/ImportCost.js";

export class ImportCostCalculator {
  // Configuração pode ser injetada em testes para não depender do env
  constructor(
    private readonly config = {
      exchangeRate: env.EXCHANGE_RATE_USD_KZ,
      shipping: {
        smartphone: env.SHIPPING_USD_SMARTPHONE,
        laptop: env.SHIPPING_USD_LAPTOP,
        tablet: env.SHIPPING_USD_TABLET,
        default: env.SHIPPING_USD_DEFAULT,
      },
      customsDutyPct: env.CUSTOMS_DUTY_PCT,
      cardLoadingPct: env.CARD_LOADING_PCT,
      cardPurchasePct: env.CARD_PURCHASE_PCT,
      ivaOnCardFeesPct: env.IVA_ON_CARD_FEES_PCT,
    }
  ) {}

  calculate(input: ImportCostInput): ImportCostBreakdown {
    const exchangeRate = input.exchangeRate ?? this.config.exchangeRate;
    const category = input.category ?? this.inferCategory(input.productTitle ?? "");
    const shipping = input.shippingUsd ?? this.shippingForCategory(category);
    const cardGroup: CardGroup = input.cardGroup;

    // Etapa 1: Base em Kz
    const productKz = round2(input.productPriceUsd * exchangeRate);
    const shippingKz = round2(shipping * exchangeRate);
    const cardBaseKz = round2(productKz + shippingKz);

    // Etapa 2: Taxas do cartão (só para grupo "local")
    let cardLoadingFeeKz = 0;
    let cardLoadingIvaKz = 0;
    let cardPurchaseFeeKz = 0;
    let cardPurchaseIvaKz = 0;

    if (cardGroup === "local") {
      cardLoadingFeeKz = round2(
        cardBaseKz * (this.config.cardLoadingPct / 100)
      );
      cardLoadingIvaKz = round2(
        cardLoadingFeeKz * (this.config.ivaOnCardFeesPct / 100)
      );
      cardPurchaseFeeKz = round2(
        cardBaseKz * (this.config.cardPurchasePct / 100)
      );
      cardPurchaseIvaKz = round2(
        cardPurchaseFeeKz * (this.config.ivaOnCardFeesPct / 100)
      );
    }

    // Etapa 3: Taxa aduaneira (16% sobre o produto, sem envio)
    const customsDutyKz = round2(productKz * (this.config.customsDutyPct / 100));

    // Etapa 4: Total
    const totalKz = round2(
      cardBaseKz +
        cardLoadingFeeKz +
        cardLoadingIvaKz +
        cardPurchaseFeeKz +
        cardPurchaseIvaKz +
        customsDutyKz
    );

    const totalUsdEquivalent = round2(totalKz / exchangeRate);

    return {
      productPriceUsd: input.productPriceUsd,
      shippingUsd: shipping,
      category,
      cardGroup,
      exchangeRate,
      productKz,
      shippingKz,
      cardBaseKz,
      cardLoadingFeeKz,
      cardLoadingIvaKz,
      cardPurchaseFeeKz,
      cardPurchaseIvaKz,
      customsDutyKz,
      totalKz,
      totalUsdEquivalent,
    };
  }

  private inferCategory(title: string): ProductCategory {
    const lower = title.toLowerCase();

    // Ordem importa — smartphone antes de "phone" genérico
    const smartphoneKeywords = [
      "iphone",
      "samsung galaxy",
      "smartphone",
      "pixel ",
      "xiaomi",
      "redmi",
      "poco",
      "oneplus",
    ];
    const laptopKeywords = [
      "macbook",
      "laptop",
      "notebook",
      "thinkpad",
      "ideapad",
      "chromebook",
      "surface pro",
      "surface laptop",
      "gaming laptop",
    ];
    const tabletKeywords = ["ipad", "tablet", "galaxy tab"];

    if (smartphoneKeywords.some((k) => lower.includes(k))) return "smartphone";
    if (laptopKeywords.some((k) => lower.includes(k))) return "laptop";
    if (tabletKeywords.some((k) => lower.includes(k))) return "tablet";
    return "other";
  }

  private shippingForCategory(category: ProductCategory): number {
    switch (category) {
      case "smartphone":
        return this.config.shipping.smartphone;
      case "laptop":
        return this.config.shipping.laptop;
      case "tablet":
        return this.config.shipping.tablet;
      case "other":
        return this.config.shipping.default;
    }
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
