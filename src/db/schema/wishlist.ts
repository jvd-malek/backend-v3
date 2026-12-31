import { primaryId } from '../shared/columns.js';
import { createdAt } from '../shared/timestamps.js';
import { pgTable, uuid, pgEnum } from 'drizzle-orm/pg-core';
import { users } from './user.js';

export const wishlistTargetTypeEnum = pgEnum('wishlist_target_type', [
  'course',
  'article',
  'product',
  "workshop"
]);

export const wishlists = pgTable('wishlists', {
  id: primaryId(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  targetType: wishlistTargetTypeEnum('target_type').notNull(),
  targetId: uuid('target_id').notNull(),
  createdAt: createdAt(),
});
