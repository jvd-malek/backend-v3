import { primaryId } from '../shared/columns.js';
import { pgTable, uuid, varchar, integer } from 'drizzle-orm/pg-core';
import { products } from './product.js';

export const productImages = pgTable('product_images', {
  id: primaryId(),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  imageUrl: varchar('image_url', { length: 500 }).notNull(),
  order: integer('order').notNull(),
});
