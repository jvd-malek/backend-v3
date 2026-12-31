import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const moneyCheck = (name: string, column: AnyPgColumn, signed = false) =>
  check(name, sql`${column} BETWEEN ${sql.raw(signed ? '-9007199254740991' : '0')} AND 9007199254740991`);

export const percentCheck = (name: string, column: AnyPgColumn) =>
  check(name, sql`${column} BETWEEN 0 AND 100`);

export const minimumCheck = (name: string, column: AnyPgColumn, min: 0 | 1 = 0) =>
  check(name, sql`${column} >= ${sql.raw(String(min))}`);
