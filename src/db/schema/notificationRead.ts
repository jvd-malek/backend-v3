import { primaryId } from '../shared/columns.js';
import { instant } from '../shared/timestamps.js';
import { pgTable, uuid } from 'drizzle-orm/pg-core';
import { notifications } from './notification.js';
import { users } from './user.js';

export const notificationReads = pgTable('notification_reads', {
  id: primaryId(),
  notificationId: uuid('notification_id')
    .notNull()
    .references(() => notifications.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  readAt: instant('read_at').defaultNow().notNull(),
});
