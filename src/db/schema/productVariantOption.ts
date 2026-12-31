import {sql} from 'drizzle-orm';
import {check, uniqueIndex} from 'drizzle-orm/pg-core';
import { primaryId, money, counter } from '../shared/columns.js';
import { minimumCheck, moneyCheck } from '../shared/constraints.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, uuid, varchar, integer } from 'drizzle-orm/pg-core';
import { productVariants } from './productVariant.js';

export const productVariantOptions = pgTable('product_variant_options', {
  id: primaryId(),
  variantId: uuid('variant_id')
    .notNull()
    .references(() => productVariants.id, { onDelete: 'cascade' }),
  value: varchar('value', { length: 100 }).notNull(),
  sku: integer('sku').generatedAlwaysAsIdentity(),
  price: money('price').notNull(),
  weightGrams: integer('weight_grams'),
  reservedStock: counter('reserved_stock'),
  stock: counter('stock'),
  showStock: counter('show_stock'),
  order: integer('order').default(0).notNull(),
  ...timestamps(),
}, (t) => ({
  priceCheck: moneyCheck('chk_sku_price', t.price),
  weightCheck: minimumCheck('chk_sku_weight', t.weightGrams, 1),
  displayCheck: check('chk_sku_display', sql`${t.showStock} <= ${t.stock}`),
  skuIdx: uniqueIndex('uq_sku_code').on(t.sku),
  valueIdx: uniqueIndex('uq_sku_value').on(t.variantId,t.value),
  reservationCheck: check('chk_sku_reserved',sql`${t.reservedStock} >= 0 AND ${t.reservedStock} <= ${t.stock} - ${t.showStock}`),
  stockCheck: minimumCheck('chk_product_variant_options_stock', t.stock),
  showStockCheck: minimumCheck('chk_product_variant_options_show_stock', t.showStock),
}));