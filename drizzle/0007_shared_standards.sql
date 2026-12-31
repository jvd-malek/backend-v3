-- Old timestamps represent UTC instants. Daily view keys retain their calendar date.
ALTER TABLE "article_sections" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "article_sections" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "articles" SET "views" = 0 WHERE "views" IS NULL;--> statement-breakpoint
ALTER TABLE "articles" ALTER COLUMN "views" SET NOT NULL;--> statement-breakpoint
UPDATE "articles" SET "is_published" = false WHERE "is_published" IS NULL;--> statement-breakpoint
ALTER TABLE "articles" ALTER COLUMN "is_published" SET NOT NULL;--> statement-breakpoint
UPDATE "articles" SET "rating_count" = 0 WHERE "rating_count" IS NULL;--> statement-breakpoint
ALTER TABLE "articles" ALTER COLUMN "rating_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "articles" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "articles" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "assessments" SET "is_free" = true WHERE "is_free" IS NULL;--> statement-breakpoint
ALTER TABLE "assessments" ALTER COLUMN "is_free" SET NOT NULL;--> statement-breakpoint
UPDATE "assessments" SET "used_free_slot" = false WHERE "used_free_slot" IS NULL;--> statement-breakpoint
ALTER TABLE "assessments" ALTER COLUMN "used_free_slot" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "assessments" ALTER COLUMN "submitted_at" SET DATA TYPE timestamp with time zone USING "submitted_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "assessments" ALTER COLUMN "reviewed_at" SET DATA TYPE timestamp with time zone USING "reviewed_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "assessments" ALTER COLUMN "expires_at" SET DATA TYPE timestamp with time zone USING "expires_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "assessments" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "assessments" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "banners" SET "order" = 0 WHERE "order" IS NULL;--> statement-breakpoint
ALTER TABLE "banners" ALTER COLUMN "order" SET NOT NULL;--> statement-breakpoint
UPDATE "banners" SET "is_active" = true WHERE "is_active" IS NULL;--> statement-breakpoint
ALTER TABLE "banners" ALTER COLUMN "is_active" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "banners" ALTER COLUMN "starts_at" SET DATA TYPE timestamp with time zone USING "starts_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "banners" ALTER COLUMN "expires_at" SET DATA TYPE timestamp with time zone USING "expires_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "banners" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "banners" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "cart_items" SET "quantity" = 1 WHERE "quantity" IS NULL;--> statement-breakpoint
ALTER TABLE "cart_items" ALTER COLUMN "quantity" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "cart_items" ALTER COLUMN "unit_price" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "cart_items" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "carts" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "carts" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "categories" SET "order" = 0 WHERE "order" IS NULL;--> statement-breakpoint
ALTER TABLE "categories" ALTER COLUMN "order" SET NOT NULL;--> statement-breakpoint
UPDATE "categories" SET "is_active" = true WHERE "is_active" IS NULL;--> statement-breakpoint
ALTER TABLE "categories" ALTER COLUMN "is_active" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "categories" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "categories" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "chapters" SET "is_published" = false WHERE "is_published" IS NULL;--> statement-breakpoint
ALTER TABLE "chapters" ALTER COLUMN "is_published" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "chapters" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "chapters" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "comments" SET "is_approved" = false WHERE "is_approved" IS NULL;--> statement-breakpoint
ALTER TABLE "comments" ALTER COLUMN "is_approved" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "comments" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "comments" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "coupon_usages" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "coupons" ALTER COLUMN "discount_value" SET DATA TYPE bigint;--> statement-breakpoint
UPDATE "coupons" SET "used_count" = 0 WHERE "used_count" IS NULL;--> statement-breakpoint
ALTER TABLE "coupons" ALTER COLUMN "used_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "coupons" ALTER COLUMN "expires_at" SET DATA TYPE timestamp with time zone USING "expires_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "coupons" SET "is_active" = true WHERE "is_active" IS NULL;--> statement-breakpoint
ALTER TABLE "coupons" ALTER COLUMN "is_active" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "coupons" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "coupons" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "course_progress" SET "is_completed" = false WHERE "is_completed" IS NULL;--> statement-breakpoint
ALTER TABLE "course_progress" ALTER COLUMN "is_completed" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "course_progress" ALTER COLUMN "completed_at" SET DATA TYPE timestamp with time zone USING "completed_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "course_progress" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "course_progress" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "price" SET DATA TYPE bigint;--> statement-breakpoint
UPDATE "courses" SET "is_free" = false WHERE "is_free" IS NULL;--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "is_free" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "discount_percent" SET DEFAULT 0;--> statement-breakpoint
UPDATE "courses" SET "discount_percent" = 0 WHERE "discount_percent" IS NULL;--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "discount_percent" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "discount_expires_at" SET DATA TYPE timestamp with time zone USING "discount_expires_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "courses" SET "rating_count" = 0 WHERE "rating_count" IS NULL;--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "rating_count" SET NOT NULL;--> statement-breakpoint
UPDATE "courses" SET "enrollment_count" = 0 WHERE "enrollment_count" IS NULL;--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "enrollment_count" SET NOT NULL;--> statement-breakpoint
UPDATE "courses" SET "is_published" = false WHERE "is_published" IS NULL;--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "is_published" SET NOT NULL;--> statement-breakpoint
UPDATE "courses" SET "daily_free_limit" = 2 WHERE "daily_free_limit" IS NULL;--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "daily_free_limit" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "daily_free_views" ALTER COLUMN "date" SET DATA TYPE date;--> statement-breakpoint
ALTER TABLE "daily_free_views" ALTER COLUMN "date" SET DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Tehran')::date;--> statement-breakpoint
UPDATE "daily_free_views" SET "watched_count" = 0 WHERE "watched_count" IS NULL;--> statement-breakpoint
ALTER TABLE "daily_free_views" ALTER COLUMN "watched_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "daily_free_views" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "daily_free_views" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "enrollments" ALTER COLUMN "paid_price" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "enrollments" ALTER COLUMN "enrolled_at" SET DATA TYPE timestamp with time zone USING "enrolled_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "faqs" SET "is_active" = true WHERE "is_active" IS NULL;--> statement-breakpoint
ALTER TABLE "faqs" ALTER COLUMN "is_active" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "faqs" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "faqs" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "instructor_profiles" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "instructor_profiles" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "inventory_logs" ALTER COLUMN "unit_price" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "inventory_logs" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "notification_reads" ALTER COLUMN "read_at" SET DATA TYPE timestamp with time zone USING "read_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "notifications" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "order_items" SET "quantity" = 1 WHERE "quantity" IS NULL;--> statement-breakpoint
ALTER TABLE "order_items" ALTER COLUMN "quantity" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "order_items" ALTER COLUMN "unit_price" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "order_items" ALTER COLUMN "discount_amount" SET DATA TYPE bigint;--> statement-breakpoint
UPDATE "order_items" SET "discount_amount" = 0 WHERE "discount_amount" IS NULL;--> statement-breakpoint
ALTER TABLE "order_items" ALTER COLUMN "discount_amount" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "order_items" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "total_price" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "discount_amount" SET DATA TYPE bigint;--> statement-breakpoint
UPDATE "orders" SET "discount_amount" = 0 WHERE "discount_amount" IS NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "discount_amount" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "coupon_discount" SET DATA TYPE bigint;--> statement-breakpoint
UPDATE "orders" SET "coupon_discount" = 0 WHERE "coupon_discount" IS NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "coupon_discount" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "final_price" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "shipping_cost" SET DATA TYPE bigint;--> statement-breakpoint
UPDATE "orders" SET "shipping_cost" = 0 WHERE "shipping_cost" IS NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "shipping_cost" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "otps" ALTER COLUMN "expires_at" SET DATA TYPE timestamp with time zone USING "expires_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "otps" SET "is_used" = false WHERE "is_used" IS NULL;--> statement-breakpoint
ALTER TABLE "otps" ALTER COLUMN "is_used" SET NOT NULL;--> statement-breakpoint
UPDATE "otps" SET "attempts" = 0 WHERE "attempts" IS NULL;--> statement-breakpoint
ALTER TABLE "otps" ALTER COLUMN "attempts" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "otps" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "product_variant_options" ALTER COLUMN "price_modifier" SET DATA TYPE bigint;--> statement-breakpoint
UPDATE "product_variant_options" SET "price_modifier" = 0 WHERE "price_modifier" IS NULL;--> statement-breakpoint
ALTER TABLE "product_variant_options" ALTER COLUMN "price_modifier" SET NOT NULL;--> statement-breakpoint
UPDATE "product_variant_options" SET "order" = 0 WHERE "order" IS NULL;--> statement-breakpoint
ALTER TABLE "product_variant_options" ALTER COLUMN "order" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "product_variant_options" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "product_variant_options" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "product_variants" SET "is_required" = false WHERE "is_required" IS NULL;--> statement-breakpoint
ALTER TABLE "product_variants" ALTER COLUMN "is_required" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "product_variants" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "product_variants" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "price" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "discount_percent" SET DEFAULT 0;--> statement-breakpoint
UPDATE "products" SET "discount_percent" = 0 WHERE "discount_percent" IS NULL;--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "discount_percent" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "discount_expires_at" SET DATA TYPE timestamp with time zone USING "discount_expires_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "products" SET "rating_count" = 0 WHERE "rating_count" IS NULL;--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "rating_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "ratings" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "session_sections" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "session_sections" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "sessions" SET "is_free" = false WHERE "is_free" IS NULL;--> statement-breakpoint
ALTER TABLE "sessions" ALTER COLUMN "is_free" SET NOT NULL;--> statement-breakpoint
UPDATE "sessions" SET "is_published" = false WHERE "is_published" IS NULL;--> statement-breakpoint
ALTER TABLE "sessions" ALTER COLUMN "is_published" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "sessions" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "sessions" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "styles" SET "order" = 0 WHERE "order" IS NULL;--> statement-breakpoint
ALTER TABLE "styles" ALTER COLUMN "order" SET NOT NULL;--> statement-breakpoint
UPDATE "styles" SET "is_active" = true WHERE "is_active" IS NULL;--> statement-breakpoint
ALTER TABLE "styles" ALTER COLUMN "is_active" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "styles" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "styles" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "price" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "discount_percent" SET DEFAULT 0;--> statement-breakpoint
UPDATE "subscriptions" SET "discount_percent" = 0 WHERE "discount_percent" IS NULL;--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "discount_percent" SET NOT NULL;--> statement-breakpoint
UPDATE "subscriptions" SET "is_active" = true WHERE "is_active" IS NULL;--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "is_active" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "ticket_messages" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "tickets" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "tickets" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "user_subscriptions" ALTER COLUMN "paid_price" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "user_subscriptions" ALTER COLUMN "start_date" SET DATA TYPE timestamp with time zone USING "start_date" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "user_subscriptions" ALTER COLUMN "end_date" SET DATA TYPE timestamp with time zone USING "end_date" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "user_subscriptions" SET "is_active" = true WHERE "is_active" IS NULL;--> statement-breakpoint
ALTER TABLE "user_subscriptions" ALTER COLUMN "is_active" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "user_subscriptions" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "users" SET "is_email_subscribed" = false WHERE "is_email_subscribed" IS NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "is_email_subscribed" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "total_purchase" SET DATA TYPE bigint;--> statement-breakpoint
UPDATE "users" SET "total_purchase" = 0 WHERE "total_purchase" IS NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "total_purchase" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "wishlists" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "workshop_enrollments" ALTER COLUMN "paid_price" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "workshop_enrollments" ALTER COLUMN "enrolled_at" SET DATA TYPE timestamp with time zone USING "enrolled_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "workshops" ALTER COLUMN "price" SET DATA TYPE bigint;--> statement-breakpoint
UPDATE "workshops" SET "current_enrollment" = 0 WHERE "current_enrollment" IS NULL;--> statement-breakpoint
ALTER TABLE "workshops" ALTER COLUMN "current_enrollment" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "workshops" ALTER COLUMN "discount_percent" SET DEFAULT 0;--> statement-breakpoint
UPDATE "workshops" SET "discount_percent" = 0 WHERE "discount_percent" IS NULL;--> statement-breakpoint
ALTER TABLE "workshops" ALTER COLUMN "discount_percent" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "workshops" ALTER COLUMN "discount_expires_at" SET DATA TYPE timestamp with time zone USING "discount_expires_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "workshops" ALTER COLUMN "start_date" SET DATA TYPE timestamp with time zone USING "start_date" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "workshops" ALTER COLUMN "end_date" SET DATA TYPE timestamp with time zone USING "end_date" AT TIME ZONE 'UTC';--> statement-breakpoint
UPDATE "workshops" SET "is_published" = false WHERE "is_published" IS NULL;--> statement-breakpoint
ALTER TABLE "workshops" ALTER COLUMN "is_published" SET NOT NULL;--> statement-breakpoint
UPDATE "workshops" SET "rating_count" = 0 WHERE "rating_count" IS NULL;--> statement-breakpoint
ALTER TABLE "workshops" ALTER COLUMN "rating_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "workshops" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "workshops" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "articles" ADD CONSTRAINT "chk_articles_views" CHECK ("articles"."views" >= 0);--> statement-breakpoint
ALTER TABLE "articles" ADD CONSTRAINT "chk_articles_rating_count" CHECK ("articles"."rating_count" >= 0);--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "chk_cart_items_quantity" CHECK ("cart_items"."quantity" >= 1);--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "chk_cart_items_unit_price" CHECK ("cart_items"."unit_price" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "coupons" ADD CONSTRAINT "chk_coupons_discount_value" CHECK ("coupons"."discount_value" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "coupons" ADD CONSTRAINT "chk_coupons_percent" CHECK ("coupons"."discount_type" <> 'percent' OR "coupons"."discount_value" <= 100);--> statement-breakpoint
ALTER TABLE "coupons" ADD CONSTRAINT "chk_coupons_used_count" CHECK ("coupons"."used_count" >= 0);--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "chk_courses_price" CHECK ("courses"."price" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "chk_courses_discount_percent" CHECK ("courses"."discount_percent" BETWEEN 0 AND 100);--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "chk_courses_rating_count" CHECK ("courses"."rating_count" >= 0);--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "chk_courses_enrollment_count" CHECK ("courses"."enrollment_count" >= 0);--> statement-breakpoint
ALTER TABLE "daily_free_views" ADD CONSTRAINT "chk_daily_free_views_watched_count" CHECK ("daily_free_views"."watched_count" >= 0);--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "chk_enrollments_paid_price" CHECK ("enrollments"."paid_price" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "inventory_logs" ADD CONSTRAINT "chk_inventory_logs_unit_price" CHECK ("inventory_logs"."unit_price" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "chk_order_items_quantity" CHECK ("order_items"."quantity" >= 1);--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "chk_order_items_unit_price" CHECK ("order_items"."unit_price" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "chk_order_items_discount_amount" CHECK ("order_items"."discount_amount" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "chk_orders_total_price" CHECK ("orders"."total_price" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "chk_orders_discount_amount" CHECK ("orders"."discount_amount" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "chk_orders_coupon_discount" CHECK ("orders"."coupon_discount" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "chk_orders_final_price" CHECK ("orders"."final_price" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "chk_orders_shipping_cost" CHECK ("orders"."shipping_cost" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "otps" ADD CONSTRAINT "chk_otps_attempts" CHECK ("otps"."attempts" >= 0);--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD CONSTRAINT "chk_product_variant_options_price_modifier" CHECK ("product_variant_options"."price_modifier" BETWEEN -9007199254740991 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD CONSTRAINT "chk_product_variant_options_stock" CHECK ("product_variant_options"."stock" >= 0);--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD CONSTRAINT "chk_product_variant_options_show_stock" CHECK ("product_variant_options"."show_stock" >= 0);--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "chk_products_price" CHECK ("products"."price" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "chk_products_discount_percent" CHECK ("products"."discount_percent" BETWEEN 0 AND 100);--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "chk_products_total_stock" CHECK ("products"."total_stock" >= 0);--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "chk_products_total_show_stock" CHECK ("products"."total_show_stock" >= 0);--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "chk_products_rating_count" CHECK ("products"."rating_count" >= 0);--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "chk_subscriptions_price" CHECK ("subscriptions"."price" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "chk_subscriptions_discount_percent" CHECK ("subscriptions"."discount_percent" BETWEEN 0 AND 100);--> statement-breakpoint
ALTER TABLE "user_subscriptions" ADD CONSTRAINT "chk_user_subscriptions_paid_price" CHECK ("user_subscriptions"."paid_price" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "chk_users_total_purchase" CHECK ("users"."total_purchase" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "workshop_enrollments" ADD CONSTRAINT "chk_workshop_enrollments_paid_price" CHECK ("workshop_enrollments"."paid_price" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "workshops" ADD CONSTRAINT "chk_workshops_price" CHECK ("workshops"."price" BETWEEN 0 AND 9007199254740991);--> statement-breakpoint
ALTER TABLE "workshops" ADD CONSTRAINT "chk_workshops_current_enrollment" CHECK ("workshops"."current_enrollment" >= 0);--> statement-breakpoint
ALTER TABLE "workshops" ADD CONSTRAINT "chk_workshops_discount_percent" CHECK ("workshops"."discount_percent" BETWEEN 0 AND 100);--> statement-breakpoint
ALTER TABLE "workshops" ADD CONSTRAINT "chk_workshops_rating_count" CHECK ("workshops"."rating_count" >= 0);