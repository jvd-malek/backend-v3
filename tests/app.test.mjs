import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import cron from 'node-cron';
import { buildApp } from '../dist/app.js';

test('app exposes health and documented routes without starting a server or jobs', async t => {
  const app = await buildApp({
    host: '127.0.0.1', port: 0, production: false, uploadsPath: process.cwd() + '/uploads',
    cookieSecret: randomUUID(), jwtSecret: randomUUID(), jwtExpiresIn: '1h',
  });
  t.after(() => app.close());
  const health = await app.inject('/api/health');
  assert.equal(health.statusCode, 200);
  assert.equal(health.json().success, true);
  const docs = await app.inject('/docs/json');
  assert.equal(docs.statusCode, 200);
  const paths = Object.keys(docs.json().paths);
  for (const prefix of ['/api/courses', '/api/products', '/api/orders']) {
    assert.ok(paths.some(path => path.startsWith(prefix)), prefix);
  }
  assert.equal(app.server.listening, false);
  assert.equal(cron.getTasks().size, 0);
});
