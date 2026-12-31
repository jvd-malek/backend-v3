import { primaryId, counter } from '../shared/columns.js';
import { minimumCheck } from '../shared/constraints.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, uuid, varchar, text, integer, boolean, unique, doublePrecision } from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { categories } from './category.js';
import { styles } from './style.js';

export const articles = pgTable('articles', {
  id: primaryId(),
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
  views: counter('views'),
  readTime: integer('read_time').notNull(),
  isPublished: boolean('is_published').default(false).notNull(),
  rating: doublePrecision('rating').default(0),
  ratingCount: counter('rating_count'),
  styleId: uuid('style_id').references(() => styles.id, { onDelete: 'set null' }),
  ...timestamps(),
}, (t) => ({
  viewsCheck: minimumCheck('chk_articles_views', t.views),
  ratingCountCheck: minimumCheck('chk_articles_rating_count', t.ratingCount),
  uq: unique('uq_articles_slug').on(t.slug),
}));
