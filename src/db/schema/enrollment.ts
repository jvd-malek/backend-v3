import { pgTable, uuid, integer, timestamp, pgEnum , unique} from 'drizzle-orm/pg-core';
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
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  courseId: uuid('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  orderId: uuid('order_id')
    .references(() => orders.id, { onDelete: 'set null' }), // ← اضافه شد
  paidPrice: integer('paid_price').notNull().default(0),
  source: enrollmentSourceEnum('source').notNull().default('purchase'),
  status: enrollmentStatusEnum('status').notNull().default('confirmed'), // ← اضافه شد
  enrolledAt: timestamp('enrolled_at').defaultNow().notNull(),
}, (t) => ({
  uq: unique('uq_enrollment_user_course').on(t.userId, t.courseId),
}));