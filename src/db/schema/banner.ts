import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { projects } from './project.js';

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
  id: uuid('id').defaultRandom().primaryKey(),
  projectId: uuid('project_id').notNull().references(() => projects.id),

  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  badge: text('badge'),
  type: bannerTypeEnum('type').notNull().default('featured'),
  position: bannerPositionEnum('position').notNull().default('home_top'),

  imageUrl: varchar('image_url', { length: 500 }),
  linkUrl: varchar('link_url', { length: 500 }),

  order: integer('order').default(0),
  isActive: boolean('is_active').default(true),
  startsAt: timestamp('starts_at'),
  expiresAt: timestamp('expires_at'),

  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  projectIdx: t.projectId,
  typeIdx: t.type,
  positionIdx: t.position,
  activeIdx: t.isActive,
}));