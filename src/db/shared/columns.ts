import { bigint, integer, uuid } from 'drizzle-orm/pg-core';

export const primaryId = () => uuid('id').defaultRandom().primaryKey();
export const money = <T extends string>(name: T) => bigint(name, { mode: 'number' });
export const counter = <T extends string>(name: T) => integer(name).default(0).notNull();
