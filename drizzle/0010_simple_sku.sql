ALTER TABLE "product_variant_options" DROP CONSTRAINT "chk_product_variant_options_price_modifier";--> statement-breakpoint
DROP INDEX IF EXISTS "idx_product_variant_options_variant";--> statement-breakpoint
DROP INDEX IF EXISTS "idx_product_variants_product";--> statement-breakpoint
ALTER TABLE "inventory_logs" ADD COLUMN "sku" integer;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "sku" integer;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "weight_grams" integer;--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD COLUMN "sku" integer NOT NULL GENERATED ALWAYS AS IDENTITY (sequence name "product_variant_options_sku_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1);--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD COLUMN "price" bigint;
--> statement-breakpoint
UPDATE product_variant_options o SET price=p.price+o.price_modifier
 FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id=o.variant_id;
--> statement-breakpoint
ALTER TABLE product_variant_options ALTER COLUMN price SET NOT NULL;--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD COLUMN "weight_grams" integer;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_sku_code" ON "product_variant_options" USING btree ("sku");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_sku_value" ON "product_variant_options" USING btree ("variant_id","value");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_product_variants_product" ON "product_variants" USING btree ("product_id");--> statement-breakpoint
ALTER TABLE "product_variant_options" DROP COLUMN IF EXISTS "price_modifier";--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD CONSTRAINT "chk_sku_price" CHECK ("product_variant_options"."price" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD CONSTRAINT "chk_sku_weight" CHECK ("product_variant_options"."weight_grams" >= 1);--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD CONSTRAINT "chk_sku_display" CHECK ("product_variant_options"."show_stock" <= "product_variant_options"."stock");
--> statement-breakpoint
INSERT INTO product_variants(product_id,name,is_default)
 SELECT id,'پیش‌فرض',true FROM products p WHERE NOT EXISTS
 (SELECT 1 FROM product_variants v WHERE v.product_id=p.id);
--> statement-breakpoint
INSERT INTO product_variant_options(variant_id,value,price,stock,show_stock)
 SELECT v.id,'پیش‌فرض',p.price,p.total_stock,p.total_show_stock FROM products p
 JOIN product_variants v ON v.product_id=p.id WHERE v.is_default AND NOT EXISTS
 (SELECT 1 FROM product_variant_options o WHERE o.variant_id=v.id);
--> statement-breakpoint
DO $$ BEGIN
 IF EXISTS(SELECT v.id FROM product_variants v LEFT JOIN product_variant_options o ON v.id=o.variant_id
  GROUP BY v.id HAVING count(o.id)=0 OR (v.is_default AND count(o.id)<>1))
 THEN RAISE EXCEPTION 'Resolve invalid SKU groups before migration'; END IF;
END $$;
--> statement-breakpoint
CREATE FUNCTION ney_sync_sku() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE group_id uuid := coalesce(NEW.variant_id,OLD.variant_id);
DECLARE owner_id uuid;
DECLARE simple boolean;
BEGIN
 SELECT product_id,is_default INTO owner_id,simple FROM product_variants WHERE id=group_id FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF simple AND (SELECT count(*) FROM product_variant_options WHERE variant_id=group_id)>1 THEN
   RAISE EXCEPTION 'Default group must have a single SKU';
 END IF;
 UPDATE products SET total_stock=s.real_stock,total_show_stock=s.visible,price=s.minimum,updated_at=now()
 FROM (SELECT sum(stock) real_stock,sum(show_stock) visible,
   coalesce(min(price) FILTER(WHERE show_stock>0),min(price)) minimum
   FROM product_variant_options WHERE variant_id=group_id) s
 WHERE products.id=owner_id;
 RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER sync_sku AFTER INSERT OR UPDATE OR DELETE ON product_variant_options
 FOR EACH ROW EXECUTE FUNCTION ney_sync_sku();
--> statement-breakpoint
UPDATE products p SET total_stock=s.real_stock,total_show_stock=s.visible,price=s.minimum
 FROM (SELECT v.product_id,sum(o.stock) real_stock,sum(o.show_stock) visible,
   coalesce(min(o.price) FILTER(WHERE o.show_stock>0),min(o.price)) minimum
   FROM product_variant_options o JOIN product_variants v ON v.id=o.variant_id GROUP BY v.product_id) s
 WHERE p.id=s.product_id;
