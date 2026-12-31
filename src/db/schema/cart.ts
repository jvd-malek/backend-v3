import { primaryId } from '../shared/columns.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, uuid, unique } from 'drizzle-orm/pg-core';
import { users } from './user.js';

export const carts = pgTable('carts', {
  id: primaryId(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  ...timestamps(),
}, (t) => ({
  uq: unique('uq_carts_user').on(t.userId),
}));
