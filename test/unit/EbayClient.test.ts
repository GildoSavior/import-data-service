import { describe, it, expect, beforeEach, afterEach } from "vitest";
import nock from "nock";
import { readFileSync } from "fs";
import { EbayClient } from "../../src/clients/ebay/EbayClient.js";

const tokenResponse = JSON.parse(
  readFileSync("test/fixtures/ebay/token-response.json", "utf-8")
);
const searchResponse = JSON.parse(
  readFileSync("test/fixtures/ebay/search-iphone.json", "utf-8")
);

describe("EbayClient", () => {
  beforeEach(() => {
    nock.disableNetConnect();
  });

  afterEach(() => {
    nock.cleanAll();
    nock.enableNetConnect();
  });

  function mockToken() {
    return nock("https://api.ebay.com")
      .post("/identity/v1/oauth2/token")
      .reply(200, tokenResponse);
  }

  function mockSearch(response = searchResponse) {
    return nock("https://api.ebay.com")
      .get("/buy/browse/v1/item_summary/search")
      .query(true)
      .reply(200, response);
  }

  it("searches and normalizes results", async () => {
    mockToken();
    mockSearch();

    const client = new EbayClient({
      clientId: "test",
      clientSecret: "test",
    });
    const results = await client.search({
      query: "iphone 15",
      maxResults: 3,
    });

    expect(results).toHaveLength(3);

    const first = results[0]!;
    expect(first.marketplace).toBe("ebay");
    expect(first.externalId).toBe("v1|123456789|0");
    expect(first.title).toContain("iPhone 15");
    expect(first.priceUsd).toBe(749);
    expect(first.shippingUsd).toBe(25);
    expect(first.seller).toBe("topmobiles_uk");
    expect(first.sellerRating).toBe(99.4);
    expect(first.sellerReviewCount).toBe(12400);
    expect(first.condition).toBe("new");
  });

  it("maps pre-owned condition to used", async () => {
    mockToken();
    mockSearch();

    const client = new EbayClient({ clientId: "t", clientSecret: "t" });
    const results = await client.search({ query: "iphone 15", maxResults: 3 });

    const preOwned = results.find((r) => r.externalId === "v1|555555555|0");
    expect(preOwned?.condition).toBe("used");
  });

  it("passes filters as query parameters", async () => {
    mockToken();
    const scope = nock("https://api.ebay.com")
      .get("/buy/browse/v1/item_summary/search")
      .query((q) => {
        return (
          q.q === "macbook" &&
          typeof q.filter === "string" &&
          q.filter.includes("price:[100..500]") &&
          q.filter.includes("conditions:{NEW}") &&
          q.sort === "price"
        );
      })
      .reply(200, { itemSummaries: [] });

    const client = new EbayClient({ clientId: "t", clientSecret: "t" });
    await client.search({
      query: "macbook",
      maxResults: 10,
      filters: {
        minPrice: 100,
        maxPrice: 500,
        condition: "new",
        sortBy: "price_asc",
      },
    });

    scope.done();
  });

  it("throws UpstreamError on eBay 500", async () => {
    mockToken();
    nock("https://api.ebay.com")
      .get("/buy/browse/v1/item_summary/search")
      .query(true)
      .reply(500, { errors: [{ message: "Internal error" }] });

    const client = new EbayClient({ clientId: "t", clientSecret: "t" });
    await expect(
      client.search({ query: "x", maxResults: 5 })
    ).rejects.toThrow(/eBay search failed/);
  });

  it("handles empty results gracefully", async () => {
    mockToken();
    mockSearch({ total: 0, itemSummaries: [] });

    const client = new EbayClient({ clientId: "t", clientSecret: "t" });
    const results = await client.search({ query: "xyz", maxResults: 10 });
    expect(results).toEqual([]);
  });
});
