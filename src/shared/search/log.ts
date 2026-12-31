import { and, eq, isNull, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { searchLogs } from '../../db/schema/index.js';
import { normalize } from './normalize.js';

export async function searchMeta(input: string | undefined, scope: string, page: number,
  resultCount: number, productIds: string[] = []) {
  if (!input || page !== 1 || input.includes('@')) return {};
  const query = normalize(input);
  if (!query || /(?:\d\s*){8}/.test(query)) return {};
  try {
    const [row] = await db.insert(searchLogs).values({ query, scope, resultCount, productIds })
      .returning({ searchId: searchLogs.id });
    return row;
  } catch {
    // Analytics failure must not block search or print the search text.
    console.warn('Search log insert failed');
    return {};
  }
}

export async function recordClick(id: string, productId: string) {
  const [record] = await db.update(searchLogs).set({ selectedProductId: productId, clickedAt: new Date() })
    .where(and(eq(searchLogs.id, id), isNull(searchLogs.clickedAt),
      sql`${productId}::uuid = ANY(${searchLogs.productIds})`))
    .returning({ id: searchLogs.id });
  return !!record;
}
