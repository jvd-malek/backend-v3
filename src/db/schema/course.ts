import { primaryId, money, counter } from '../shared/columns.js';
import { minimumCheck, percentCheck, moneyCheck } from '../shared/constraints.js';
import { timestamps, instant } from '../shared/timestamps.js';
import { pgTable, uuid, varchar, text, integer, boolean, doublePrecision, pgEnum, unique } from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { categories } from './category.js';
import { styles } from './style.js';

export const courseLevelEnum = pgEnum('course_level', [
  'beginner',
  'intermediate',
  'advanced',
]);

export const courseStatusEnum = pgEnum('course_status', [
  'draft',
  'coming_soon',
  'ongoing',
  'completed',
]);

export const accessTypeEnum = pgEnum('access_type', [
  'free',
  'limited_free',
  'purchase',
]);

export const courses = pgTable('courses', {
  id: primaryId(),
  title: varchar('title', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
  description: text('description').notNull(),
  instructorId: uuid('instructor_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  level: courseLevelEnum('level').notNull(),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'restrict' }),
  duration: varchar('duration', { length: 50 }).notNull(),
  price: money('price').notNull().default(0),
  isFree: boolean('is_free').default(false).notNull(),
  accessType: accessTypeEnum('access_type').notNull().default('purchase'),
  discountPercent: integer('discount_percent').default(0).notNull(),
  discountExpiresAt: instant('discount_expires_at'),
  status: courseStatusEnum('status').notNull().default('draft'),
  rating: doublePrecision('rating').default(0),
  ratingCount: counter('rating_count'),
  enrollmentCount: counter('enrollment_count'),
  thumbnail: varchar('thumbnail', { length: 500 }).notNull(),
  isPublished: boolean('is_published').default(false).notNull(),
  styleId: uuid('style_id').references(() => styles.id, { onDelete: 'set null' }),
  dailyFreeLimit: integer('daily_free_limit').default(2).notNull(),
  ...timestamps(),
}, (t) => ({
  priceCheck: moneyCheck('chk_courses_price', t.price),
  discountPercentCheck: percentCheck('chk_courses_discount_percent', t.discountPercent),
  ratingCountCheck: minimumCheck('chk_courses_rating_count', t.ratingCount),
  enrollmentCountCheck: minimumCheck('chk_courses_enrollment_count', t.enrollmentCount),
  uq: unique('uq_courses_slug').on(t.slug),
  courseAccessTypeIdx: t.accessType,
}));