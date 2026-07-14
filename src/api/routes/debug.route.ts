import { FastifyInstance } from "fastify";
import { z } from "zod";
import { getClient } from "../../clients/index.js";
import { ValidationError } from "../errors/index.js";

const debugSearchSchema = z.object({
  query: z.string().min(2).max(200),
  maxResults: z.number().int().min(1).max(50).default(10),
  minPrice: z.number().positive().optional(),
  maxPrice: z.number().positive().optional(),
  condition: z.enum(["new", "used", "any"]).optional(),
  shipsTo: z.string().length(2).optional(),
  sortBy: z.enum(["price_asc", "price_desc", "best_match"]).optional(),
});

export async function debugRoutes(app: FastifyInstance): Promise<void> {
  app.post("/debug/ebay-search", async (request) => {
    const parsed = debugSearchSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Invalid payload", parsed.error.flatten());
    }

    const client = getClient("ebay");
    const results = await client.search({
      query: parsed.data.query,
      maxResults: parsed.data.maxResults,
      filters: {
        minPrice: parsed.data.minPrice,
        maxPrice: parsed.data.maxPrice,
        condition: parsed.data.condition,
        shipsTo: parsed.data.shipsTo,
        sortBy: parsed.data.sortBy,
      },
    });

    return {
      marketplace: "ebay",
      query: parsed.data.query,
      resultCount: results.length,
      results,
    };
  });
}
