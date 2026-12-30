import {
  pgTable,
  uuid,
  integer,
  varchar,
  text,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { products } from './product.js';
import { users } from './user.js';

export const inventoryLogTypeEnum = pgEnum('inventory_log_type', [
  'purchase',
  'sale',
  'adjustment',
  'return',
]);

export const inventoryLogs = pgTable('inventory_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  type: inventoryLogTypeEnum('type').notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: integer('unit_price'),
  note: text('note'),
  createdBy: uuid('created_by')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
