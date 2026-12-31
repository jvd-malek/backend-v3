import { primaryId } from '../shared/columns.js';
import { timestamps, instant } from '../shared/timestamps.js';
import { pgTable, uuid, varchar, pgEnum, boolean, jsonb, text } from 'drizzle-orm/pg-core';
import { users } from './user.js';

export const assessmentStatusEnum = pgEnum('assessment_status', [
  'pending',
  'reviewing',
  'completed',
  'cancelled',
]);

export const assessments = pgTable('assessments', {
  id: primaryId(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  fullName: varchar('full_name', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 20 }).notNull(),
  description: text('description'),
  handwritingImage: varchar('handwriting_image', { length: 500 }).notNull(),
  status: assessmentStatusEnum('status').notNull().default('pending'),
  result: jsonb('result').default({
    text: null,
    file: null,
    score: null,
  }),
  isFree: boolean('is_free').default(true).notNull(),
  usedFreeSlot: boolean('used_free_slot').default(false).notNull(),
  submittedAt: instant('submitted_at').defaultNow().notNull(),
  reviewedAt: instant('reviewed_at'),
  expiresAt: instant('expires_at'),
  ...timestamps(),
}, (t) => ({
  userIdIdx: t.userId,
  statusIdx: t.status,
}));