import {
  pgTable,
  serial,
  text,
  numeric,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
  integer,
  primaryKey,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ---------- products ----------
export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    marketplace: text("marketplace").notNull(),
    externalId: text("external_id").notNull(),
    title: text("title").notNull(),
    productUrl: text("product_url").notNull(),
    imageUrl: text("image_url"),
    seller: text("seller"),
    sellerRating: numeric("seller_rating", { precision: 5, scale: 2 }),
    sellerReviewCount: integer("seller_review_count"),
    condition: text("condition"),
    lastPriceUsd: numeric("last_price_usd", { precision: 12, scale: 2 }),
    lastShippingUsd: numeric("last_shipping_usd", { precision: 12, scale: 2 }),
    metadata: jsonb("metadata"),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    marketplaceExternalIdx: uniqueIndex("products_market_ext_uniq").on(
      table.marketplace,
      table.externalId
    ),
    marketplaceIdx: index("products_marketplace_idx").on(table.marketplace),
    lastSeenIdx: index("products_last_seen_idx").on(table.lastSeenAt),
    priceIdx: index("products_price_idx").on(table.lastPriceUsd),
  })
);

// ---------- price_history ----------
export const priceHistory = pgTable(
  "price_history",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    priceUsd: numeric("price_usd", { precision: 12, scale: 2 }).notNull(),
    shippingUsd: numeric("shipping_usd", { precision: 12, scale: 2 }),
    recordedAt: timestamp("recorded_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    productRecordedIdx: index("price_history_product_recorded_idx").on(
      table.productId,
      table.recordedAt
    ),
  })
);

// ---------- search_jobs ----------
export const searchJobs = pgTable(
  "search_jobs",
  {
    id: text("id").primaryKey(), // UUID gerado pela API
    marketplace: text("marketplace").notNull(),
    query: text("query").notNull(),
    status: text("status").notNull(), // queued | running | completed | failed
    resultCount: integer("result_count"),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => ({
    statusIdx: index("search_jobs_status_idx").on(table.status),
    createdIdx: index("search_jobs_created_idx").on(table.createdAt),
  })
);

// ---------- alerts_notified ----------
export const alertsNotified = pgTable(
  "alerts_notified",
  {
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    alertType: text("alert_type").notNull(), // 'opportunity_detected' | 'price_drop' | ...
    notifiedAt: timestamp("notified_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    action: text("action"),                  // 'bought' | 'ignored' | 'radar' | null
    actionAt: timestamp("action_at", { withTimezone: true }),
    metadata: jsonb("metadata"),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.productId, table.alertType] }),
    notifiedAtIdx: index("alerts_notified_notified_at_idx").on(table.notifiedAt),
    actionIdx: index("alerts_notified_action_idx").on(table.action),
  })
);

// ---------- Relations ----------
export const productsRelations = relations(products, ({ many }) => ({
  priceHistory: many(priceHistory),
}));

export const priceHistoryRelations = relations(priceHistory, ({ one }) => ({
  product: one(products, {
    fields: [priceHistory.productId],
    references: [products.id],
  }),
}));

// ---------- Types inferidos ----------
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type PriceHistory = typeof priceHistory.$inferSelect;
export type NewPriceHistory = typeof priceHistory.$inferInsert;
export type SearchJob = typeof searchJobs.$inferSelect;
export type NewSearchJob = typeof searchJobs.$inferInsert;
export type AlertNotified = typeof alertsNotified.$inferSelect;
export type NewAlertNotified = typeof alertsNotified.$inferInsert;
