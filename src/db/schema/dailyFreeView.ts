import { primaryId, counter } from '../shared/columns.js';
import { minimumCheck } from '../shared/constraints.js';
import { timestamps, viewDate } from '../shared/timestamps.js';
import { pgTable, uuid, unique } from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { courses } from './course.js';

export const dailyFreeViews = pgTable('daily_free_views', {
    id: primaryId(),
    userId: uuid('user_id')
        .notNull()
        .references(() => users.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id')
        .notNull()
        .references(() => courses.id, { onDelete: 'cascade' }),
    date: viewDate(),
    watchedCount: counter('watched_count'),
    ...timestamps(),
}, (t) => ({
  watchedCountCheck: minimumCheck('chk_daily_free_views_watched_count', t.watchedCount),
    uq: unique('uq_daily_free_view_user_course_date').on(t.userId, t.courseId, t.date),
    userIdIdx: t.userId,
    courseIdIdx: t.courseId,
    dateIdx: t.date,
}));