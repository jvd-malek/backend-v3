import {
  pgTable,
  uuid,
  varchar,
  integer,
  boolean,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { users } from './user';

export const couponTargetTypeEnum = pgEnum('coupon_target_type', [
  'all',
  'category',
  'course',
  'product',
  'subscription',
]);

export const coupons = pgTable('coupons', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: varchar('code', { length: 50 }).unique().notNull(),
  discountPercent: integer('discount_percent').notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  targetType: couponTargetTypeEnum('target_type').notNull().default('all'),
  targetId: uuid('target_id'),
  maxUses: integer('max_uses'),
  usedCount: integer('used_count').default(0),
  expiresAt: timestamp('expires_at'),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
