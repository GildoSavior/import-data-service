import { Marketplace } from "./Product.js";

export type SearchJobStatus = "queued" | "running" | "completed" | "failed";

export interface SearchJob {
  id: string;
  marketplace: Marketplace;
  query: string;
  status: SearchJobStatus;
  resultCount?: number;
  errorMessage?: string;
  createdAt: Date;
  completedAt?: Date;
}

export interface SearchJobCreate {
  id: string;
  marketplace: Marketplace;
  query: string;
}
