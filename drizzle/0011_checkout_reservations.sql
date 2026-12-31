ALTER TABLE "orders" ADD COLUMN "reservation_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "checkout_key" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "checkout_url" text;--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD COLUMN "reserved_stock" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_items_by_order" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_checkout" ON "orders" USING btree ("user_id") WHERE "orders"."status" = 'pending' AND "orders"."reservation_expires_at" IS NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_checkout_expiry" ON "orders" USING btree ("reservation_expires_at") WHERE "orders"."status" = 'pending' AND "orders"."reservation_expires_at" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD CONSTRAINT "chk_sku_reserved" CHECK ("product_variant_options"."reserved_stock" >= 0 AND "product_variant_options"."reserved_stock" <= "product_variant_options"."stock" - "product_variant_options"."show_stock");
--> statement-breakpoint
-- Release inside the status transition. Paid orders immediately sell the
-- restored units in the same transaction, so nobody sees them in between.
CREATE FUNCTION ney_release_checkout() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE line record;
BEGIN
 IF OLD.reservation_expires_at IS NULL THEN RETURN NEW; END IF;
 IF OLD.status <> 'pending' AND NEW.status = 'pending' THEN
   RAISE EXCEPTION 'Cannot reopen a finished reservation';
 END IF;
 IF OLD.status = 'pending' AND NEW.status <> 'pending' THEN
   FOR line IN SELECT sku,quantity FROM order_items
     WHERE order_id=OLD.id AND target_type='product' ORDER BY target_id,sku
   LOOP
     UPDATE product_variant_options SET reserved_stock=reserved_stock-line.quantity,
       show_stock=show_stock+line.quantity, updated_at=now()
       WHERE sku=line.sku AND reserved_stock>=line.quantity;
     IF NOT FOUND THEN RAISE EXCEPTION 'Inconsistent reservation'; END IF;
   END LOOP;
   NEW.checkout_url := NULL;
   NEW.checkout_key := NULL;
 END IF;
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER release_checkout BEFORE UPDATE OF status ON orders
 FOR EACH ROW EXECUTE FUNCTION ney_release_checkout();
--> statement-breakpoint
CREATE FUNCTION ney_guard_reserved_delete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.reserved_stock > 0 THEN RAISE EXCEPTION 'Cannot delete reserved SKU'; END IF;
 RETURN OLD;
END $$;
--> statement-breakpoint
CREATE TRIGGER protect_reserved_sku BEFORE DELETE ON product_variant_options
 FOR EACH ROW EXECUTE FUNCTION ney_guard_reserved_delete();
