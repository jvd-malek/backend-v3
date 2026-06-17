import { pgTable, uuid, integer, timestamp, pgEnum } from 'drizzle-orm/pg-core';
import { users } from './user';
import { courses } from './course';

export const enrollmentSourceEnum = pgEnum('enrollment_source', [
  'purchase',
  'subscription',
  'free',
]);

export const enrollments = pgTable('enrollments', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  courseId: uuid('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  paidPrice: integer('paid_price').notNull().default(0),
  source: enrollmentSourceEnum('source').notNull().default('purchase'),
  enrolledAt: timestamp('enrolled_at').defaultNow().notNull(),
});
