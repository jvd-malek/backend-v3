import {
    pgTable,
    uuid,
    integer,
    timestamp,
    unique,
} from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { courses } from './course.js';

export const dailyFreeViews = pgTable('daily_free_views', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
        .notNull()
        .references(() => users.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id')
        .notNull()
        .references(() => courses.id, { onDelete: 'cascade' }),
    date: timestamp('date').defaultNow().notNull(),
    watchedCount: integer('watched_count').default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
    uq: unique('uq_daily_free_view_user_course_date').on(t.userId, t.courseId, t.date),
    userIdIdx: t.userId,
    courseIdIdx: t.courseId,
    dateIdx: t.date,
}));