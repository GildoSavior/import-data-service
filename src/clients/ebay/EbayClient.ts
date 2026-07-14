import axios, { AxiosError } from "axios";
import { env } from "../../config/env.js";
import { logger } from "../../observability/logger.js";
import { UpstreamError } from "../../api/errors/index.js";
import {
  MarketplaceClient,
  SearchParams,
} from "../base/MarketplaceClient.js";
import {
  ProductUpsert,
  ProductCondition,
} from "../../domain/Product.js";
import { EbayAuth } from "./EbayAuth.js";
import {
  EbayItemSummary,
  EbaySearchResponse,
} from "./ebay.types.js";

const EBAY_BASE_URL = "https://api.ebay.com/buy/browse/v1";

export interface EbayClientOptions {
  clientId?: string;
  clientSecret?: string;
  marketplaceId?: string;
  baseUrl?: string;
  timeoutMs?: number;
}

export class EbayClient implements MarketplaceClient {
  readonly marketplace = "ebay" as const;
  private readonly auth: EbayAuth;
  private readonly marketplaceId: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(options: EbayClientOptions = {}) {
    this.auth = new EbayAuth(options.clientId, options.clientSecret);
    this.marketplaceId = options.marketplaceId ?? env.EBAY_MARKETPLACE_ID;
    this.baseUrl = options.baseUrl ?? EBAY_BASE_URL;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  async search(params: SearchParams): Promise<ProductUpsert[]> {
    const token = await this.auth.getToken();

    const filterParts: string[] = [];
    const filters = params.filters ?? {};

    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      const min = filters.minPrice ?? 0;
      const max = filters.maxPrice ?? 999_999;
      filterParts.push(`price:[${min}..${max}]`);
      filterParts.push("priceCurrency:USD");
    }
    if (filters.condition === "new") {
      filterParts.push("conditions:{NEW}");
    }
    if (filters.condition === "used") {
      filterParts.push("conditions:{USED}");
    }
    if (filters.shipsTo) {
      filterParts.push(`deliveryCountry:${filters.shipsTo}`);
    }

    const queryParams: Record<string, string | number> = {
      q: params.query,
      limit: Math.min(Math.max(params.maxResults, 1), 200),
    };

    if (filterParts.length > 0) {
      queryParams.filter = filterParts.join(",");
    }
    if (filters.sortBy === "price_asc") {
      queryParams.sort = "price";
    } else if (filters.sortBy === "price_desc") {
      queryParams.sort = "-price";
    }

    try {
      const { data } = await axios.get<EbaySearchResponse>(
        `${this.baseUrl}/item_summary/search`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "X-EBAY-C-MARKETPLACE-ID": this.marketplaceId,
          },
          params: queryParams,
          timeout: this.timeoutMs,
        }
      );

      const items = data.itemSummaries ?? [];
      logger.debug(
        { query: params.query, resultCount: items.length, total: data.total },
        "eBay: search completed"
      );

      return items.map((item) => this.normalize(item));
    } catch (err) {
      const ax = err as AxiosError;
      const status = ax.response?.status;

      if (status === 401) {
        this.auth.invalidateToken();
      }

      logger.error(
        { query: params.query, status, err: ax.message },
        "eBay: search failed"
      );
      throw new UpstreamError(
        `eBay search failed${status ? ` (HTTP ${status})` : ""}`,
        { status, query: params.query },
        err
      );
    }
  }

  private normalize(item: EbayItemSummary): ProductUpsert {
    const price = this.parsePrice(item.price?.value);
    const shipping = this.parseShipping(item);

    return {
      marketplace: "ebay",
      externalId: item.itemId,
      title: item.title,
      productUrl: item.itemWebUrl,
      imageUrl: item.image?.imageUrl,
      seller: item.seller?.username,
      sellerRating: this.parseSellerRating(item.seller?.feedbackPercentage),
      sellerReviewCount: item.seller?.feedbackScore,
      condition: this.parseCondition(item.condition),
      priceUsd: price,
      shippingUsd: shipping,
      metadata: {
        itemLocation: item.itemLocation,
        categories: item.categories,
        buyingOptions: item.buyingOptions,
        topRatedBuyingExperience: item.topRatedBuyingExperience,
        conditionRaw: item.condition,
      },
    };
  }

  private parsePrice(raw: string | undefined): number | undefined {
    if (!raw) return undefined;
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : undefined;
  }

  private parseSellerRating(raw: string | undefined): number | undefined {
    if (!raw) return undefined;
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : undefined;
  }

  private parseShipping(item: EbayItemSummary): number | undefined {
    const first = item.shippingOptions?.[0];
    const value = first?.shippingCost?.value;
    if (!value) return undefined;
    const n = parseFloat(value);
    return Number.isFinite(n) ? n : undefined;
  }

  private parseCondition(raw: string | undefined): ProductCondition {
    if (!raw) return null;
    const lower = raw.toLowerCase();
    if (lower.includes("new")) return "new";
    if (lower.includes("refurb")) return "refurbished";
    if (lower.includes("used") || lower.includes("pre-owned")) return "used";
    return null;
  }
}
