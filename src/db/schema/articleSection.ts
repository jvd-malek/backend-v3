import { primaryId } from '../shared/columns.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, uuid, varchar, text, integer } from 'drizzle-orm/pg-core';
import { articles } from './article.js';

export const articleSections = pgTable('article_sections', {
  id: primaryId(),
  articleId: uuid('article_id')
    .notNull()
    .references(() => articles.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 255 }).notNull(),
  content: text('content').notNull(),
  imageUrl: varchar('image_url', { length: 500 }),
  order: integer('order').notNull(),
  ...timestamps(),
});
