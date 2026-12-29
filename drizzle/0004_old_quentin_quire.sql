ALTER TABLE "product_variant_options" ALTER COLUMN "stock" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD COLUMN "show_stock" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "product_variants" ADD COLUMN "is_default" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "total_stock" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "total_show_stock" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "video_url" varchar(500);--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "video_title" varchar(255);--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "video_description" text;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_product_variant_options_variant" ON "product_variant_options" USING btree ("variant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_product_variants_product" ON "product_variants" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_products_total_stock" ON "products" USING btree ("total_stock");--> statement-breakpoint
ALTER TABLE "products" DROP COLUMN IF EXISTS "stock";--> statement-breakpoint
ALTER TABLE "products" DROP COLUMN IF EXISTS "show_stock";