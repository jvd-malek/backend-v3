import { primaryId, money, counter } from '../shared/columns.js';
import { minimumCheck, moneyCheck } from '../shared/constraints.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, uuid, varchar, integer, index } from 'drizzle-orm/pg-core';
import { productVariants } from './productVariant.js';

export const productVariantOptions = pgTable('product_variant_options', {
  id: primaryId(),
  variantId: uuid('variant_id')
    .notNull()
    .references(() => productVariants.id, { onDelete: 'cascade' }),
  value: varchar('value', { length: 100 }).notNull(),
  priceModifier: money('price_modifier').default(0).notNull(),
  stock: counter('stock'),
  showStock: counter('show_stock'),
  order: integer('order').default(0).notNull(),
  ...timestamps(),
}, (t) => ({
  priceModifierCheck: moneyCheck('chk_product_variant_options_price_modifier', t.priceModifier, true),
  stockCheck: minimumCheck('chk_product_variant_options_stock', t.stock),
  showStockCheck: minimumCheck('chk_product_variant_options_show_stock', t.showStock),
  variantIdx: index('idx_product_variant_options_variant').on(t.variantId),
}));