import { primaryId, money } from '../shared/columns.js';
import { moneyCheck } from '../shared/constraints.js';
import { sql } from "drizzle-orm";
import { instant, softDelete, timestamps } from '../shared/timestamps.js';
import { check, pgTable, varchar, boolean, text, pgEnum } from 'drizzle-orm/pg-core';

export const roleEnum = pgEnum('user_role', ['user', 'admin']);

export const accountStatus = pgEnum('account_status', ['active', 'suspended']);

export const users = pgTable('users', {
  id: primaryId(),
  firstName: varchar('first_name', { length: 255 }),
  lastName: varchar('last_name', { length: 255 }),
  name: text('name').notNull().generatedAlwaysAs(sql`btrim(coalesce(first_name, '') || ' ' || coalesce(last_name, ''))`),
  status: accountStatus('status').notNull().default('active'),
  lastLoginAt: instant('last_login_at'),
  phoneVerifiedAt: instant('phone_verified_at'),
  ...softDelete(),
  phone: varchar('phone', { length: 11 }).unique().notNull(),
  email: varchar('email', { length: 255 }).unique(),
  password: varchar('password', { length: 255 }),
  baleChatId: varchar('bale_chat_id', { length: 255 }),
  role: roleEnum('role').notNull().default('user'),
  avatar: varchar('avatar', { length: 500 }),
  bio: text('bio'),
  pushToken: text('push_token'),
  isEmailSubscribed: boolean('is_email_subscribed').default(false).notNull(),
  totalPurchase: money('total_purchase').default(0).notNull(),
  ...timestamps(),
}, (t) => ({
  mobileCheck: check('user_mobile', sql`${t.phone} ~ '^09[0-9]{9}$'`),
  emailCheck: check('user_email', sql`${t.email} = lower(btrim(${t.email}))`),
  totalPurchaseCheck: moneyCheck('chk_users_total_purchase', t.totalPurchase),
}));
