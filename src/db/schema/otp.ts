import { primaryId, counter } from '../shared/columns.js';
import { minimumCheck } from '../shared/constraints.js';
import { createdAt, instant } from '../shared/timestamps.js';
import { pgTable, varchar, boolean } from 'drizzle-orm/pg-core';

export const otps = pgTable('otps', {
  id: primaryId(),
  phone: varchar('phone', { length: 20 }).notNull(),
  code: varchar('code', { length: 6 }).notNull(),
  expiresAt: instant('expires_at').notNull(),
  isUsed: boolean('is_used').default(false).notNull(),
  attempts: counter('attempts'),
  createdAt: createdAt(),
}, (t) => ({
  attemptsCheck: minimumCheck('chk_otps_attempts', t.attempts),
}));
