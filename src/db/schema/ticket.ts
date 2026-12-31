import { primaryId } from '../shared/columns.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, uuid, varchar, pgEnum } from 'drizzle-orm/pg-core';
import { users } from './user.js';

export const ticketStatusEnum = pgEnum('ticket_status', [
  'open',
  'in_progress',
  'closed',
]);

export const ticketPriorityEnum = pgEnum('ticket_priority', [
  'low',
  'medium',
  'high',
]);

export const tickets = pgTable('tickets', {
  id: primaryId(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  subject: varchar('subject', { length: 255 }).notNull(),
  status: ticketStatusEnum('status').notNull().default('open'),
  priority: ticketPriorityEnum('priority').notNull().default('medium'),
  ...timestamps(),
});
