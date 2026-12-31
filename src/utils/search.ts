import { getTableName, or, sql, type SQL } from 'drizzle-orm';
import { products } from '../db/schema/index.js';
import { synonyms, weights } from '../shared/search/config.js';
import { terms } from '../shared/search/normalize.js';
import type { Catalog } from '../shared/search/ranking.js';

const points = (when: SQL, score: number) =>
  sql`CASE WHEN ${when} THEN ${sql.raw(String(score))} ELSE 0 END`;

export function buildSearchWithRank(input: string, table: Catalog) {
  const words = terms(input);
  if (!words.length) return { where: sql`false`, rank: sql<number>`0::integer` };
  const entity = sql.identifier(getTableName(table));
  const title = sql`${entity}.search_title`;
  const body = sql`${entity}.search_body`;
  const phrase = words.join(' ');
  const scores = [
    points(sql`${title} = ${phrase}`, weights.exact),
    points(sql`${title} LIKE ${phrase + '%'}`, weights.prefix),
    points(sql`${title} LIKE ${'%' + phrase + '%'}`, weights.phrase),
  ];
  const candidates: SQL[] = [];
  const related: SQL[] = [];
  for (const word of words) {
    const alternatives = [word, ...(Object.hasOwn(synonyms, word) ? synonyms[word] : [])];
    const matches = (column: SQL) => or(...alternatives.map(term =>
      sql`${column} LIKE ${'%' + term + '%'}`))!;
    const name = matches(title);
    const description = matches(body);
    const category = sql`${table.categoryId} IN (SELECT id FROM categories WHERE ${matches(sql`ney_normalize(name)`)})`;
    const feature = table === products
      ? sql`${table.id} IN (SELECT product_id FROM product_features WHERE ${matches(sql`ney_normalize(value)`)})`
      : sql`false`;
    const direct = or(name, description, category, feature)!;
    candidates.push(name, description);
    related.push(sql`SELECT id FROM ${entity} WHERE ${category}`);
    if (table === products) related.push(sql`SELECT product_id FROM product_features
      WHERE ${matches(sql`ney_normalize(value)`)}`);
    // One distinct matched term outweighs every secondary bonus combined.
    scores.push(points(direct, 1000), points(name, weights.title),
      points(category, weights.category), points(feature, weights.feature), points(description, weights.description));
    const token = sql`to_tsvector('simple', ${title}) @@ plainto_tsquery('simple', ${word})`;
    candidates.push(token);
    scores.push(points(token, 2));
    if (word.length >= 4) {
      // Only expand a term if its literal spelling is missing from titles.
      const fuzzy = sql`(${title} %> ${word} AND NOT EXISTS
        (SELECT 1 FROM ${entity} AS exact_term WHERE exact_term.search_title LIKE ${'%' + word + '%' }
        AND ${table === products ? sql`exact_term.status <> 'inactive'` : sql`exact_term.is_published`}))`;
      candidates.push(fuzzy);
      scores.push(sql`CASE WHEN ${fuzzy} THEN round(8 * word_similarity(${word}, ${title}))::int ELSE 0 END`);
    }
  }
  // Separate related matches so the title/body OR can use bitmap index scans.
  const where = sql`${table.id} IN (SELECT id FROM ${entity} WHERE ${or(...candidates)}
    UNION ALL ${sql.join(related, sql` UNION ALL `)})`;
  return { where, rank: sql<number>`(${sql.join(scores, sql` + `)})` };
}
