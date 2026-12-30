import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { projects } from './project.js';

export const notificationTypeEnum = pgEnum('notification_type', [
  'order',
  'course',
  'system',
  'ticket',
  'subscription',
  'coupon',
  'enrollment',
  'workshop',
  'comment',
]);

export const notifications = pgTable('notifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  projectId: uuid('project_id').references(() => projects.id),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 255 }).notNull(),
  body: text('body').notNull(),
  type: notificationTypeEnum('type').notNull(),
  targetType: varchar('target_type', { length: 50 }),
  targetId: uuid('target_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
