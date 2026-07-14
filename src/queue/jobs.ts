import { Marketplace } from "../domain/Product.js";
import { SearchFilters } from "../clients/base/MarketplaceClient.js";
import { ProductUpsert } from "../domain/Product.js";

// Nomes de jobs
export const JOB_NAMES = {
  ECHO: "echo",
  SEARCH: "search",
} as const;

export type JobName = (typeof JOB_NAMES)[keyof typeof JOB_NAMES];

// -------- Echo job (dev only) --------
export interface EchoPayload {
  message: string;
  delayMs?: number;
}

export interface EchoResult {
  echoed: string;
  processedAt: string;
  durationMs: number;
}

// -------- Search job --------
export interface SearchPayload {
  jobId: string; // igual ao BullMQ job id, e ao id em search_jobs
  marketplace: Marketplace;
  query: string;
  maxResults: number;
  filters?: SearchFilters;
}

export interface SearchResult {
  jobId: string;
  marketplace: Marketplace;
  query: string;
  resultCount: number;
  productIds: number[];
  results: ProductUpsert[];
  durationMs: number;
}

export type AnyJobPayload = EchoPayload | SearchPayload;
