import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import postgres from 'postgres';

const mode = process.argv[2] ?? 'all';
const env = { ...process.env, NODE_ENV: 'test', DOTENV_CONFIG_PATH: '.env.testing-disabled',
  JWT_SECRET: randomUUID(), COOKIE_SECRET: randomUUID(), DATABASE_URL: 'postgres://127.0.0.1:1/disabled' };
delete env.TEST_ACCOUNTS;
delete env.TEST_DATABASE_URL;
const files = readdirSync('tests').filter(f => f.endsWith('.test.mjs'));
const unit = files.filter(f => !f.endsWith('.integration.test.mjs'));
const integration = files.filter(f => f.endsWith('.integration.test.mjs'));
function run(args) {
  const result = spawnSync(process.execPath, args, { env, stdio: 'inherit' });
  if (result.status !== 0) throw result.error ?? new Error('Command failed: ' + args[0]);
}
const paths = names => names.map(f => 'tests/' + f);
const base = process.env.TEST_DATABASE_URL;
if (['benchmark','integration'].includes(mode) && !base) throw new Error('Set TEST_DATABASE_URL as described in TESTING.md');
if (mode === 'watch') {
  const compiler = spawn(process.execPath, ['node_modules/typescript/bin/tsc','--watch','--preserveWatchOutput'], { env, stdio: 'inherit' });
  try { run(['--test','--watch',...paths(unit)]); } finally { compiler.kill(); }
} else {
  let admin;
  let database;
  try {
    const selected = mode === 'integration' ? [] : [...unit];
    if (mode !== 'unit' && base) {
      const url = new URL(base);
      if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.hostname !== '127.0.0.1'
          || url.pathname !== '/postgres' || url.search || url.hash) throw new Error('Expected local test server, see TESTING.md');
      admin = postgres(base, { max: 1, connect_timeout: 5 });
      const name = 'ney_test_' + randomUUID().replaceAll('-', '');
      await admin`CREATE DATABASE ${admin(name)}`;
      database = name;
      url.pathname = '/' + name;
      env.DATABASE_URL = url.href;
      env.TEST_ACCOUNTS = '1';
      run(['dist/db/migrate.js']);
      selected.push(...integration);
    } else if (mode !== 'unit') console.warn('PostgreSQL integration tests omitted: TEST_DATABASE_URL is unset');
    const coverage = mode === 'coverage' ? ['--experimental-test-coverage','--test-coverage-include=dist/**/*.js'] : [];
    if (mode === 'benchmark') run(['scripts/benchmark-search.mjs']);
    else run(['--test', ...coverage, ...paths(selected)]);
  } finally {
    try {
      if (database) await admin`DROP DATABASE ${admin(database)}`;
    } finally { await admin?.end(); }
  }
}
