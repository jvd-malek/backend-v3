import { primaryId } from '../shared/columns.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, uuid, text, integer, boolean, pgEnum } from 'drizzle-orm/pg-core';

export const faqTargetTypeEnum = pgEnum('faq_target_type', [
  'course',
  'article',
  'product',
  'general',
]);

export const faqs = pgTable('faqs', {
  id: primaryId(),
  question: text('question').notNull(),
  answer: text('answer').notNull(),
  targetType: faqTargetTypeEnum('target_type').notNull(),
  targetId: uuid('target_id'),
  order: integer('order').notNull().default(0),
  isActive: boolean('is_active').default(true).notNull(),
  ...timestamps(),
});
