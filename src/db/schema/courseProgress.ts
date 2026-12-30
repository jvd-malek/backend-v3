import {
  pgTable,
  uuid,
  boolean,
  timestamp,
  unique
} from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { sessions } from './session.js';

export const courseProgress = pgTable('course_progress', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
        .notNull()
        .references(() => users.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id')
        .notNull()
        .references(() => sessions.id, { onDelete: 'cascade' }),
    isCompleted: boolean('is_completed').default(false),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
    userIdIdx: t.userId,
    sessionIdx: t.sessionId,
    unique: unique('uq_progress_user_session').on(t.userId, t.sessionId),
}));