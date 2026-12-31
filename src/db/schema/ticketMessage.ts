import { primaryId } from '../shared/columns.js';
import { createdAt } from '../shared/timestamps.js';
import { pgTable, uuid, text, varchar } from 'drizzle-orm/pg-core';
import { tickets } from './ticket.js';
import { users } from './user.js';

export const ticketMessages = pgTable('ticket_messages', {
  id: primaryId(),
  ticketId: uuid('ticket_id')
    .notNull()
    .references(() => tickets.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  content: text('content').notNull(),
  attachmentUrl: varchar('attachment_url', { length: 500 }),
  createdAt: createdAt(),
});
