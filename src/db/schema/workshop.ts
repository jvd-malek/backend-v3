import { primaryId, money, counter } from '../shared/columns.js';
import { minimumCheck, percentCheck, moneyCheck } from '../shared/constraints.js';
import { timestamps, instant } from '../shared/timestamps.js';
import { pgTable, uuid, varchar, text, integer, boolean, pgEnum, unique, doublePrecision } from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { categories } from './category.js';
import { styles } from './style.js';
export const workshopStatusEnum = pgEnum('workshop_status', [
  'draft',
  'published',
  'ongoing',
  'completed',
  'cancelled',
]);

export const workshopEnrollmentStatusEnum = pgEnum('workshop_enrollment_status', [
  'pending',
  'confirmed',
  'cancelled',
]);

export const workshops = pgTable('workshops', {
  id: primaryId(),
  instructorId: uuid('instructor_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  thumbnail: varchar('thumbnail', { length: 500 }),
  slug: varchar('slug', { length: 255 }).notNull(),
  price: money('price').notNull().default(0),
  maxCapacity: integer('max_capacity'),                    // null = نامحدود
  currentEnrollment: counter('current_enrollment'),
  discountPercent: integer('discount_percent').default(0).notNull(),
  discountExpiresAt: instant('discount_expires_at'),
  startDate: instant('start_date').notNull(),
  endDate: instant('end_date').notNull(),
  location: varchar('location', { length: 500 }),
  requirements: text('requirements'),
  status: workshopStatusEnum('status').notNull().default('draft'),
  isPublished: boolean('is_published').default(false).notNull(),
  rating: doublePrecision('rating').default(0),
  ratingCount: counter('rating_count'),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'restrict' }),
  styleId: uuid('style_id').references(() => styles.id, { onDelete: 'set null' }),
  ...timestamps(),
}, (t) => ({
  priceCheck: moneyCheck('chk_workshops_price', t.price),
  currentEnrollmentCheck: minimumCheck('chk_workshops_current_enrollment', t.currentEnrollment),
  discountPercentCheck: percentCheck('chk_workshops_discount_percent', t.discountPercent),
  ratingCountCheck: minimumCheck('chk_workshops_rating_count', t.ratingCount),
  uq: unique('uq_workshops_slug').on(t.slug),
}));