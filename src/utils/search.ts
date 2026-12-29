import { SQL, or, ilike, sql } from 'drizzle-orm';

type SearchableColumns = {
  title: any;
  description: any;
};

/**
 * شرط WHERE برای جستجو (هر کلمه در title یا description)
 */
export function buildSearchCondition(
  searchQuery: string,
  columns: SearchableColumns
): SQL | undefined {
  if (!searchQuery || searchQuery.trim().length === 0) return undefined;

  const words = searchQuery.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return undefined;

  // ── هر کلمه در title یا description ──
  const allConditions = words.flatMap((word) => {
    const pattern = `%${word}%`;
    return [
      ilike(columns.title, pattern),
      ilike(columns.description, pattern),
    ];
  });

  return or(...allConditions);
}

/**
 * امتیاز (تعداد کلماتی که در title پیدا شدن)
 */
export function buildSearchRank(
  searchQuery: string,
  columns: SearchableColumns
): SQL {
  if (!searchQuery || searchQuery.trim().length === 0) {
    return sql<number>`0`;
  }

  const words = searchQuery.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return sql<number>`0`;
  }

  // ── برای هر کلمه، چک کن توی title هست یا نه ──
  const conditions = words.map((word) => {
    const pattern = `%${word}%`;
    return sql<number>`CASE WHEN ${columns.title} ILIKE ${pattern} THEN 1 ELSE 0 END`;
  });

  // ── جمع همه ──
  let rank = conditions[0];
  for (let i = 1; i < conditions.length; i++) {
    rank = sql<number>`${rank} + ${conditions[i]}`;
  }

  return rank;
}

/**
 * ترکیب شرط + امتیاز
 */
export function buildSearchWithRank(
  searchQuery: string,
  columns: SearchableColumns
): { where: SQL | undefined; rank: SQL } {
  return {
    where: buildSearchCondition(searchQuery, columns),
    rank: buildSearchRank(searchQuery, columns),
  };
}