import { asc, desc, sql, type SQL } from 'drizzle-orm';
import { articles, courses, products, workshops } from '../../db/schema/index.js';

export type Catalog = typeof products | typeof articles | typeof courses | typeof workshops;

export function catalogOrder(table: Catalog, sort?: string, rank?: SQL): SQL[] {
  const date = table === workshops ? workshops.startDate : table.createdAt;
  const price = 'price' in table ? table.price : undefined;
  let explicit: SQL | undefined;
  switch (sort) {
    case 'newest': explicit = desc(date); break;
    case 'oldest': explicit = asc(date); break;
    case 'rating': explicit = desc(table.rating); break;
    case 'price_asc': if (price) explicit = asc(price); break;
    case 'price_desc': if (price) explicit = desc(price); break;
    case 'popular':
      if (table === articles) explicit = desc(articles.views);
      if (table === courses) explicit = desc(courses.enrollmentCount);
      break;
    case 'stock_asc': if (table === products) explicit = asc(products.totalShowStock); break;
    case 'stock_desc': if (table === products) explicit = desc(products.totalShowStock); break;
    case 'discount_desc': if (table === products) explicit = desc(products.discountPercent); break;
    case 'read_time_asc': if (table === articles) explicit = asc(articles.readTime); break;
    case 'read_time_desc': if (table === articles) explicit = desc(articles.readTime); break;
    case 'capacity_asc': if (table === workshops) explicit = asc(workshops.currentEnrollment); break;
    case 'capacity_desc': if (table === workshops) explicit = desc(workshops.currentEnrollment); break;
  }
  if (explicit) return [explicit, asc(table.id)];
  if (!rank) return [desc(date), asc(table.id)];
  const tie: SQL[] = [];
  if (table === products) tie.push(desc(sql`(${products.status} = 'active' AND ${products.totalShowStock} > 0 AND ${products.totalStock} > 0)`));
  if (table === articles) tie.push(desc(articles.views));
  if (table === courses) tie.push(desc(courses.enrollmentCount));
  if (table === workshops) tie.push(desc(workshops.currentEnrollment));
  if (table === products) tie.push(desc(products.ratingCount));
  return [desc(rank), ...tie, desc(table.createdAt), asc(table.id)];
}
