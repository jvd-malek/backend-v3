import { primaryId, money, counter } from '../shared/columns.js';
import { minimumCheck, percentCheck, moneyCheck } from '../shared/constraints.js';
import { timestamps, instant } from '../shared/timestamps.js';
import { pgTable, uuid, varchar, text, integer, pgEnum, unique, doublePrecision, index } from 'drizzle-orm/pg-core';
import { categories } from './category.js';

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
  id: primaryId(),
  title: varchar('title', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
  description: text('description').notNull(),
  price: money('price').notNull(),
  discountPercent: integer('discount_percent').default(0).notNull(),
  discountExpiresAt: instant('discount_expires_at'),
  totalStock: counter('total_stock'),
  totalShowStock: counter('total_show_stock'),
  thumbnail: varchar('thumbnail', { length: 500 }),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'restrict' }),
  condition: productConditionEnum('condition').notNull().default('new'),
  status: productStatusEnum('status').notNull().default('active'),
  rating: doublePrecision('rating').default(0),
  ratingCount: counter('rating_count'),
  videoUrl: varchar('video_url', { length: 500 }),
  videoTitle: varchar('video_title', { length: 255 }),
  videoDescription: text('video_description'),
  ...timestamps(),
}, (t) => ({
  priceCheck: moneyCheck('chk_products_price', t.price),
  discountPercentCheck: percentCheck('chk_products_discount_percent', t.discountPercent),
  totalStockCheck: minimumCheck('chk_products_total_stock', t.totalStock),
  totalShowStockCheck: minimumCheck('chk_products_total_show_stock', t.totalShowStock),
  ratingCountCheck: minimumCheck('chk_products_rating_count', t.ratingCount),
  uq: unique('uq_products_slug').on(t.slug),
  totalStockIdx: index('idx_products_total_stock').on(t.totalStock),
}));