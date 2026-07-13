import { FastifyInstance } from "fastify";
import { ProductRepository } from "../../persistence/repositories/ProductRepository.js";
import {
  productListQuerySchema,
  productIdParamSchema,
  historyQuerySchema,
} from "../schemas/products.schema.js";
import { paginated } from "../schemas/pagination.js";
import { NotFoundError, ValidationError } from "../errors/index.js";

const productRepo = new ProductRepository();

export async function productsRoutes(app: FastifyInstance): Promise<void> {
  // GET /products
  app.get("/products", async (request) => {
    const parsed = productListQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      throw new ValidationError("Invalid query parameters", parsed.error.flatten());
    }
    const q = parsed.data;

    if (
      q.minPrice !== undefined &&
      q.maxPrice !== undefined &&
      q.minPrice > q.maxPrice
    ) {
      throw new ValidationError("minPrice cannot be greater than maxPrice");
    }

    const result = await productRepo.findWithPagination({
      marketplace: q.marketplace,
      minPriceUsd: q.minPrice,
      maxPriceUsd: q.maxPrice,
      minRating: q.minRating,
      sinceDays: q.sinceDays,
      sort: q.sort,
      limit: q.limit,
      offset: q.offset,
    });

    return paginated(result.items, result.total, {
      limit: q.limit,
      offset: q.offset,
    });
  });

  // GET /products/:id
  app.get<{ Params: { id: string }; Querystring: { history?: string } }>(
    "/products/:id",
    async (request) => {
      const parsedParams = productIdParamSchema.safeParse(request.params);
      if (!parsedParams.success) {
        throw new ValidationError("Invalid id", parsedParams.error.flatten());
      }

      const product = await productRepo.findById(parsedParams.data.id);
      if (!product) {
        throw new NotFoundError(`Product ${parsedParams.data.id} not found`);
      }

      // Opcionalmente incluir histórico via ?history=true&limit=...
      const wantsHistory = request.query.history === "true";
      if (!wantsHistory) {
        return { product };
      }

      const parsedHistory = historyQuerySchema.safeParse(request.query);
      const historyLimit = parsedHistory.success ? parsedHistory.data.limit : 100;
      const history = await productRepo.getPriceHistory(product.id, historyLimit);

      return { product, history };
    }
  );

  // GET /products/:id/history
  app.get<{ Params: { id: string } }>(
    "/products/:id/history",
    async (request) => {
      const parsedParams = productIdParamSchema.safeParse(request.params);
      if (!parsedParams.success) {
        throw new ValidationError("Invalid id", parsedParams.error.flatten());
      }

      const parsedQuery = historyQuerySchema.safeParse(request.query);
      const limit = parsedQuery.success ? parsedQuery.data.limit : 100;

      // Confirmar que o produto existe (404 se não)
      const exists = await productRepo.findById(parsedParams.data.id);
      if (!exists) {
        throw new NotFoundError(`Product ${parsedParams.data.id} not found`);
      }

      const history = await productRepo.getPriceHistory(
        parsedParams.data.id,
        limit
      );
      return { productId: parsedParams.data.id, history };
    }
  );
}
