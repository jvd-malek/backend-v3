import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  pgEnum,
  unique
} from 'drizzle-orm/pg-core';
import { projects } from './project.js';

export const faqTargetTypeEnum = pgEnum('faq_target_type', [
  'course',
  'article',
  'product',
  'general',
]);

export const faqs = pgTable('faqs', {
  id: uuid('id').defaultRandom().primaryKey(),
  projectId: uuid('project_id').notNull().references(() => projects.id),
  question: text('question').notNull(),
  answer: text('answer').notNull(),
  targetType: faqTargetTypeEnum('target_type').notNull(),
  targetId: uuid('target_id'),
  order: integer('order').notNull().default(0),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
