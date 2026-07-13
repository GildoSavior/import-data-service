CREATE TABLE IF NOT EXISTS "price_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"price_usd" numeric(12, 2) NOT NULL,
	"shipping_usd" numeric(12, 2),
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"marketplace" text NOT NULL,
	"external_id" text NOT NULL,
	"title" text NOT NULL,
	"product_url" text NOT NULL,
	"image_url" text,
	"seller" text,
	"seller_rating" numeric(5, 2),
	"seller_review_count" integer,
	"condition" text,
	"last_price_usd" numeric(12, 2),
	"last_shipping_usd" numeric(12, 2),
	"metadata" jsonb,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "search_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"marketplace" text NOT NULL,
	"query" text NOT NULL,
	"status" text NOT NULL,
	"result_count" integer,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "price_history" ADD CONSTRAINT "price_history_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "price_history_product_recorded_idx" ON "price_history" USING btree ("product_id","recorded_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "products_market_ext_uniq" ON "products" USING btree ("marketplace","external_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "products_marketplace_idx" ON "products" USING btree ("marketplace");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "products_last_seen_idx" ON "products" USING btree ("last_seen_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "products_price_idx" ON "products" USING btree ("last_price_usd");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "search_jobs_status_idx" ON "search_jobs" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "search_jobs_created_idx" ON "search_jobs" USING btree ("created_at");