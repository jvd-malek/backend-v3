import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema/index.js';

const queryClient = postgres(process.env.DATABASE_URL!);
export const db = drizzle(queryClient, { schema });

export async function closeDatabase() {
  await queryClient.end({ timeout: 5 });
}

// Do not serve unscoped queries against the old shared database.
export async function assertDatabaseReady() {
  if (!process.env.DATABASE_URL) throw new Error('Missing DATABASE_URL');
  const [state] = await queryClient<{ ready: boolean }[]>`
    SELECT to_regclass('projects') IS NULL
      AND to_regclass('instructor_projects') IS NULL
      AND to_regclass('user_addresses') IS NOT NULL
      AND to_regclass('orders') IS NOT NULL
      AND to_regclass('search_logs') IS NOT NULL
      AND to_regclass('uq_sku_code') IS NOT NULL
      AND to_regclass('uq_active_checkout') IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND column_name = 'project_id'
      ) AS ready
  `;
  if (!state?.ready) throw new Error('Expected an isolated NeyNegar database after migration 0011');
}
