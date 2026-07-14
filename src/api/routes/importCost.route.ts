import { FastifyInstance } from "fastify";
import { z } from "zod";
import { ImportCostCalculator } from "../../services/ImportCostCalculator.js";
import { ValidationError } from "../errors/index.js";

const calculateSchema = z.object({
  productPriceUsd: z.number().positive(),
  shippingUsd: z.number().nonnegative().optional(),
  category: z.enum(["smartphone", "laptop", "tablet", "other"]).optional(),
  productTitle: z.string().optional(),
  cardGroup: z.enum(["local", "international"]),
  exchangeRate: z.number().positive().optional(),
});

const calculator = new ImportCostCalculator();

export async function importCostRoutes(app: FastifyInstance): Promise<void> {
  app.post("/calculate-import-cost", async (request) => {
    const parsed = calculateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Invalid payload", parsed.error.flatten());
    }

    const breakdown = calculator.calculate(parsed.data);
    return breakdown;
  });
}
