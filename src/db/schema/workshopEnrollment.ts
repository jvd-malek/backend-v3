import { primaryId, money } from '../shared/columns.js';
import { moneyCheck } from '../shared/constraints.js';
import { instant } from '../shared/timestamps.js';
import { pgTable, uuid, unique } from 'drizzle-orm/pg-core';
import { workshops, workshopEnrollmentStatusEnum } from './workshop.js';
import { users } from './user.js';
import { orders } from './order.js';

export const workshopEnrollments = pgTable('workshop_enrollments', {
  id: primaryId(),
  workshopId: uuid('workshop_id')
    .notNull()
    .references(() => workshops.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  orderId: uuid('order_id')
    .references(() => orders.id, { onDelete: 'set null' }),
  paidPrice: money('paid_price'),
  status: workshopEnrollmentStatusEnum('status').notNull().default('pending'),
  enrolledAt: instant('enrolled_at').defaultNow().notNull(),
}, (t) => ({
  paidPriceCheck: moneyCheck('chk_workshop_enrollments_paid_price', t.paidPrice),
  // هر کاربر فقط یک بار می‌تونه در هر کلاس ثبت‌نام کنه
  uq: unique('uq_workshop_enrollment_user').on(t.workshopId, t.userId),
}));