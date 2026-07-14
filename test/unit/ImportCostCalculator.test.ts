import { describe, it, expect } from "vitest";
import { ImportCostCalculator } from "../../src/services/ImportCostCalculator.js";

// Configuração fixa para testes reproduzíveis (não depende do env)
const TEST_CONFIG = {
  exchangeRate: 1111,
  shipping: {
    smartphone: 40,
    laptop: 150,
    tablet: 60,
    default: 50,
  },
  customsDutyPct: 16,
  cardLoadingPct: 2,
  cardPurchasePct: 3,
  ivaOnCardFeesPct: 14,
};

describe("ImportCostCalculator", () => {
  const calc = new ImportCostCalculator(TEST_CONFIG);

  it("calculates cost for iPhone 15 with local card (BCI/Kamba)", () => {
    // Cenário original: iPhone 15 a $380, envio $40, câmbio 1111, cartão local
    // Base USD = 380 + 40 = 420
    // Base Kz = 420 * 1111 = 466620
    // Loading 2% = 466620 * 0.02 = 9332.40
    // Loading IVA = 9332.40 * 0.14 = 1306.54
    // Purchase 3% = 466620 * 0.03 = 13998.60
    // Purchase IVA = 13998.60 * 0.14 = 1959.80
    // Aduana = (380 * 1111) * 0.16 = 422180 * 0.16 = 67548.80
    // Total = 466620 + 9332.40 + 1306.54 + 13998.60 + 1959.80 + 67548.80 = 560766.14

    const result = calc.calculate({
      productPriceUsd: 380,
      shippingUsd: 40,
      productTitle: "iPhone 15 128GB",
      cardGroup: "local",
    });

    expect(result.productKz).toBe(422180);
    expect(result.shippingKz).toBe(44440);
    expect(result.cardBaseKz).toBe(466620);
    expect(result.cardLoadingFeeKz).toBe(9332.4);
    expect(result.cardLoadingIvaKz).toBe(1306.54);
    expect(result.cardPurchaseFeeKz).toBe(13998.6);
    expect(result.cardPurchaseIvaKz).toBe(1959.8);
    expect(result.customsDutyKz).toBe(67548.8);
    expect(result.totalKz).toBe(560766.14);
    expect(result.totalUsdEquivalent).toBeCloseTo(504.74, 2);
  });

  it("calculates cost for iPhone 15 with international card (Revolut)", () => {
    // Mesma base, mas sem taxas de cartão
    // Total = 466620 + 0 + 0 + 67548.80 = 534168.80

    const result = calc.calculate({
      productPriceUsd: 380,
      shippingUsd: 40,
      productTitle: "iPhone 15 128GB",
      cardGroup: "international",
    });

    expect(result.cardLoadingFeeKz).toBe(0);
    expect(result.cardLoadingIvaKz).toBe(0);
    expect(result.cardPurchaseFeeKz).toBe(0);
    expect(result.cardPurchaseIvaKz).toBe(0);
    expect(result.customsDutyKz).toBe(67548.8);
    expect(result.totalKz).toBe(534168.8);
  });

  it("infers smartphone category from iPhone title", () => {
    const result = calc.calculate({
      productPriceUsd: 100,
      productTitle: "Apple iPhone 15 Pro Max",
      cardGroup: "local",
    });
    expect(result.category).toBe("smartphone");
    expect(result.shippingUsd).toBe(40);
  });

  it("infers laptop category from MacBook title", () => {
    const result = calc.calculate({
      productPriceUsd: 100,
      productTitle: "Apple MacBook Air M2",
      cardGroup: "local",
    });
    expect(result.category).toBe("laptop");
    expect(result.shippingUsd).toBe(150);
  });

  it("infers tablet category from iPad title", () => {
    const result = calc.calculate({
      productPriceUsd: 100,
      productTitle: "Apple iPad Air",
      cardGroup: "local",
    });
    expect(result.category).toBe("tablet");
    expect(result.shippingUsd).toBe(60);
  });

  it("uses default shipping for unknown category", () => {
    const result = calc.calculate({
      productPriceUsd: 100,
      productTitle: "Random Product",
      cardGroup: "local",
    });
    expect(result.category).toBe("other");
    expect(result.shippingUsd).toBe(50);
  });

  it("respects explicit category over title inference", () => {
    const result = calc.calculate({
      productPriceUsd: 100,
      productTitle: "This should not match anything",
      category: "laptop",
      cardGroup: "local",
    });
    expect(result.category).toBe("laptop");
    expect(result.shippingUsd).toBe(150);
  });

  it("respects explicit shipping over category default", () => {
    const result = calc.calculate({
      productPriceUsd: 100,
      shippingUsd: 999,
      category: "smartphone",
      cardGroup: "local",
    });
    expect(result.shippingUsd).toBe(999);
  });

  it("accepts custom exchange rate", () => {
    const result = calc.calculate({
      productPriceUsd: 100,
      shippingUsd: 0,
      productTitle: "test",
      cardGroup: "international",
      exchangeRate: 1000,
    });
    expect(result.exchangeRate).toBe(1000);
    expect(result.productKz).toBe(100_000);
  });

  it("customs duty only applies to product value, not shipping", () => {
    // Produto 100, envio 100. Aduana só sobre produto = 100 * 1111 * 0.16 = 17776
    const result = calc.calculate({
      productPriceUsd: 100,
      shippingUsd: 100,
      productTitle: "test",
      cardGroup: "international", // sem outras taxas para isolar
    });
    expect(result.productKz).toBe(111_100);
    expect(result.shippingKz).toBe(111_100);
    expect(result.customsDutyKz).toBe(17_776);
    // Total = (111100 + 111100) + 0 + 0 + 17776 = 240076 (sem taxas cartão)
    expect(result.totalKz).toBe(239_976);
    // Espera aqui: 111100 + 111100 = 222200, + 17776 = 239976
  });
});
