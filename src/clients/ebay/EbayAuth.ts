import axios, { AxiosError } from "axios";
import { env } from "../../config/env.js";
import { logger } from "../../observability/logger.js";
import { UpstreamError } from "../../api/errors/index.js";
import { TokenCache } from "../base/TokenCache.js";
import { EbayTokenResponse } from "./ebay.types.js";

const EBAY_OAUTH_URL = "https://api.ebay.com/identity/v1/oauth2/token";
const EBAY_SCOPE = "https://api.ebay.com/oauth/api_scope";

export class EbayAuth {
  private tokenCache = new TokenCache();
  private readonly clientId: string;
  private readonly clientSecret: string;

  constructor(clientId?: string, clientSecret?: string) {
    this.clientId = clientId ?? env.EBAY_CLIENT_ID ?? "";
    this.clientSecret = clientSecret ?? env.EBAY_CLIENT_SECRET ?? "";
  }

  async getToken(): Promise<string> {
    const cached = this.tokenCache.get();
    if (cached) return cached;

    if (!this.clientId || !this.clientSecret) {
      throw new UpstreamError(
        "eBay credentials not configured (EBAY_CLIENT_ID / EBAY_CLIENT_SECRET)"
      );
    }

    const credentials = Buffer.from(
      `${this.clientId}:${this.clientSecret}`
    ).toString("base64");

    try {
      const { data } = await axios.post<EbayTokenResponse>(
        EBAY_OAUTH_URL,
        new URLSearchParams({
          grant_type: "client_credentials",
          scope: EBAY_SCOPE,
        }).toString(),
        {
          headers: {
            Authorization: `Basic ${credentials}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          timeout: 10_000,
        }
      );

      this.tokenCache.set(data.access_token, data.expires_in);
      logger.debug(
        { expiresIn: data.expires_in },
        "eBay: OAuth token obtained"
      );
      return data.access_token;
    } catch (err) {
      const ax = err as AxiosError;
      const status = ax.response?.status;
      logger.error(
        { status, err: ax.message },
        "eBay: OAuth token request failed"
      );
      throw new UpstreamError(
        `eBay OAuth failed${status ? ` (${status})` : ""}`,
        { status },
        err
      );
    }
  }

  invalidateToken(): void {
    this.tokenCache.clear();
  }
}
