import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  pgEnum,
  unique,
  doublePrecision
} from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { projects } from './project.js';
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
  id: uuid('id').defaultRandom().primaryKey(),
  projectId: uuid('project_id').notNull().references(() => projects.id),
  instructorId: uuid('instructor_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  thumbnail: varchar('thumbnail', { length: 500 }),
  slug: varchar('slug', { length: 255 }).notNull(),
  price: integer('price').notNull().default(0),
  maxCapacity: integer('max_capacity'),                    // null = نامحدود
  currentEnrollment: integer('current_enrollment').default(0),
  discountPercent: integer('discount_percent'),
  discountExpiresAt: timestamp('discount_expires_at'),
  startDate: timestamp('start_date').notNull(),
  endDate: timestamp('end_date').notNull(),
  location: varchar('location', { length: 500 }),
  requirements: text('requirements'),
  status: workshopStatusEnum('status').notNull().default('draft'),
  isPublished: boolean('is_published').default(false),
  rating: doublePrecision('rating').default(0),
  ratingCount: integer('rating_count').default(0),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'restrict' }),
  styleId: uuid('style_id').references(() => styles.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  uq: unique('uq_workshops_project_slug').on(t.projectId, t.slug),
}));