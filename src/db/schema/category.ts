import { primaryId } from '../shared/columns.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, uuid, varchar, integer, boolean, unique } from 'drizzle-orm/pg-core';

export const categories = pgTable('categories', {
  id: primaryId(),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
  parentId: uuid('parent_id').references((): any => categories.id, {
    onDelete: 'set null',
  }),
  order: integer('order').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  ...timestamps(),
}, (t) => ({
  uq: unique('uq_categories_slug').on(t.slug),
}));
