interface CachedToken {
  token: string;
  expiresAt: number;
}

/**
 * Cache in-memory de OAuth tokens.
 */
export class TokenCache {
  private cache: CachedToken | null = null;

  constructor(private readonly safetyMarginMs: number = 60_000) {}

  get(): string | null {
    if (!this.cache) return null;
    if (Date.now() >= this.cache.expiresAt) {
      this.cache = null;
      return null;
    }
    return this.cache.token;
  }

  set(token: string, expiresInSeconds: number): void {
    const expiresAt = Date.now() + expiresInSeconds * 1000 - this.safetyMarginMs;
    this.cache = { token, expiresAt };
  }

  clear(): void {
    this.cache = null;
  }
}
