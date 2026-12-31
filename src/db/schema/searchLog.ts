import { pgTable, text, uuid, integer, index } from 'drizzle-orm/pg-core';
import { primaryId } from '../shared/columns.js';
import { createdAt, instant } from '../shared/timestamps.js';
import { orders } from './order.js';

export const searchLogs = pgTable('search_logs', {
  id: primaryId(),
  query: text('query').notNull(),
  scope: text('scope').notNull(),
  resultCount: integer('result_count').notNull(),
  productIds: uuid('product_ids').array().notNull(),
  selectedProductId: uuid('selected_product_id'),
  clickedAt: instant('clicked_at'),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
}, t => [index('search_logs_time').on(t.createdAt)]);
