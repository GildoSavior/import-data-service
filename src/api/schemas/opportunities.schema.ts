import { z } from "zod";
import { paginationSchema } from "./pagination.js";

export const opportunityListQuerySchema = paginationSchema.extend({
  marketplace: z.enum(["ebay", "amazon", "aliexpress"]).optional(),
  minDiscountPct: z.coerce.number().min(0).max(100).optional(),
  maxPrice: z.coerce.number().positive().optional(),
  cardGroup: z.enum(["local", "international"]).optional(),
  exchangeRate: z.coerce.number().positive().optional(),
});

export type OpportunityListQuery = z.infer<typeof opportunityListQuerySchema>;
