CREATE TABLE IF NOT EXISTS "search_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"query" text NOT NULL,
	"scope" text NOT NULL,
	"result_count" integer NOT NULL,
	"product_ids" uuid[] NOT NULL,
	"selected_product_id" uuid,
	"clicked_at" timestamp with time zone,
	"order_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "search_logs" ADD CONSTRAINT "search_logs_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "search_logs_time" ON "search_logs" USING btree ("created_at");
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE FUNCTION ney_normalize(input text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
 SELECT btrim(regexp_replace(
   regexp_replace(translate(lower(coalesce(input,'')),
     'يكیى۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩','یکیی01234567890123456789'),
     '[ـً-ٰٟ]', '', 'g'),
   '[^a-z0-9ء-غف-يپچژگکیآؤئۀ]+',' ','g'))
$$;
--> statement-breakpoint
-- SQL-only generated columns keep normalized copies out of API projections.
DO $$
DECLARE entity text;
BEGIN
 FOREACH entity IN ARRAY ARRAY['products','articles','courses','workshops'] LOOP
   EXECUTE format('CREATE INDEX %I ON %I(category_id)',entity || '_search_category',entity);
   EXECUTE format('ALTER TABLE %I ADD COLUMN search_title text GENERATED ALWAYS AS (ney_normalize(title)) STORED,
     ADD COLUMN search_body text GENERATED ALWAYS AS (ney_normalize(description)) STORED', entity);
   EXECUTE format('CREATE INDEX %I ON %I USING gin(search_title gin_trgm_ops)',entity || '_title_trgm',entity);
   EXECUTE format('CREATE INDEX %I ON %I USING gin(search_body gin_trgm_ops)',entity || '_body_trgm',entity);
   EXECUTE format('CREATE INDEX %I ON %I USING gin(to_tsvector(''simple'', search_title))',entity || '_title_fts',entity);
 END LOOP;
END $$;
--> statement-breakpoint
CREATE INDEX product_features_search ON product_features USING gin (ney_normalize(value) gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX product_features_owner ON product_features(product_id);
