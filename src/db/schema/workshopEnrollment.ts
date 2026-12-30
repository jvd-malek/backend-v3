import {
  pgTable,
  uuid,
  integer,
  timestamp,
  unique
} from 'drizzle-orm/pg-core';
import { workshops, workshopEnrollmentStatusEnum } from './workshop.js';
import { users } from './user.js';
import { orders } from './order.js';

export const workshopEnrollments = pgTable('workshop_enrollments', {
  id: uuid('id').defaultRandom().primaryKey(),
  workshopId: uuid('workshop_id')
    .notNull()
    .references(() => workshops.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  orderId: uuid('order_id')
    .references(() => orders.id, { onDelete: 'set null' }),
  paidPrice: integer('paid_price'),                       
  status: workshopEnrollmentStatusEnum('status').notNull().default('pending'),
  enrolledAt: timestamp('enrolled_at').defaultNow().notNull(),
}, (t) => ({
  // هر کاربر فقط یک بار می‌تونه در هر کلاس ثبت‌نام کنه
  uq: unique('uq_workshop_enrollment_user').on(t.workshopId, t.userId),
}));