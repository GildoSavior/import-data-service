CREATE TABLE IF NOT EXISTS "alerts_notified" (
	"product_id" integer NOT NULL,
	"alert_type" text NOT NULL,
	"notified_at" timestamp with time zone DEFAULT now() NOT NULL,
	"action" text,
	"action_at" timestamp with time zone,
	"metadata" jsonb,
	CONSTRAINT "alerts_notified_product_id_alert_type_pk" PRIMARY KEY("product_id","alert_type")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "alerts_notified" ADD CONSTRAINT "alerts_notified_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "alerts_notified_notified_at_idx" ON "alerts_notified" USING btree ("notified_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "alerts_notified_action_idx" ON "alerts_notified" USING btree ("action");