import { primaryId } from '../shared/columns.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, uuid, text, boolean, pgEnum } from 'drizzle-orm/pg-core';
import { users } from './user.js';

export const commentTargetTypeEnum = pgEnum('comment_target_type', [
  'course',
  'article',
  'product',
  'workshop'
]);

export const comments = pgTable('comments', {
  id: primaryId(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  targetType: commentTargetTypeEnum('target_type').notNull(),
  targetId: uuid('target_id').notNull(),
  content: text('content').notNull(),
  isApproved: boolean('is_approved').default(false).notNull(),
  parentId: uuid('parent_id').references((): any => comments.id, { onDelete: 'cascade' }),
  ...timestamps(),
});
