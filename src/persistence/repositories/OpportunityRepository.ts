import { sql, SQL } from "drizzle-orm";
import { db as defaultDb } from "../db.js";
import { Opportunity } from "../../domain/Opportunity.js";
import { Marketplace, ProductCondition } from "../../domain/Product.js";
import { CardGroup } from "../../domain/ImportCost.js";
import { ImportCostCalculator } from "../../services/ImportCostCalculator.js";

type Db = typeof defaultDb;

export interface FindOpportunitiesOptions {
  marketplace?: Marketplace;
  minDiscountPct?: number;
  maxPriceUsd?: number;
  limit: number;
  offset: number;

  // Enriquecimento opcional com custo de importação
  cardGroup?: CardGroup;
  exchangeRate?: number;
}

export interface OpportunitiesResult {
  items: Opportunity[];
  total: number;
}

// Tipo da linha crua da view
interface OpportunityRow {
  [key: string]: unknown;
  product_id: number;
  marketplace: string;
  title: string;
  product_url: string;
  image_url: string | null;
  seller: string;
  seller_rating: string;
  seller_review_count: number;
  condition: string | null;
  current_price_usd: string;
  current_shipping_usd: string | null;
  median_price_usd: string;
  avg_price_usd: string;
  min_price_usd: string;
  max_price_usd: string;
  samples_count: string; // COUNT(*) is bigint; postgres.js returns it as a string
  discount_pct: string;
  last_seen_at: Date;
}

function parseCondition(raw: string | null): ProductCondition {
  if (raw === "new" || raw === "used" || raw === "refurbished") return raw;
  return null;
}

export class OpportunityRepository {
  private readonly calculator: ImportCostCalculator;

  constructor(
    private readonly db: Db = defaultDb,
    calculator?: ImportCostCalculator
  ) {
    this.calculator = calculator ?? new ImportCostCalculator();
  }

  async findOpportunities(
    options: FindOpportunitiesOptions
  ): Promise<OpportunitiesResult> {
    const wheres: SQL[] = [];

    if (options.marketplace) {
      wheres.push(sql`marketplace = ${options.marketplace}`);
    }
    if (options.minDiscountPct !== undefined) {
      wheres.push(sql`discount_pct >= ${options.minDiscountPct}`);
    }
    if (options.maxPriceUsd !== undefined) {
      wheres.push(sql`current_price_usd <= ${options.maxPriceUsd}`);
    }

    const whereClause =
      wheres.length > 0 ? sql`WHERE ${sql.join(wheres, sql` AND `)}` : sql``;

    const [itemsResult, countResult] = await Promise.all([
      this.db.execute<OpportunityRow>(sql`
        SELECT * FROM opportunities
        ${whereClause}
        ORDER BY discount_pct DESC
        LIMIT ${options.limit}
        OFFSET ${options.offset}
      `),
      this.db.execute<{ total: number }>(sql`
        SELECT COUNT(*)::int AS total FROM opportunities ${whereClause}
      `),
    ]);

    const items = itemsResult.map((row) =>
      this.toDomain(row, options.cardGroup, options.exchangeRate)
    );
    const total = countResult[0]?.total ?? 0;

    return { items, total };
  }

  async findByProductId(
    productId: number,
    cardGroup?: CardGroup,
    exchangeRate?: number
  ): Promise<Opportunity | null> {
    const rows = await this.db.execute<OpportunityRow>(sql`
      SELECT * FROM opportunities WHERE product_id = ${productId} LIMIT 1
    `);
    return rows.length > 0
      ? this.toDomain(rows[0]!, cardGroup, exchangeRate)
      : null;
  }

  private toDomain(
    row: OpportunityRow,
    cardGroup?: CardGroup,
    exchangeRate?: number
  ): Opportunity {
    const currentPriceUsd = parseFloat(row.current_price_usd);
    const currentShippingUsd =
      row.current_shipping_usd !== null
        ? parseFloat(row.current_shipping_usd)
        : undefined;

    const base: Opportunity = {
      productId: row.product_id,
      marketplace: row.marketplace as Marketplace,
      title: row.title,
      productUrl: row.product_url,
      imageUrl: row.image_url ?? undefined,
      seller: row.seller,
      sellerRating: parseFloat(row.seller_rating),
      sellerReviewCount: row.seller_review_count,
      condition: parseCondition(row.condition),
      currentPriceUsd,
      currentShippingUsd,
      medianPriceUsd: parseFloat(row.median_price_usd),
      avgPriceUsd: parseFloat(row.avg_price_usd),
      minPriceUsd: parseFloat(row.min_price_usd),
      maxPriceUsd: parseFloat(row.max_price_usd),
      samplesCount: parseInt(row.samples_count, 10),
      discountPct: parseFloat(row.discount_pct),
      lastSeenAt: row.last_seen_at,
    };

    // Se cardGroup fornecido, calcular custo de importação
    if (cardGroup) {
      base.importCost = this.calculator.calculate({
        productPriceUsd: currentPriceUsd,
        shippingUsd: currentShippingUsd,
        productTitle: row.title,
        cardGroup,
        exchangeRate,
      });
    }

    return base;
  }
}
