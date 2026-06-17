import { db } from '../../db/index';
import { articles, articleSections, users, categories } from '../../db/schema/index';
import { eq, and, sql, desc, asc } from 'drizzle-orm';
import type { FastifyJWT } from '@fastify/jwt';

export interface ArticleQuery {
    page: number;
    limit: number;
    sort?: string;
    category?: string;
}

export class ArticleService {
    async list(query: ArticleQuery) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const offset = (page - 1) * limit;

        const conditions = [eq(articles.isPublished, true)];
        if (query.category) conditions.push(eq(articles.categoryId, query.category));
        const where = and(...conditions);

        let orderBy: any;
        switch (query.sort) {
            case 'oldest': orderBy = asc(articles.createdAt); break;
            case 'popular': orderBy = desc(articles.views); break;
            case 'read_time_asc': orderBy = asc(articles.readTime); break;
            case 'read_time_desc': orderBy = desc(articles.readTime); break;
            default: orderBy = desc(articles.createdAt);
        }

        const [data, countResult] = await Promise.all([
            db.select({
                id: articles.id,
                title: articles.title,
                slug: articles.slug,
                description: articles.description,
                thumbnail: articles.thumbnail,
                views: articles.views,
                readTime: articles.readTime,
                createdAt: articles.createdAt,
                author: { id: users.id, name: users.name, avatar: users.avatar },
                category: { id: categories.id, name: categories.name, slug: categories.slug },
            })
            .from(articles)
            .leftJoin(users, eq(articles.authorId, users.id))
            .leftJoin(categories, eq(articles.categoryId, categories.id))
            .where(where)
            .limit(limit)
            .offset(offset)
            .orderBy(orderBy),
            db.select({ count: sql<number>`count(*)` }).from(articles).where(where),
        ]);

        const total = Number(countResult[0]?.count || 0);
        return {
            success: true,
            data,
            meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
        };
    }

    async getBySlug(slug: string) {
        const [article] = await db
            .select()
            .from(articles)
            .where(eq(articles.slug, slug))
            .limit(1);

        if (!article) return { success: false, error: 'Article not found' };

        await db.update(articles).set({ views: sql`${articles.views} + 1` }).where(eq(articles.id, article.id));

        const [sections, author, category] = await Promise.all([
            db.select().from(articleSections).where(eq(articleSections.articleId, article.id)).orderBy(articleSections.order),
            db.select({ id: users.id, name: users.name, avatar: users.avatar }).from(users).where(eq(users.id, article.authorId)).limit(1),
            db.select({ id: categories.id, name: categories.name, slug: categories.slug }).from(categories).where(eq(categories.id, article.categoryId)).limit(1),
        ]);

        return { success: true, data: { ...article, author: author[0], category: category[0], sections } };
    }

    async create(authorId: string, body: { title: string; slug: string; description: string; categoryId: string; readTime: number; thumbnail?: string }) {
        const [article] = await db.insert(articles).values({ ...body, authorId }).returning();
        return { success: true, data: article };
    }

    async update(id: string, user: FastifyJWT['user'], body: Partial<{ title: string; slug: string; description: string; categoryId: string; readTime: number; thumbnail: string; isPublished: boolean }>) {
        const [article] = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
        if (!article) return { success: false, error: 'Article not found', status: 404 };
        if (article.authorId !== user.id && user.role !== 'admin') return { success: false, error: 'Forbidden', status: 403 };

        const [updated] = await db.update(articles).set({ ...body, updatedAt: new Date() }).where(eq(articles.id, id)).returning();
        return { success: true, data: updated };
    }

    async remove(id: string) {
        const [article] = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
        if (!article) return { success: false, error: 'Article not found' };
        await db.delete(articles).where(eq(articles.id, id));
        return { success: true, message: 'Article deleted' };
    }

    async addSection(articleId: string, user: FastifyJWT['user'], body: { title: string; content: string; imageUrl?: string; order: number }) {
        const [article] = await db.select().from(articles).where(eq(articles.id, articleId)).limit(1);
        if (!article) return { success: false, error: 'Article not found', status: 404 };
        if (article.authorId !== user.id && user.role !== 'admin') return { success: false, error: 'Forbidden', status: 403 };

        const [section] = await db.insert(articleSections).values({ ...body, articleId }).returning();
        return { success: true, data: section };
    }

    async updateSection(sectionId: string, user: FastifyJWT['user'], body: Partial<{ title: string; content: string; imageUrl: string; order: number }>) {
        const [section] = await db.select().from(articleSections).where(eq(articleSections.id, sectionId)).limit(1);
        if (!section) return { success: false, error: 'Section not found', status: 404 };

        const [article] = await db.select().from(articles).where(eq(articles.id, section.articleId)).limit(1);
        if (article.authorId !== user.id && user.role !== 'admin') return { success: false, error: 'Forbidden', status: 403 };

        const [updated] = await db.update(articleSections).set({ ...body, updatedAt: new Date() }).where(eq(articleSections.id, sectionId)).returning();
        return { success: true, data: updated };
    }

    async deleteSection(sectionId: string) {
        const [section] = await db.select().from(articleSections).where(eq(articleSections.id, sectionId)).limit(1);
        if (!section) return { success: false, error: 'Section not found' };
        await db.delete(articleSections).where(eq(articleSections.id, sectionId));
        return { success: true, message: 'Section deleted' };
    }
}