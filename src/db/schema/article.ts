import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  unique,
  doublePrecision,
} from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { categories } from './category.js';
import { projects } from './project.js';
import { styles } from './style.js';

export const articles = pgTable('articles', {
  id: uuid('id').defaultRandom().primaryKey(),
  projectId: uuid('project_id').notNull().references(() => projects.id),
  title: varchar('title', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
  description: text('description').notNull(),
  authorId: uuid('author_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'restrict' }),
  thumbnail: varchar('thumbnail', { length: 500 }),
  views: integer('views').default(0),
  readTime: integer('read_time').notNull(),
  isPublished: boolean('is_published').default(false),
  rating: doublePrecision('rating').default(0),
  ratingCount: integer('rating_count').default(0),
  styleId: uuid('style_id').references(() => styles.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  uq: unique('uq_articles_project_slug').on(t.projectId, t.slug),
}));
