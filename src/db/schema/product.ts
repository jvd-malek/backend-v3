import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { categories } from './category';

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
  title: varchar('title', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).unique().notNull(),
  description: text('description').notNull(),
  price: integer('price').notNull(),
  discountPercent: integer('discount_percent'),
  discountExpiresAt: timestamp('discount_expires_at'),
  stock: integer('stock').default(0),
  showStock: integer('show_stock').default(0).notNull(),
  thumbnail: varchar('thumbnail', { length: 500 }),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'restrict' }),
  condition: productConditionEnum('condition').notNull().default('new'),
  status: productStatusEnum('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
