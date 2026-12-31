import { primaryId } from '../shared/columns.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, uuid, varchar, text, integer, boolean } from 'drizzle-orm/pg-core';
import { courses } from './course.js';

export const chapters = pgTable('chapters', {
  id: primaryId(),
  courseId: uuid('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  chapterOrder: integer('chapter_order').notNull(),
  isPublished: boolean('is_published').default(false).notNull(),
  ...timestamps(),
}, (t) => ({
  courseIdx: t.courseId,
  orderIdx: t.chapterOrder,
}));