import { primaryId } from '../shared/columns.js';
import { createdAt } from '../shared/timestamps.js';
import { pgTable, uuid, integer, pgEnum } from 'drizzle-orm/pg-core';
import { users } from './user.js';

export const ratingTargetTypeEnum = pgEnum('rating_target_type', [
  'course',
  'product',
  'article',
  'workshop'
]);

export const ratings = pgTable('ratings', {
  id: primaryId(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  targetType: ratingTargetTypeEnum('target_type').notNull(),
  targetId: uuid('target_id').notNull(),
  score: integer('score').notNull(),
  createdAt: createdAt(),
});
