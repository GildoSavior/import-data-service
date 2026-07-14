import { Marketplace } from "../domain/Product.js";
import { MarketplaceClient } from "./base/MarketplaceClient.js";
import { EbayClient } from "./ebay/EbayClient.js";

class NotImplementedError extends Error {
  constructor(marketplace: string) {
    super(`Marketplace client not yet implemented: ${marketplace}`);
    this.name = "NotImplementedError";
  }
}

let ebayInstance: EbayClient | null = null;

export function getClient(marketplace: Marketplace): MarketplaceClient {
  switch (marketplace) {
    case "ebay":
      if (!ebayInstance) ebayInstance = new EbayClient();
      return ebayInstance;
    case "amazon":
      throw new NotImplementedError("amazon");
    case "aliexpress":
      throw new NotImplementedError("aliexpress");
    default: {
      const _exhaustive: never = marketplace;
      throw new Error(`Unhandled marketplace: ${String(_exhaustive)}`);
    }
  }
}

export function resetClientCache(): void {
  ebayInstance = null;
}
