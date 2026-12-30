import {
  pgTable,
  uuid,
  varchar,
  integer,
  boolean,
  timestamp,
  pgEnum,
  jsonb,
} from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { projects } from './project.js';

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
  id: uuid('id').defaultRandom().primaryKey(),
  projectId: uuid('project_id').notNull().references(() => projects.id),
  code: varchar('code', { length: 50 }).unique().notNull(),
  discountType: discountTypeEnum('discount_type').notNull().default('percent'),
  discountValue: integer('discount_value').notNull(), // درصد یا تومان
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
  usedCount: integer('used_count').default(0),
  expiresAt: timestamp('expires_at'),
  isActive: boolean('is_active').default(true),
  description: varchar('description', { length: 500 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  projectIdx: t.projectId,
  codeIdx: t.code,
  userIdIdx: t.userId,
  activeIdx: t.isActive,
  expiresIdx: t.expiresAt,
}));