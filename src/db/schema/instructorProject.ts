import { pgTable, uuid, unique } from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { projects } from './project.js';

export const instructorProjects = pgTable('instructor_projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
}, (t) => ({
  uq: unique().on(t.userId, t.projectId),
}));
