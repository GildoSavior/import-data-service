import { describe, it, expect, beforeEach } from "vitest";
import { TokenCache } from "../../src/clients/base/TokenCache.js";

describe("TokenCache", () => {
  let cache: TokenCache;

  beforeEach(() => {
    cache = new TokenCache(0);
  });

  it("returns null when empty", () => {
    expect(cache.get()).toBeNull();
  });

  it("returns token when not expired", () => {
    cache.set("abc123", 60);
    expect(cache.get()).toBe("abc123");
  });

  it("returns null after expiry", async () => {
    cache.set("abc", 0.05);
    await new Promise((r) => setTimeout(r, 60));
    expect(cache.get()).toBeNull();
  });

  it("clears the token", () => {
    cache.set("abc", 60);
    cache.clear();
    expect(cache.get()).toBeNull();
  });

  it("applies safety margin", () => {
    const c = new TokenCache(60_000);
    c.set("abc", 30);
    expect(c.get()).toBeNull();
  });
});
