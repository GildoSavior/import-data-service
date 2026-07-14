import { describe, it, expect, beforeEach, afterEach } from "vitest";
import nock from "nock";
import { readFileSync } from "fs";
import { EbayAuth } from "../../src/clients/ebay/EbayAuth.js";

const tokenResponse = JSON.parse(
  readFileSync("test/fixtures/ebay/token-response.json", "utf-8")
);

describe("EbayAuth", () => {
  beforeEach(() => {
    nock.disableNetConnect();
  });

  afterEach(() => {
    nock.cleanAll();
    nock.enableNetConnect();
  });

  it("fetches a token via OAuth", async () => {
    const scope = nock("https://api.ebay.com")
      .post("/identity/v1/oauth2/token")
      .reply(200, tokenResponse);

    const auth = new EbayAuth("test-id", "test-secret");
    const token = await auth.getToken();

    expect(token).toBe(tokenResponse.access_token);
    scope.done();
  });

  it("caches the token across calls", async () => {
    nock("https://api.ebay.com")
      .post("/identity/v1/oauth2/token")
      .reply(200, tokenResponse);

    const auth = new EbayAuth("test-id", "test-secret");
    const t1 = await auth.getToken();
    const t2 = await auth.getToken();

    expect(t1).toBe(t2);
    expect(nock.pendingMocks()).toHaveLength(0);
  });

  it("throws UpstreamError on OAuth failure", async () => {
    nock("https://api.ebay.com")
      .post("/identity/v1/oauth2/token")
      .reply(401, { error: "invalid_client" });

    const auth = new EbayAuth("bad", "bad");
    await expect(auth.getToken()).rejects.toThrow(/eBay OAuth failed/);
  });

  it("throws when credentials are missing", async () => {
    const auth = new EbayAuth("", "");
    await expect(auth.getToken()).rejects.toThrow(
      /credentials not configured/
    );
  });
});
