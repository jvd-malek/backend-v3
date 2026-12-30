-- Run through the transactional Drizzle migrator on an isolated NeyNegar database.
LOCK TABLE "projects", "instructor_projects" IN ACCESS EXCLUSIVE MODE;--> statement-breakpoint
DO $guard$
BEGIN
  IF EXISTS (SELECT 1 FROM "projects" WHERE slug <> 'neynegar' OR NOT is_active) THEN
    RAISE EXCEPTION 'Isolate and audit NeyNegar data before migration 0006';
  END IF;
END
$guard$;--> statement-breakpoint
CREATE TYPE "public"."shipping_method" AS ENUM('pickup', 'post');--> statement-breakpoint
ALTER TABLE "articles" DROP CONSTRAINT "uq_articles_project_slug";--> statement-breakpoint
ALTER TABLE "carts" DROP CONSTRAINT "uq_carts_user_project";--> statement-breakpoint
ALTER TABLE "categories" DROP CONSTRAINT "uq_categories_project_slug";--> statement-breakpoint
ALTER TABLE "courses" DROP CONSTRAINT "uq_courses_project_slug";--> statement-breakpoint
ALTER TABLE "products" DROP CONSTRAINT "uq_products_project_slug";--> statement-breakpoint
ALTER TABLE "styles" DROP CONSTRAINT "uq_styles_project_slug";--> statement-breakpoint
ALTER TABLE "workshops" DROP CONSTRAINT "uq_workshops_project_slug";--> statement-breakpoint
ALTER TABLE "articles" DROP CONSTRAINT "articles_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "assessments" DROP CONSTRAINT "assessments_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "banners" DROP CONSTRAINT "banners_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "carts" DROP CONSTRAINT "carts_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "categories" DROP CONSTRAINT "categories_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "coupons" DROP CONSTRAINT "coupons_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "courses" DROP CONSTRAINT "courses_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "faqs" DROP CONSTRAINT "faqs_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "orders" DROP CONSTRAINT "orders_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "products" DROP CONSTRAINT "products_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "styles" DROP CONSTRAINT "styles_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "subscriptions" DROP CONSTRAINT "subscriptions_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "tickets" DROP CONSTRAINT "tickets_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "workshops" DROP CONSTRAINT "workshops_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "shipping_method" "shipping_method";--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "shipping_cost" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "weight" integer;--> statement-breakpoint
ALTER TABLE "articles" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "assessments" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "banners" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "carts" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "categories" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "coupons" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "courses" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "faqs" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "notifications" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "orders" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "products" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "styles" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "tickets" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "workshops" DROP COLUMN IF EXISTS "project_id";--> statement-breakpoint
ALTER TABLE "articles" ADD CONSTRAINT "uq_articles_slug" UNIQUE("slug");--> statement-breakpoint
ALTER TABLE "carts" ADD CONSTRAINT "uq_carts_user" UNIQUE("user_id");--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "uq_categories_slug" UNIQUE("slug");--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "uq_courses_slug" UNIQUE("slug");--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "uq_products_slug" UNIQUE("slug");--> statement-breakpoint
ALTER TABLE "styles" ADD CONSTRAINT "uq_styles_slug" UNIQUE("slug");--> statement-breakpoint
ALTER TABLE "workshops" ADD CONSTRAINT "uq_workshops_slug" UNIQUE("slug");
--> statement-breakpoint
DROP TABLE "instructor_projects";--> statement-breakpoint
DROP TABLE "projects";
