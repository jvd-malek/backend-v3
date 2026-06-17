import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { courses } from './course';

export const contentTypeEnum = pgEnum('content_type', ['video', 'text']);

export const sessions = pgTable('sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  courseId: uuid('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  contentType: contentTypeEnum('content_type').notNull(),
  videoUrl: varchar('video_url', { length: 500 }),
  imageUrl: varchar('image_url', { length: 500 }),
  textContent: text('text_content'),
  duration: integer('duration'),
  order: integer('order').notNull(),
  isFree: boolean('is_free').default(false),
  isPublished: boolean('is_published').default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
