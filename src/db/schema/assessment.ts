import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  pgEnum,
  boolean,
  jsonb,
  text
} from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { projects } from './project.js';

export const assessmentStatusEnum = pgEnum('assessment_status', [
  'pending',
  'reviewing',
  'completed',
  'cancelled',
]);

export const assessments = pgTable('assessments', {
  id: uuid('id').defaultRandom().primaryKey(),
  projectId: uuid('project_id').notNull().references(() => projects.id),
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
  isFree: boolean('is_free').default(true),
  usedFreeSlot: boolean('used_free_slot').default(false),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  reviewedAt: timestamp('reviewed_at'),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  userIdIdx: t.userId,
  statusIdx: t.status,
  projectIdx: t.projectId,
}));