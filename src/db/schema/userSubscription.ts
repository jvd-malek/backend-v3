import { primaryId, money } from '../shared/columns.js';
import { moneyCheck } from '../shared/constraints.js';
import { createdAt, instant } from '../shared/timestamps.js';
import { pgTable, uuid, boolean } from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { subscriptions } from './subscription.js';

export const userSubscriptions = pgTable('user_subscriptions', {
  id: primaryId(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  planId: uuid('plan_id')
    .notNull()
    .references(() => subscriptions.id, { onDelete: 'restrict' }),
  paidPrice: money('paid_price').notNull(),
  startDate: instant('start_date').notNull(),
  endDate: instant('end_date').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: createdAt(),
}, (t) => ({
  paidPriceCheck: moneyCheck('chk_user_subscriptions_paid_price', t.paidPrice),
}));
