import { z } from "zod";
import { paginationSchema } from "./pagination.js";

export const productListQuerySchema = paginationSchema.extend({
  marketplace: z.enum(["ebay", "amazon", "aliexpress"]).optional(),
  minPrice: z.coerce.number().positive().optional(),
  maxPrice: z.coerce.number().positive().optional(),
  minRating: z.coerce.number().min(0).max(100).optional(),
  sinceDays: z.coerce.number().int().min(1).max(365).optional(),
  sort: z
    .enum(["price_asc", "price_desc", "last_seen", "rating_desc"])
    .default("last_seen"),
});

export type ProductListQuery = z.infer<typeof productListQuerySchema>;

export const productIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type ProductIdParam = z.infer<typeof productIdParamSchema>;

export const historyQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(1000).default(100),
});

export type HistoryQuery = z.infer<typeof historyQuerySchema>;
