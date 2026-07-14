import { describe, it, expect } from "vitest";
import { TelegramMessageFormatter } from "../../src/services/TelegramMessageFormatter.js";
import { Opportunity } from "../../src/domain/Opportunity.js";

const opp: Opportunity = {
  productId: 42,
  marketplace: "ebay",
  title: "Apple iPhone 15 128GB Test",
  productUrl: "https://ebay.com/itm/42",
  imageUrl: undefined,
  seller: "top_seller",
  sellerRating: 99.4,
  sellerReviewCount: 12400,
  condition: "new",
  currentPriceUsd: 380,
  currentShippingUsd: 40,
  medianPriceUsd: 600,
  avgPriceUsd: 620,
  minPriceUsd: 580,
  maxPriceUsd: 700,
  samplesCount: 15,
  discountPct: 36.67,
  lastSeenAt: new Date("2026-07-14T10:00:00Z"),
};

describe("TelegramMessageFormatter", () => {
  const fmt = new TelegramMessageFormatter();

  it("formats opportunity without importCost", () => {
    const result = fmt.formatOpportunityAlert(opp);
    expect(result.text).toContain("Oportunidade detectada");
    expect(result.text).toContain("iPhone 15 128GB Test");
    expect(result.text).toContain("top\\_seller");
    expect(result.text).toContain("36\\.67");
    expect(result.text).not.toContain("Custo total estimado");
  });

  it("includes importCost when present", () => {
    const withCost: Opportunity = {
      ...opp,
      importCost: {
        productPriceUsd: 380,
        shippingUsd: 40,
        category: "smartphone",
        cardGroup: "local",
        exchangeRate: 1111,
        productKz: 422180,
        shippingKz: 44440,
        cardBaseKz: 466620,
        cardLoadingFeeKz: 9332.4,
        cardLoadingIvaKz: 1306.54,
        cardPurchaseFeeKz: 13998.6,
        cardPurchaseIvaKz: 1959.8,
        customsDutyKz: 67548.8,
        totalKz: 560766.14,
        totalUsdEquivalent: 504.74,
      },
    };
    const result = fmt.formatOpportunityAlert(withCost);
    expect(result.text).toContain("Custo total estimado");
    expect(result.text).toContain("smartphone");
    expect(result.text).toContain("local");
  });

  it("includes inline keyboard with 3 buttons", () => {
    const result = fmt.formatOpportunityAlert(opp);
    const rm = result.replyMarkup as {
      inline_keyboard: Array<Array<{ text: string; callback_data: string }>>;
    };
    expect(rm.inline_keyboard).toHaveLength(1);
    expect(rm.inline_keyboard[0]).toHaveLength(3);
    expect(rm.inline_keyboard[0]![0]!.callback_data).toBe("bought_42");
    expect(rm.inline_keyboard[0]![1]!.callback_data).toBe("radar_42");
    expect(rm.inline_keyboard[0]![2]!.callback_data).toBe("ignored_42");
  });

  it("escapes MarkdownV2 special characters", () => {
    const evil = { ...opp, title: "Special (chars) [test]!" };
    const result = fmt.formatOpportunityAlert(evil);
    expect(result.text).toContain("\\(chars\\)");
    expect(result.text).toContain("\\[test\\]");
    expect(result.text).toContain("\\!");
  });
});
