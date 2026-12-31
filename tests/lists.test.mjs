import { randomUUID } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../dist/app.js';
import { reservationExpiresAt } from '../dist/shared/reservation.js';

test('reservation expiry is exactly ten minutes across midnight', () => {
  const start = new Date('2026-12-31T23:55:00Z');
  assert.equal(reservationExpiresAt(start).toISOString(), '2027-01-01T00:05:00.000Z');
  assert.equal(start.getUTCMinutes(), 55);
});

test('reject invalid pagination and filters before querying PostgreSQL', async t => {
  const app = await buildApp({ host:'127.0.0.1', port:0, production:true, uploadsPath:process.cwd()+'/uploads',
    cookieSecret:randomUUID(), jwtSecret:randomUUID(), jwtExpiresIn:'1h' });
  t.after(() => app.close());
  for (const suffix of ['products/?page=2abc','products/?limit=101','articles/?sort=bad',
    'articles/?minReadTime=10&maxReadTime=5','products/?minPrice=200&maxPrice=100',
    'products/?condition=bad','products/?minRating=6','courses/?category=bad',
    'workshops/?fromDate=2026-02-31','users/?status=unknown','search/?type=bad',
    'tickets/?page=-1','banners/?limit=0','instructors/?limit=5&limit=2']) {
    const res = await app.inject('/api/'+suffix);
    assert.equal(res.statusCode,400,suffix);
  }
});
