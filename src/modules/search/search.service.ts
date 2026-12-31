import { catalogOrder } from '../../shared/search/ranking.js';
import { searchMeta } from '../../shared/search/log.js';
import { db } from '../../db/index.js';
import {
  courses,
  articles,
  products,
  workshops,
  users,
  categories,
} from '../../db/schema/index.js';
import { and, eq, sql, desc, type SQL } from 'drizzle-orm';
import { buildSearchWithRank } from '../../utils/search.js';

export type SearchType = 'courses' | 'articles' | 'products' | 'workshops' | 'all';

export interface SearchQuery {
  q: string;
  type?: SearchType;
  sort?: string;
  page: number;
  limit: number;
}

export class SearchService {
  async search(query: SearchQuery, includeCounts = true) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 10));
    const type = query.type || 'all';
    const offset = (page - 1) * limit;

    const totals = { courses: 0, articles: 0, products: 0, workshops: 0 };
    const empty = {
      courses: [] as unknown[],
      articles: [] as unknown[],
      products: [] as { id: string }[],
      workshops: [] as unknown[],
    };

    if (!query.q || query.q.trim().length === 0) {
      return {
        success: true,
        data: empty,
        meta: { total: 0, page, limit, totalPages: 0 },
      };
    }

    const q = query.q.trim();

    // ── ۱. دوره‌ها ──
    if (type === 'all' || type === 'courses') {
      const { where, rank } = buildSearchWithRank(q, courses);

      const conditions: SQL[] = [
        eq(courses.isPublished, true),
      ];
      if (where) conditions.push(where);
      const finalWhere = and(...conditions);

      const [rows, countResult] = await Promise.all([
        db
          .select({
            id: courses.id,
            title: courses.title,
            slug: courses.slug,
            description: courses.description,
            thumbnail: courses.thumbnail,
            price: courses.price,
            level: courses.level,
            duration: courses.duration,
            accessType: courses.accessType,
            instructor: {
              id: users.id,
              name: users.name,
              avatar: users.avatar,
            },
            category: {
              id: categories.id,
              name: categories.name,
              slug: categories.slug,
            },
            sessionsCount: sql<number>`(
              SELECT COUNT(*) FROM sessions
              WHERE sessions.course_id = ${courses.id}
              AND sessions.is_published = true
            )`,
            _type: sql<string>`'course'`,
          })
          .from(courses)
          .leftJoin(users, eq(courses.instructorId, users.id))
          .leftJoin(categories, eq(courses.categoryId, categories.id))
          .where(finalWhere)
          .orderBy(...catalogOrder(courses, query.sort, rank))
          .limit(limit)
          .offset(offset),
        !includeCounts ? [] : db
          .select({ count: sql<number>`count(*)` })
          .from(courses)
          .where(finalWhere),
      ]);

      empty.courses = rows;
      totals.courses = Number(countResult[0]?.count || 0);
    }

    // ── ۲. مقالات ──
    if (type === 'all' || type === 'articles') {
      const { where, rank } = buildSearchWithRank(q, articles);

      const conditions: SQL[] = [
        eq(articles.isPublished, true),
      ];
      if (where) conditions.push(where);
      const finalWhere = and(...conditions);

      const [rows, countResult] = await Promise.all([
        db
          .select({
            id: articles.id,
            title: articles.title,
            slug: articles.slug,
            description: articles.description,
            thumbnail: articles.thumbnail,
            views: articles.views,
            readTime: articles.readTime,
            author: {
              id: users.id,
              name: users.name,
              avatar: users.avatar,
            },
            category: {
              id: categories.id,
              name: categories.name,
              slug: categories.slug,
            },
            _type: sql<string>`'article'`,
          })
          .from(articles)
          .leftJoin(users, eq(articles.authorId, users.id))
          .leftJoin(categories, eq(articles.categoryId, categories.id))
          .where(finalWhere)
          .orderBy(...catalogOrder(articles, query.sort, rank))
          .limit(limit)
          .offset(offset),
        !includeCounts ? [] : db
          .select({ count: sql<number>`count(*)` })
          .from(articles)
          .where(finalWhere),
      ]);

      empty.articles = rows;
      totals.articles = Number(countResult[0]?.count || 0);
    }

    // ── ۳. محصولات ──
    if (type === 'all' || type === 'products') {
      const { where, rank } = buildSearchWithRank(q, products);

      const conditions: SQL[] = [sql`${products.status} <> 'inactive'`];
      if (where) conditions.push(where);
      const finalWhere = and(...conditions);

      const [rows, countResult] = await Promise.all([
        db
          .select({
            id: products.id,
            title: products.title,
            slug: products.slug,
            description: products.description,
            thumbnail: products.thumbnail,
            price: products.price,
            discountPercent: products.discountPercent,
            discountExpiresAt: products.discountExpiresAt,
            status: products.status,
            totalShowStock: products.totalShowStock,
            category: {
              id: categories.id,
              name: categories.name,
              slug: categories.slug,
            },
            _type: sql<string>`'product'`,
          })
          .from(products)
          .leftJoin(categories, eq(products.categoryId, categories.id))
          .where(finalWhere)
          .orderBy(...catalogOrder(products, query.sort, rank))
          .limit(limit)
          .offset(offset),
        !includeCounts ? [] : db
          .select({ count: sql<number>`count(*)` })
          .from(products)
          .where(finalWhere),
      ]);

      empty.products = rows;
      totals.products = Number(countResult[0]?.count || 0);
    }

    // ── ۴. ورکشاپ‌ها ──
    if (type === 'all' || type === 'workshops') {
      const { where, rank } = buildSearchWithRank(q, workshops);

      const conditions: SQL[] = [
        eq(workshops.isPublished, true),
      ];
      if (where) conditions.push(where);
      const finalWhere = and(...conditions);

      const [rows, countResult] = await Promise.all([
        db
          .select({
            id: workshops.id,
            title: workshops.title,
            slug: workshops.slug,
            description: workshops.description,
            thumbnail: workshops.thumbnail,
            price: workshops.price,
            discountPercent: workshops.discountPercent,
            discountExpiresAt: workshops.discountExpiresAt,
            startDate: workshops.startDate,
            endDate: workshops.endDate,
            location: workshops.location,
            maxCapacity: workshops.maxCapacity,
            currentEnrollment: workshops.currentEnrollment,
            status: workshops.status,
            instructor: {
              id: users.id,
              name: users.name,
              avatar: users.avatar,
            },
            _type: sql<string>`'workshop'`,
          })
          .from(workshops)
          .leftJoin(users, eq(workshops.instructorId, users.id))
          .where(finalWhere)
          .orderBy(...catalogOrder(workshops, query.sort, rank))
          .limit(limit)
          .offset(offset),
        !includeCounts ? [] : db
          .select({ count: sql<number>`count(*)` })
          .from(workshops)
          .where(finalWhere),
      ]);

      empty.workshops = rows;
      totals.workshops = Number(countResult[0]?.count || 0);
    }

    const total = Object.values(totals).reduce((sum, count) => sum + count, 0);
    const data = empty;

    return {
      success: true,
      data,
      meta: {
        ...(includeCounts ? await searchMeta(q, type, page, total, data.products.map(row => row.id)) : {}),
        total,
        page,
        limit,
        totalPages: Math.ceil((type === 'all' ? Math.max(...Object.values(totals)) : total) / limit),
        byType: totals,
      },
    };
  }

  // ── Suggest (برای autocomplete) ──
  async suggest(query: SearchQuery) {
    const limit = Math.min(20, Math.max(1, query.limit || 5));
    const q = query.q?.trim();

    // ── اگه q خالی، جدیدترین‌ها ──
    if (!q) {
      const [coursesResult, articlesResult, productsResult, workshopsResult] =
        await Promise.all([
          db
            .select({
              id: courses.id,
              title: courses.title,
              slug: courses.slug,
              thumbnail: courses.thumbnail,
              price: courses.price,
              _type: sql<string>`'course'`,
            })
            .from(courses)
            .where(eq(courses.isPublished, true))
            .orderBy(desc(courses.createdAt), courses.id)
            .limit(limit),
          db
            .select({
              id: articles.id,
              title: articles.title,
              slug: articles.slug,
              thumbnail: articles.thumbnail,
              _type: sql<string>`'article'`,
            })
            .from(articles)
            .where(eq(articles.isPublished, true))
            .orderBy(desc(articles.createdAt), articles.id)
            .limit(limit),
          db
            .select({
              id: products.id,
              title: products.title,
              slug: products.slug,
              thumbnail: products.thumbnail,
              price: products.price,
              _type: sql<string>`'product'`,
            })
            .from(products)
            .where(sql`${products.status} <> 'inactive'`)
            .orderBy(desc(products.createdAt), products.id)
            .limit(limit),
          db
            .select({
              id: workshops.id,
              title: workshops.title,
              slug: workshops.slug,
              thumbnail: workshops.thumbnail,
              price: workshops.price,
              _type: sql<string>`'workshop'`,
            })
            .from(workshops)
            .where(eq(workshops.isPublished, true))
            .orderBy(desc(workshops.createdAt), workshops.id)
            .limit(limit),
        ]);

      return {
        success: true,
        data: {
          courses: coursesResult,
          articles: articlesResult,
          products: productsResult,
          workshops: workshopsResult,
        },
      };
    }

    // ── اگه q داره، سرچ ──
    const result = await this.search({
      q,
      type: 'all',
      page: 1,
      limit,
    }, false);

    return {
      success: true,
      data: result.data,
    };
  }
}