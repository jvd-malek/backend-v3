import { primaryId } from '../shared/columns.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, varchar, text, integer, boolean, unique } from 'drizzle-orm/pg-core';

export const styles = pgTable('styles', {
  id: primaryId(),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
  description: text('description'),
  thumbnail: varchar('thumbnail', { length: 500 }),
  order: integer('order').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  ...timestamps(),
}, (t) => ({
  uq: unique('uq_styles_slug').on(t.slug),
}));