import { primaryId, money } from '../shared/columns.js';
import { moneyCheck } from '../shared/constraints.js';
import { createdAt } from '../shared/timestamps.js';
import { pgTable, uuid, integer, text, pgEnum } from 'drizzle-orm/pg-core';
import { products } from './product.js';
import { users } from './user.js';

export const inventoryLogTypeEnum = pgEnum('inventory_log_type', [
  'purchase',
  'sale',
  'adjustment',
  'return',
]);

export const inventoryLogs = pgTable('inventory_logs', {
  id: primaryId(),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  sku: integer('sku'),
  type: inventoryLogTypeEnum('type').notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: money('unit_price'),
  note: text('note'),
  createdBy: uuid('created_by')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => ({
  unitPriceCheck: moneyCheck('chk_inventory_logs_unit_price', t.unitPrice),
}));
