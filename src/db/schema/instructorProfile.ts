import { primaryId } from '../shared/columns.js';
import { timestamps } from '../shared/timestamps.js';
import { boolean, integer, pgTable, uuid, varchar, text } from 'drizzle-orm/pg-core';
import { users } from './user.js';

export const instructorProfiles = pgTable('instructor_profiles', {
  id: primaryId(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  isPublished: boolean('is_published').notNull().default(false),
  displayOrder: integer('display_order').notNull().default(0),
  resume: text('resume'),
  instagram: varchar('instagram', { length: 500 }),
  telegram: varchar('telegram', { length: 500 }),
  website: varchar('website', { length: 500 }),
  specialties: text('specialties').array().default([]),
  ...timestamps(),
});
