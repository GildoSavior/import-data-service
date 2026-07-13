import { and, eq, desc, sql } from "drizzle-orm";
import { db as defaultDb } from "../db.js";
import { products, priceHistory } from "../schema.js";
import { Product, ProductUpsert, Marketplace } from "../../domain/Product.js";
import { toDomain, toInsert } from "../mappers/productMapper.js";

type Db = typeof defaultDb;

export interface FindManyOptions {
  marketplace?: Marketplace;
  limit?: number;
  offset?: number;
  minPriceUsd?: number;
  maxPriceUsd?: number;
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
    const conditions = [];
    if (options.marketplace) {
      conditions.push(eq(products.marketplace, options.marketplace));
    }
    if (options.minPriceUsd !== undefined) {
      conditions.push(
        sql`${products.lastPriceUsd} >= ${options.minPriceUsd.toString()}`
      );
    }
    if (options.maxPriceUsd !== undefined) {
      conditions.push(
        sql`${products.lastPriceUsd} <= ${options.maxPriceUsd.toString()}`
      );
    }

    const query = this.db
      .select()
      .from(products)
      .orderBy(desc(products.lastSeenAt))
      .limit(options.limit ?? 50)
      .offset(options.offset ?? 0);

    const rows =
      conditions.length > 0 ? await query.where(and(...conditions)) : await query;

    return rows.map(toDomain);
  }

  async count(): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(products);
    return row?.count ?? 0;
  }

  /**
   * Upsert de vários produtos em transação, com snapshot no price_history.
   * Retorna os IDs dos produtos afetados.
   */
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
    // priceHistory tem ON DELETE CASCADE, mas apagamos explicitamente por segurança
    await this.db.delete(priceHistory);
    await this.db.delete(products);
  }
}
