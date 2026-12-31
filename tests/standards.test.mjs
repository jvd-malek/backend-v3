import test from 'node:test';
import assert from 'node:assert/strict';
import { is } from 'drizzle-orm';
import { PgTable, getTableConfig } from 'drizzle-orm/pg-core';
import * as schema from '../dist/db/schema/index.js';
import { businessDate } from '../dist/shared/business-time.js';
import { discountInToman, toRial } from '../dist/shared/money.js';

test('Tehran day boundary is independent of the server timezone', () => {
  assert.equal(businessDate(new Date('2026-12-31T20:29:59Z')), '2026-12-31');
  assert.equal(businessDate(new Date('2026-12-31T20:30:00Z')), '2027-01-01');
});

test('discount rounds once and rial conversion rejects unsafe totals', () => {
  assert.equal(discountInToman(101, 50), 51);
  assert.equal(discountInToman(Number.MAX_SAFE_INTEGER, 100), Number.MAX_SAFE_INTEGER);
  assert.equal(toRial(3_000_000_000), 30_000_000_000);
  for (const n of [-1, 0.1, Infinity, Number.MAX_SAFE_INTEGER]) assert.throws(() => toRial(n));
  assert.throws(() => discountInToman(1, 101));
});

test('UUID keys, temporal columns and money are consistent across tables', () => {
  const tables = Object.values(schema).filter(value => is(value, PgTable)).map(getTableConfig);
  assert.ok(tables.length >= 40);
  for (const { name, columns } of tables) {
    const id = columns.find(c => c.name === 'id');
    assert.ok(id.primary && id.hasDefault && id.getSQLType() === 'uuid', name);
    for (const col of columns) {
      const type = col.getSQLType();
      if (type.startsWith('timestamp')) assert.match(type, /with time zone/);
      if (col.name === 'updated_at') assert.equal(typeof col.onUpdateFn, 'function');
      if (/price|discount_amount|coupon_discount|discount_value|total_purchase|shipping_cost/.test(col.name)) {
        assert.equal(type, 'bigint', name + '.' + col.name);
      }
    }
  }
  assert.equal(schema.dailyFreeViews.date.getSQLType(), 'date');
});
