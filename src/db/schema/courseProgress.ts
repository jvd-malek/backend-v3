import { primaryId } from '../shared/columns.js';
import { timestamps, instant } from '../shared/timestamps.js';
import { pgTable, uuid, boolean, unique } from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { sessions } from './session.js';

export const courseProgress = pgTable('course_progress', {
    id: primaryId(),
    userId: uuid('user_id')
        .notNull()
        .references(() => users.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id')
        .notNull()
        .references(() => sessions.id, { onDelete: 'cascade' }),
    isCompleted: boolean('is_completed').default(false).notNull(),
    completedAt: instant('completed_at'),
    ...timestamps(),
}, (t) => ({
    userIdIdx: t.userId,
    sessionIdx: t.sessionId,
    unique: unique('uq_progress_user_session').on(t.userId, t.sessionId),
}));