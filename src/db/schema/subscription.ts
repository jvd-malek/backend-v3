import { primaryId, money } from '../shared/columns.js';
import { percentCheck, moneyCheck } from '../shared/constraints.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, varchar, text, integer, boolean } from 'drizzle-orm/pg-core';

export const subscriptions = pgTable('subscriptions', {
  id: primaryId(),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  price: money('price').notNull(),
  durationDays: integer('duration_days').notNull(),
  discountPercent: integer('discount_percent').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  ...timestamps(),
}, (t) => ({
  priceCheck: moneyCheck('chk_subscriptions_price', t.price),
  discountPercentCheck: percentCheck('chk_subscriptions_discount_percent', t.discountPercent),
}));
