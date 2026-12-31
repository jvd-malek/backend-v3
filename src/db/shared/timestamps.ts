import { date, timestamp } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const instant = <T extends string>(name: T) =>
  timestamp(name, { withTimezone: true, mode: 'date' });

export const createdAt = () => instant('created_at').defaultNow().notNull();
export const updatedAt = () => instant('updated_at').defaultNow().notNull().$onUpdate(() => new Date());
export const timestamps = () => ({ createdAt: createdAt(), updatedAt: updatedAt() });
export const softDelete = () => ({ deletedAt: instant('deleted_at') });
export const viewDate = () => date('date', { mode: 'string' })
  .default(sql`(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Tehran')::date`).notNull();
