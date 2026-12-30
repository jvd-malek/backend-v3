import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';
import { productVariants } from './productVariant.js';

export const productVariantOptions = pgTable('product_variant_options', {
  id: uuid('id').defaultRandom().primaryKey(),
  variantId: uuid('variant_id')
    .notNull()
    .references(() => productVariants.id, { onDelete: 'cascade' }),
  value: varchar('value', { length: 100 }).notNull(),
  priceModifier: integer('price_modifier').default(0),
  stock: integer('stock').default(0).notNull(),
  showStock: integer('show_stock').default(0).notNull(),
  order: integer('order').default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  variantIdx: index('idx_product_variant_options_variant').on(t.variantId),
}));