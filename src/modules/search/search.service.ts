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
  page: number;
  limit: number;
  projectId: string;
}

export class SearchService {
  async search(query: SearchQuery) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 10));
    const type = query.type || 'all';
    const projectId = query.projectId;
    const offset = (page - 1) * limit;

    const empty = {
      courses: [] as any[],
      articles: [] as any[],
      products: [] as any[],
      workshops: [] as any[],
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
      const { where, rank } = buildSearchWithRank(q, {
        title: courses.title,
        description: courses.description,
      });

      const conditions: SQL[] = [
        eq(courses.isPublished, true),
        eq(courses.projectId, projectId),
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
          .orderBy(desc(rank))
          .limit(limit)
          .offset(offset),
        db
          .select({ count: sql<number>`count(*)` })
          .from(courses)
          .where(finalWhere),
      ]);

      empty.courses = rows;
      (empty as any).coursesMeta = {
        total: Number(countResult[0]?.count || 0),
      };
    }

    // ── ۲. مقالات ──
    if (type === 'all' || type === 'articles') {
      const { where, rank } = buildSearchWithRank(q, {
        title: articles.title,
        description: articles.description,
      });

      const conditions: SQL[] = [
        eq(articles.isPublished, true),
        eq(articles.projectId, projectId),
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
          .orderBy(desc(rank))
          .limit(limit)
          .offset(offset),
        db
          .select({ count: sql<number>`count(*)` })
          .from(articles)
          .where(finalWhere),
      ]);

      empty.articles = rows;
      (empty as any).articlesMeta = {
        total: Number(countResult[0]?.count || 0),
      };
    }

    // ── ۳. محصولات ──
    if (type === 'all' || type === 'products') {
      const { where, rank } = buildSearchWithRank(q, {
        title: products.title,
        description: products.description,
      });

      const conditions: SQL[] = [eq(products.projectId, projectId)];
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
          .orderBy(desc(rank))
          .limit(limit)
          .offset(offset),
        db
          .select({ count: sql<number>`count(*)` })
          .from(products)
          .where(finalWhere),
      ]);

      empty.products = rows;
      (empty as any).productsMeta = {
        total: Number(countResult[0]?.count || 0),
      };
    }

    // ── ۴. ورکشاپ‌ها ──
    if (type === 'all' || type === 'workshops') {
      const { where, rank } = buildSearchWithRank(q, {
        title: workshops.title,
        description: workshops.description,
      });

      const conditions: SQL[] = [
        eq(workshops.isPublished, true),
        eq(workshops.projectId, projectId),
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
          .orderBy(desc(rank))
          .limit(limit)
          .offset(offset),
        db
          .select({ count: sql<number>`count(*)` })
          .from(workshops)
          .where(finalWhere),
      ]);

      empty.workshops = rows;
      (empty as any).workshopsMeta = {
        total: Number(countResult[0]?.count || 0),
      };
    }

    // ── meta کلی ──
    const totals = {
      courses: (empty as any).coursesMeta?.total || 0,
      articles: (empty as any).articlesMeta?.total || 0,
      products: (empty as any).productsMeta?.total || 0,
      workshops: (empty as any).workshopsMeta?.total || 0,
    };

    // ── total بر اساس type ──
    let total = 0;
    if (type === 'all') {
      total = totals.courses + totals.articles + totals.products + totals.workshops;
    } else {
      total = totals[type as keyof typeof totals] || 0;
    }

    // ── پاک کردن metaهای داخلی از data ──
    const data = {
      courses: empty.courses,
      articles: empty.articles,
      products: empty.products,
      workshops: empty.workshops,
    };

    return {
      success: true,
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        byType: totals,
      },
    };
  }

  // ── Suggest (برای autocomplete) ──
  async suggest(query: SearchQuery) {
    const projectId = query.projectId;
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
            .where(and(eq(courses.isPublished, true), eq(courses.projectId, projectId)))
            .orderBy(desc(courses.createdAt))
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
            .where(and(eq(articles.isPublished, true), eq(articles.projectId, projectId)))
            .orderBy(desc(articles.createdAt))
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
            .where(eq(products.projectId, projectId))
            .orderBy(desc(products.createdAt))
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
            .where(and(eq(workshops.isPublished, true), eq(workshops.projectId, projectId)))
            .orderBy(desc(workshops.createdAt))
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
      projectId,
    });

    return {
      success: true,
      data: result.data,
    };
  }
}