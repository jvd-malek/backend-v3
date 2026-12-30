import test from 'node:test';
import assert from 'node:assert/strict';
import { is } from 'drizzle-orm';
import { PgTable, getTableConfig } from 'drizzle-orm/pg-core';
import * as schema from '../dist/db/schema/index.js';

test('single-site tables retain commerce and education constraints', () => {
  const tables = Object.values(schema).filter(value => is(value, PgTable)).map(getTableConfig);
  const names = tables.map(table => table.name);
  for (const name of ['orders', 'enrollments', 'workshops', 'courses', 'sessions', 'instructor_profiles']) {
    assert.ok(names.includes(name), name);
  }
  assert.ok(!names.includes('projects') && !names.includes('instructor_projects'));
  for (const table of tables) {
    assert.ok(!table.columns.some(col => col.name === 'project_id'), table.name);
  }
  for (const name of ['categories','articles','products','styles','courses','workshops','carts']) {
    const key = name === 'carts' ? 'user_id' : 'slug';
    assert.ok(tables.find(table => table.name === name).uniqueConstraints
      .some(constraint => constraint.columns.length === 1 && constraint.columns[0].name === key), name);
  }
});
