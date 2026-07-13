import { and, eq, desc, asc, sql, gte, lte, SQL } from "drizzle-orm";
import { db as defaultDb } from "../db.js";
import { products, priceHistory } from "../schema.js";
import { Product, ProductUpsert, PricePoint, Marketplace } from "../../domain/Product.js";
import { toDomain, toInsert } from "../mappers/productMapper.js";

type Db = typeof defaultDb;

export interface FindManyOptions {
  marketplace?: Marketplace;
  limit?: number;
  offset?: number;
  minPriceUsd?: number;
  maxPriceUsd?: number;
}

export interface FindPaginatedOptions {
  marketplace?: Marketplace;
  minPriceUsd?: number;
  maxPriceUsd?: number;
  minRating?: number;
  sinceDays?: number;
  sort?: "price_asc" | "price_desc" | "last_seen" | "rating_desc";
  limit: number;
  offset: number;
}

export interface PaginatedProducts {
  items: Product[];
  total: number;
}

export class ProductRepository {
  constructor(private readonly db: Db = defaultDb) {}

  async findById(id: number): Promise<Product | null> {
    const rows = await this.db
      .select()
      .from(products)
      .where(eq(products.id, id))
      .limit(1);
    return rows.length > 0 ? toDomain(rows[0]!) : null;
  }

  async findByExternalId(
    marketplace: Marketplace,
    externalId: string
  ): Promise<Product | null> {
    const rows = await this.db
      .select()
      .from(products)
      .where(
        and(
          eq(products.marketplace, marketplace),
          eq(products.externalId, externalId)
        )
      )
      .limit(1);
    return rows.length > 0 ? toDomain(rows[0]!) : null;
  }

  async findMany(options: FindManyOptions = {}): Promise<Product[]> {
    const conditions: SQL[] = [];
    if (options.marketplace) {
      conditions.push(eq(products.marketplace, options.marketplace));
    }
    if (options.minPriceUsd !== undefined) {
      conditions.push(gte(products.lastPriceUsd, options.minPriceUsd.toString()));
    }
    if (options.maxPriceUsd !== undefined) {
      conditions.push(lte(products.lastPriceUsd, options.maxPriceUsd.toString()));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const rows = await this.db
      .select()
      .from(products)
      .where(whereClause)
      .orderBy(desc(products.lastSeenAt))
      .limit(options.limit ?? 50)
      .offset(options.offset ?? 0);

    return rows.map(toDomain);
  }

  async findWithPagination(
    options: FindPaginatedOptions
  ): Promise<PaginatedProducts> {
    const conditions: SQL[] = [];

    if (options.marketplace) {
      conditions.push(eq(products.marketplace, options.marketplace));
    }
    if (options.minPriceUsd !== undefined) {
      conditions.push(gte(products.lastPriceUsd, options.minPriceUsd.toString()));
    }
    if (options.maxPriceUsd !== undefined) {
      conditions.push(lte(products.lastPriceUsd, options.maxPriceUsd.toString()));
    }
    if (options.minRating !== undefined) {
      conditions.push(gte(products.sellerRating, options.minRating.toString()));
    }
    if (options.sinceDays !== undefined) {
      const since = new Date(Date.now() - options.sinceDays * 24 * 3600 * 1000);
      conditions.push(gte(products.lastSeenAt, since));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Ordenação
    const orderColumn =
      options.sort === "price_asc"
        ? asc(products.lastPriceUsd)
        : options.sort === "price_desc"
          ? desc(products.lastPriceUsd)
          : options.sort === "rating_desc"
            ? desc(products.sellerRating)
            : desc(products.lastSeenAt);

    // Query em paralelo: items + total
    const [rows, countResult] = await Promise.all([
      this.db
        .select()
        .from(products)
        .where(whereClause)
        .orderBy(orderColumn)
        .limit(options.limit)
        .offset(options.offset),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(products)
        .where(whereClause),
    ]);

    return {
      items: rows.map(toDomain),
      total: countResult[0]?.count ?? 0,
    };
  }

  async count(): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(products);
    return row?.count ?? 0;
  }

  async getPriceHistory(
    productId: number,
    limit: number = 100
  ): Promise<PricePoint[]> {
    const rows = await this.db
      .select()
      .from(priceHistory)
      .where(eq(priceHistory.productId, productId))
      .orderBy(desc(priceHistory.recordedAt))
      .limit(limit);

    return rows.map((r) => ({
      productId: r.productId,
      priceUsd: parseFloat(r.priceUsd),
      shippingUsd: r.shippingUsd !== null ? parseFloat(r.shippingUsd) : undefined,
      recordedAt: r.recordedAt,
    }));
  }

  async upsertMany(items: ProductUpsert[]): Promise<number[]> {
    if (items.length === 0) return [];

    return await this.db.transaction(async (tx) => {
      const ids: number[] = [];

      for (const item of items) {
        const insertValues = {
          ...toInsert(item),
          lastSeenAt: new Date(),
        };

        const [row] = await tx
          .insert(products)
          .values(insertValues)
          .onConflictDoUpdate({
            target: [products.marketplace, products.externalId],
            set: {
              title: sql`excluded.title`,
              productUrl: sql`excluded.product_url`,
              imageUrl: sql`excluded.image_url`,
              seller: sql`excluded.seller`,
              sellerRating: sql`excluded.seller_rating`,
              sellerReviewCount: sql`excluded.seller_review_count`,
              condition: sql`excluded.condition`,
              lastPriceUsd: sql`excluded.last_price_usd`,
              lastShippingUsd: sql`excluded.last_shipping_usd`,
              metadata: sql`excluded.metadata`,
              lastSeenAt: sql`excluded.last_seen_at`,
            },
          })
          .returning({ id: products.id });

        if (!row) throw new Error("Upsert did not return id");
        ids.push(row.id);

        if (item.priceUsd !== undefined) {
          await tx.insert(priceHistory).values({
            productId: row.id,
            priceUsd: item.priceUsd.toString(),
            shippingUsd: item.shippingUsd?.toString() ?? null,
          });
        }
      }

      return ids;
    });
  }

  async deleteById(id: number): Promise<void> {
    await this.db.delete(products).where(eq(products.id, id));
  }

  async deleteAll(): Promise<void> {
    await this.db.delete(priceHistory);
    await this.db.delete(products);
  }
}
