import test from 'node:test';
import assert from 'node:assert/strict';
import { mobile, normalizeEmail } from '../dist/shared/identity.js';

test('canonical Iranian mobile and email', () => {
  for (const input of ['۰۹۱۲۳۴۵۶۷۸۹','٠٩١٢٣٤٥٦٧٨٩','00989123456789','+989123456789']) {
    assert.equal(mobile(input), '09123456789');
  }
  assert.throws(() => mobile('02112345678'));
  assert.equal(normalizeEmail(' Test@Example.org '), 'test@example.org');
});
