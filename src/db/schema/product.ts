import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  timestamp,
  pgEnum,
  unique,
  doublePrecision,
  index,
} from 'drizzle-orm/pg-core';
import { categories } from './category.js';
import { projects } from './project.js';

export const productConditionEnum = pgEnum('product_condition', [
  'new',
  'like_new',
  'second_hand',
]);

export const productStatusEnum = pgEnum('product_status', [
  'active',
  'inactive',
  'out_of_stock',
  'contact_us',
  'coming_soon',
]);

export const products = pgTable('products', {
  id: uuid('id').defaultRandom().primaryKey(),
  projectId: uuid('project_id').notNull().references(() => projects.id),
  title: varchar('title', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
  description: text('description').notNull(),
  price: integer('price').notNull(),
  discountPercent: integer('discount_percent'),
  discountExpiresAt: timestamp('discount_expires_at'),
  totalStock: integer('total_stock').default(0).notNull(),
  totalShowStock: integer('total_show_stock').default(0).notNull(),
  thumbnail: varchar('thumbnail', { length: 500 }),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'restrict' }),
  condition: productConditionEnum('condition').notNull().default('new'),
  status: productStatusEnum('status').notNull().default('active'),
  rating: doublePrecision('rating').default(0),
  ratingCount: integer('rating_count').default(0),
  videoUrl: varchar('video_url', { length: 500 }),
  videoTitle: varchar('video_title', { length: 255 }),
  videoDescription: text('video_description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  uq: unique('uq_products_project_slug').on(t.projectId, t.slug),
  totalStockIdx: index('idx_products_total_stock').on(t.totalStock),
}));