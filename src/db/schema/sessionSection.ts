import { primaryId } from '../shared/columns.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, uuid, varchar, text, integer } from 'drizzle-orm/pg-core';
import { sessions } from './session.js';

export const sessionSections = pgTable('session_sections', {
  id: primaryId(),
  sessionId: uuid('session_id')
    .notNull()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 255 }).notNull(),
  content: text('content').notNull(),
  imageUrl: varchar('image_url', { length: 500 }),
  sectionOrder: integer('section_order').notNull(),
  ...timestamps(),
}, (t) => ({
  sessionIdx: t.sessionId,
  orderIdx: t.sectionOrder,
}));