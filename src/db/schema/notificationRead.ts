import { pgTable, uuid, timestamp } from 'drizzle-orm/pg-core';
import { notifications } from './notification.js';
import { users } from './user.js';

export const notificationReads = pgTable('notification_reads', {
  id: uuid('id').defaultRandom().primaryKey(),
  notificationId: uuid('notification_id')
    .notNull()
    .references(() => notifications.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  readAt: timestamp('read_at').defaultNow().notNull(),
});
