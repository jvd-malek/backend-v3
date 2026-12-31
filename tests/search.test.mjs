import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, terms } from '../dist/shared/search/normalize.js';

test('Persian search folds keyboard variants, digits and repeated terms',()=>{
  assert.equal(normalize('  مُركّب‌ آبي ۱۲٣! '),'مرکب آبی 123');
  assert.deepEqual(terms('مرکب مركب آبی'),['مرکب','آبی']);
  assert.deepEqual(terms('%_'),[]);
  assert.equal(terms('1 2 3 4 5 6 7 8 9').length,8);
});
