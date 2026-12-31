import { sql } from 'drizzle-orm';
import { primaryId, money, counter } from '../shared/columns.js';
import { minimumCheck, moneyCheck } from '../shared/constraints.js';
import { timestamps, instant } from '../shared/timestamps.js';
import { check, pgTable, uuid, varchar, integer, boolean, pgEnum, jsonb } from 'drizzle-orm/pg-core';
import { users } from './user.js';

export const couponTargetTypeEnum = pgEnum('coupon_target_type', [
  'all',
  'category',
  'course',
  'product',
  'subscription',
]);

export const discountTypeEnum = pgEnum('discount_type', [
  'percent',
  'fixed',
]);

export const coupons = pgTable('coupons', {
  id: primaryId(),
  code: varchar('code', { length: 50 }).unique().notNull(),
  discountType: discountTypeEnum('discount_type').notNull().default('percent'),
  discountValue: money('discount_value').notNull(), // درصد یا تومان
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  conditions: jsonb('conditions').default({
    minPurchase: null,
    maxPurchase: null,
    minOrderCount: null,
    maxOrderCount: null,
    daysSinceLastOrder: null,
    firstOrderOnly: false,
  }),
  targetType: couponTargetTypeEnum('target_type').notNull().default('all'),
  targetId: uuid('target_id'),
  maxUses: integer('max_uses'),      
  maxUsesPerUser: integer('max_uses_per_user').default(1), 
  usedCount: counter('used_count'),
  expiresAt: instant('expires_at'),
  isActive: boolean('is_active').default(true).notNull(),
  description: varchar('description', { length: 500 }),
  ...timestamps(),
}, (t) => ({
  discountValueCheck: moneyCheck('chk_coupons_discount_value', t.discountValue),
  percentLimit: check('chk_coupons_percent', sql`${t.discountType} <> 'percent' OR ${t.discountValue} <= 100`),
  usedCountCheck: minimumCheck('chk_coupons_used_count', t.usedCount),
  codeIdx: t.code,
  userIdIdx: t.userId,
  activeIdx: t.isActive,
  expiresIdx: t.expiresAt,
}));