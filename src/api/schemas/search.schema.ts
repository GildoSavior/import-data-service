import { z } from "zod";

export const searchRequestSchema = z.object({
  marketplace: z.enum(["ebay", "amazon", "aliexpress"]),
  query: z.string().min(2).max(200),
  maxResults: z.number().int().min(1).max(100).default(30),
  filters: z
    .object({
      minPrice: z.number().positive().optional(),
      maxPrice: z.number().positive().optional(),
      condition: z.enum(["new", "used", "any"]).optional(),
      shipsTo: z.string().length(2).optional(),
      sortBy: z.enum(["price_asc", "price_desc", "best_match"]).optional(),
    })
    .optional(),
  priority: z.enum(["low", "normal", "high"]).default("normal"),
});

export type SearchRequest = z.infer<typeof searchRequestSchema>;

export const searchBatchRequestSchema = z.array(searchRequestSchema).min(1).max(50);

export type SearchBatchRequest = z.infer<typeof searchBatchRequestSchema>;
