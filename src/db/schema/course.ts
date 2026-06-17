import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  doublePrecision,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { users } from './user';
import { categories } from './category';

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
  'subscription',
  'purchase',
]);

export const courses = pgTable('courses', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description').notNull(),
  instructorId: uuid('instructor_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  level: courseLevelEnum('level').notNull(),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'restrict' }),
  duration: varchar('duration', { length: 50 }).notNull(),
  price: integer('price').notNull().default(0),
  isFree: boolean('is_free').default(false),
  accessType: accessTypeEnum('access_type').notNull().default('purchase'),
  discountPercent: integer('discount_percent'),
  discountExpiresAt: timestamp('discount_expires_at'),
  status: courseStatusEnum('status').notNull().default('draft'),
  rating: doublePrecision('rating').default(0),
  ratingCount: integer('rating_count').default(0),
  enrollmentCount: integer('enrollment_count').default(0),
  thumbnail: varchar('thumbnail', { length: 500 }).notNull(),
  isPublished: boolean('is_published').default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
