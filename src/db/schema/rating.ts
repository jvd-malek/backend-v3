import {
  pgTable,
  uuid,
  integer,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { users } from './user.js';

export const ratingTargetTypeEnum = pgEnum('rating_target_type', [
  'course',
  'product',
  'article',
  'workshop'
]);

export const ratings = pgTable('ratings', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  targetType: ratingTargetTypeEnum('target_type').notNull(),
  targetId: uuid('target_id').notNull(),
  score: integer('score').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
