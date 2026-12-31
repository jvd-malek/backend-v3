import { sql } from 'drizzle-orm';
import { db } from '../db/index.js';

// UNION deduplicates IDs even if a category points back to an ancestor.
export async function categoryTree(id: string) {
  const rows = await db.execute<{ id: string }>(sql`
    WITH RECURSIVE tree(id) AS (
      SELECT ${id}::uuid UNION
      SELECT c.id FROM categories c JOIN tree ON c.parent_id = tree.id
    ) SELECT id FROM tree`);
  return rows.map(row => row.id);
}
