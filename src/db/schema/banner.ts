import { primaryId } from '../shared/columns.js';
import { timestamps, instant } from '../shared/timestamps.js';
import { pgTable, varchar, text, integer, boolean, pgEnum } from 'drizzle-orm/pg-core';

export const bannerTypeEnum = pgEnum('banner_type', [
  'category_discount',
  'product_discount',
  'featured',
  'seasonal',
]);

export const bannerPositionEnum = pgEnum('banner_position', [
  'home_hero',
  'home_top',
  'home_bottom',
  'category_page',
  'product_page',
  'sidebar',
]);

export const banners = pgTable('banners', {
  id: primaryId(),

  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  badge: text('badge'),
  type: bannerTypeEnum('type').notNull().default('featured'),
  position: bannerPositionEnum('position').notNull().default('home_top'),

  imageUrl: varchar('image_url', { length: 500 }),
  linkUrl: varchar('link_url', { length: 500 }),

  order: integer('order').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  startsAt: instant('starts_at'),
  expiresAt: instant('expires_at'),

  ...timestamps(),
}, (t) => ({
  typeIdx: t.type,
  positionIdx: t.position,
  activeIdx: t.isActive,
}));