import { primaryId, money } from '../shared/columns.js';
import { moneyCheck } from '../shared/constraints.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, varchar, boolean, text, pgEnum } from 'drizzle-orm/pg-core';

export const roleEnum = pgEnum('user_role', ['student', 'instructor', 'admin']);

export const users = pgTable('users', {
  id: primaryId(),
  name: varchar('name', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 20 }).unique().notNull(),
  email: varchar('email', { length: 255 }).unique(),
  password: varchar('password', { length: 255 }),
  baleChatId: varchar('bale_chat_id', { length: 255 }),
  role: roleEnum('role').notNull().default('student'),
  avatar: varchar('avatar', { length: 500 }),
  bio: text('bio'),
  province: varchar('province', { length: 255 }),
  city: varchar('city', { length: 255 }),
  address: text('address'),
  postalCode: varchar('postal_code', { length: 20 }),
  pushToken: text('push_token'),
  isEmailSubscribed: boolean('is_email_subscribed').default(false).notNull(),
  totalPurchase: money('total_purchase').default(0).notNull(),
  ...timestamps(),
}, (t) => ({
  totalPurchaseCheck: moneyCheck('chk_users_total_purchase', t.totalPurchase),
}));
