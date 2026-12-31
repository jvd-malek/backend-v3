import { primaryId } from '../shared/columns.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, uuid, varchar, boolean, uniqueIndex } from 'drizzle-orm/pg-core';
import { products } from './product.js';

export const productVariants = pgTable('product_variants', {
  id: primaryId(),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 100 }).notNull(),
  isRequired: boolean('is_required').default(false).notNull(),
  isDefault: boolean('is_default').default(false).notNull(),
  ...timestamps(),
}, (t) => ({
  productIdx: uniqueIndex('uq_product_variants_product').on(t.productId),
}));