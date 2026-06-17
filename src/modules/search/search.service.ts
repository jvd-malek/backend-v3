import { db } from '../../db/index';
import { courses, articles, products } from '../../db/schema/index';
import { and, or, ilike, eq, sql } from 'drizzle-orm';

export interface SearchQuery {
  q: string;
  type?: 'courses' | 'articles' | 'products' | 'all';
  page: number;
  limit: number;
}

export class SearchService {
  async search(query: SearchQuery) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const words = query.q.trim().split(/\s+/).filter(Boolean);
    const type = query.type || 'all';

    const result: { courses: any[]; articles: any[]; products: any[] } = {
      courses: [],
      articles: [],
      products: [],
    };

    if (!words.length) return { success: true, data: result };

    if (type === 'all' || type === 'courses') {
      const conditions = words.map((w) =>
        or(ilike(courses.title, `%${w}%`), ilike(courses.description, `%${w}%`))
      );
      result.courses = await db
        .select({
          id: courses.id,
          title: courses.title,
          description: courses.description,
          thumbnail: courses.thumbnail,
          price: courses.price,
          _type: sql<string>`'course'`,
        })
        .from(courses)
        .where(and(eq(courses.isPublished, true), and(...conditions)))
        .limit(limit)
        .offset((page - 1) * limit);
    }

    if (type === 'all' || type === 'articles') {
      const conditions = words.map((w) =>
        or(ilike(articles.title, `%${w}%`), ilike(articles.description, `%${w}%`))
      );
      result.articles = await db
        .select({
          id: articles.id,
          title: articles.title,
          description: articles.description,
          thumbnail: articles.thumbnail,
          slug: articles.slug,
          _type: sql<string>`'article'`,
        })
        .from(articles)
        .where(and(eq(articles.isPublished, true), and(...conditions)))
        .limit(limit)
        .offset((page - 1) * limit);
    }

    if (type === 'all' || type === 'products') {
      const conditions = words.map((w) =>
        or(ilike(products.title, `%${w}%`), ilike(products.description, `%${w}%`))
      );
      result.products = await db
        .select({
          id: products.id,
          title: products.title,
          description: products.description,
          thumbnail: products.thumbnail,
          price: products.price,
          slug: products.slug,
          _type: sql<string>`'product'`,
        })
        .from(products)
        .where(and(...conditions))
        .limit(limit)
        .offset((page - 1) * limit);
    }

    return { success: true, data: result };
  }
}
