import { sql } from 'drizzle-orm';
import { boolean, check, index, pgTable, text, unique, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { primaryId } from '../shared/columns.js';
import { timestamps } from '../shared/timestamps.js';
import { users } from './user.js';

export const provinces = pgTable('provinces', {
  id: primaryId(),
  name: varchar('name', { length: 100 }).notNull().unique(),
});

export const cities = pgTable('cities', {
  id: primaryId(),
  provinceId: uuid('province_id').notNull().references(() => provinces.id),
  name: varchar('name', { length: 100 }).notNull(),
}, t => [unique().on(t.provinceId, t.name)]);

export const userAddresses = pgTable('user_addresses', {
  id: primaryId(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  cityId: uuid('city_id').notNull().references(() => cities.id),
  title: varchar('title', { length: 80 }).notNull(),
  recipientName: varchar('recipient_name', { length: 255 }).notNull(),
  recipientPhone: varchar('recipient_phone', { length: 11 }).notNull(),
  address: text('address').notNull(),
  postalCode: varchar('postal_code', { length: 10 }).notNull(),
  isDefault: boolean('is_default').notNull().default(false),
  ...timestamps(),
}, t => [
  index('addresses_owner').on(t.userId),
  uniqueIndex('one_default_address').on(t.userId).where(sql`${t.isDefault}`),
  check('recipient_mobile', sql`${t.recipientPhone} ~ '^09[0-9]{9}$'`),
  check('address_postal_code', sql`${t.postalCode} ~ '^[0-9]{10}$'`),
]);
