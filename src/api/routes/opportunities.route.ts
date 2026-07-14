import { FastifyInstance } from "fastify";
import { OpportunityRepository } from "../../persistence/repositories/OpportunityRepository.js";
import { opportunityListQuerySchema } from "../schemas/opportunities.schema.js";
import { paginated } from "../schemas/pagination.js";
import { ValidationError } from "../errors/index.js";

const oppRepo = new OpportunityRepository();

export async function opportunitiesRoutes(app: FastifyInstance): Promise<void> {
  app.get("/opportunities", async (request) => {
    const parsed = opportunityListQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      throw new ValidationError("Invalid query", parsed.error.flatten());
    }
    const q = parsed.data;

    const result = await oppRepo.findOpportunities({
      marketplace: q.marketplace,
      minDiscountPct: q.minDiscountPct,
      maxPriceUsd: q.maxPrice,
      limit: q.limit,
      offset: q.offset,
      cardGroup: q.cardGroup,
      exchangeRate: q.exchangeRate,
    });

    return paginated(result.items, result.total, {
      limit: q.limit,
      offset: q.offset,
    });
  });
}
