import { primaryId } from '../shared/columns.js';
import { pgTable, uuid, varchar, integer } from 'drizzle-orm/pg-core';
import { products } from './product.js';

export const productFeatures = pgTable('product_features', {
  id: primaryId(),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  key: varchar('key', { length: 255 }).notNull(),
  value: varchar('value', { length: 500 }).notNull(),
  order: integer('order').notNull(),
});
