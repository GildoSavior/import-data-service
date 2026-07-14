import { ProductUpsert, Marketplace } from "../../domain/Product.js";

export interface SearchFilters {
  minPrice?: number;
  maxPrice?: number;
  condition?: "new" | "used" | "any";
  shipsTo?: string;
  sortBy?: "price_asc" | "price_desc" | "best_match";
}

export interface SearchParams {
  query: string;
  maxResults: number;
  filters?: SearchFilters;
}

export interface MarketplaceClient {
  readonly marketplace: Marketplace;
  search(params: SearchParams): Promise<ProductUpsert[]>;
}
