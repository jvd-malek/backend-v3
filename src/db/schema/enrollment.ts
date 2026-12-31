import { primaryId, money } from '../shared/columns.js';
import { moneyCheck } from '../shared/constraints.js';
import { instant } from '../shared/timestamps.js';
import { pgTable, uuid, pgEnum, unique } from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { courses } from './course.js';
import { orders } from './order.js';

export const enrollmentSourceEnum = pgEnum('enrollment_source', [
  'purchase',
  'subscription',
  'free',
]);

export const enrollmentStatusEnum = pgEnum('enrollment_status', [
  'pending',
  'confirmed',
  'cancelled',
]);

export const enrollments = pgTable('enrollments', {
  id: primaryId(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  courseId: uuid('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  orderId: uuid('order_id')
    .references(() => orders.id, { onDelete: 'set null' }), // ← اضافه شد
  paidPrice: money('paid_price').notNull().default(0),
  source: enrollmentSourceEnum('source').notNull().default('purchase'),
  status: enrollmentStatusEnum('status').notNull().default('confirmed'), // ← اضافه شد
  enrolledAt: instant('enrolled_at').defaultNow().notNull(),
}, (t) => ({
  paidPriceCheck: moneyCheck('chk_enrollments_paid_price', t.paidPrice),
  uq: unique('uq_enrollment_user_course').on(t.userId, t.courseId),
}));