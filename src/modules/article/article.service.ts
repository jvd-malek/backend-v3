import { db } from '../../db/index.js';
import { articles, articleSections, users, categories, instructorProfiles } from '../../db/schema/index.js';
import { eq, and, sql, desc, asc, type SQL, gte, lte, inArray } from 'drizzle-orm';
import type { FastifyJWT } from '@fastify/jwt';
import { buildSearchWithRank } from '../../utils/search.js';
import { broadcastNotification, sendNotification, NotificationTemplates } from '../../utils/notification.js';

export interface ArticleQuery {
    page: number;
    limit: number;
    sort?: string;
    category?: string;
    projectId: string;
    search?: string;
    minReadTime?: number;
    maxReadTime?: number;
    minViews?: number;
    maxViews?: number;
    authorId?: string;
    minRating?: number;
}

export class ArticleService {

    // ── Helpers for notifications ──
    private async notifyArticlePublished(article: any, projectId: string) {
        await broadcastNotification({
            projectId,
            ...NotificationTemplates.articlePublished(article.title),
            targetType: 'article',
            targetId: article.id,
        });
    }

    private async getAllSubCategoryIds(categoryId: string): Promise<string[]> {
        const ids: string[] = [];

        const collectIds = async (parentId: string) => {
            const children = await db
                .select({ id: categories.id })
                .from(categories)
                .where(eq(categories.parentId, parentId));

            for (const child of children) {
                ids.push(child.id);
                await collectIds(child.id);
            }
        };

        await collectIds(categoryId);
        return ids;
    }

    async list(query: ArticleQuery) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const offset = (page - 1) * limit;

        const conditions: SQL[] = [
            eq(articles.isPublished, true),
            eq(articles.projectId, query.projectId)
        ];

        if (query.category) {
            const subCategoryIds = await this.getAllSubCategoryIds(query.category);
            const allIds = [query.category, ...subCategoryIds];
            conditions.push(inArray(articles.categoryId, allIds));
        }
        if (query.authorId) conditions.push(eq(articles.authorId, query.authorId));

        if (query.minReadTime !== undefined) {
            conditions.push(gte(articles.readTime, query.minReadTime));
        }
        if (query.maxReadTime !== undefined) {
            conditions.push(lte(articles.readTime, query.maxReadTime));
        }

        if (query.minRating !== undefined) {
            conditions.push(gte(articles.rating, query.minRating));
        }

        if (query.minViews !== undefined) {
            conditions.push(gte(articles.views, query.minViews));
        }
        if (query.maxViews !== undefined) {
            conditions.push(lte(articles.views, query.maxViews));
        }

        let rank: SQL | undefined;
        if (query.search && query.search.trim().length > 0) {
            const searchResult = buildSearchWithRank(query.search, {
                title: articles.title,
                description: articles.description,
            });
            if (searchResult.where) {
                conditions.push(searchResult.where);
            }
            rank = searchResult.rank;
        }

        const where = conditions.length > 0 ? and(...conditions) : undefined;

        let orderBy: any;
        if (rank) {
            orderBy = desc(rank);
        } else {
            switch (query.sort) {
                case 'newest':
                    orderBy = desc(articles.createdAt);
                    break;
                case 'oldest':
                    orderBy = asc(articles.createdAt);
                    break;
                case 'popular':
                    orderBy = desc(articles.views);
                    break;
                case 'read_time_asc':
                    orderBy = asc(articles.readTime);
                    break;
                case 'read_time_desc':
                    orderBy = desc(articles.readTime);
                    break;
                case 'rating':
                    orderBy = desc(articles.rating);
                    break;
                default:
                    orderBy = desc(articles.createdAt);
            }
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
                rating: articles.rating,
                ratingCount: articles.ratingCount,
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

    async getBySlug(slug: string, projectId: string) {
        const [article] = await db
            .select()
            .from(articles)
            .where(and(eq(articles.slug, slug), eq(articles.projectId, projectId)))
            .limit(1);

        if (!article) return { success: false, error: 'Article not found' };

        await db.update(articles).set({ views: sql`${articles.views} + 1` }).where(eq(articles.id, article.id));

        const [sections, author, category] = await Promise.all([
            db.select().from(articleSections).where(eq(articleSections.articleId, article.id)).orderBy(articleSections.order),
            db.select({
                id: users.id,
                name: users.name,
                avatar: users.avatar,
                bio: users.bio,
                instructorProfile: {
                    id: instructorProfiles.id,
                    resume: instructorProfiles.resume,
                    instagram: instructorProfiles.instagram,
                    telegram: instructorProfiles.telegram,
                    website: instructorProfiles.website,
                    specialties: instructorProfiles.specialties,
                },
            })
                .from(users)
                .leftJoin(instructorProfiles, eq(users.id, instructorProfiles.userId))
                .where(eq(users.id, article.authorId))
                .limit(1),
            db.select({ id: categories.id, name: categories.name, slug: categories.slug }).from(categories).where(eq(categories.id, article.categoryId)).limit(1),
        ]);

        return { success: true, data: { ...article, author: author[0], category: category[0], sections } };
    }

    async getById(id: string, projectId: string) {
        const [article] = await db
            .select()
            .from(articles)
            .where(and(eq(articles.id, id), eq(articles.projectId, projectId)))
            .limit(1);

        if (!article) return { success: false, error: 'Article not found' };

        const [sections, author, category] = await Promise.all([
            db.select().from(articleSections).where(eq(articleSections.articleId, article.id)).orderBy(articleSections.order),
            db.select({ id: users.id, name: users.name, avatar: users.avatar }).from(users).where(eq(users.id, article.authorId)).limit(1),
            db.select({ id: categories.id, name: categories.name, slug: categories.slug }).from(categories).where(eq(categories.id, article.categoryId)).limit(1),
        ]);

        return { success: true, data: { ...article, author: author[0], category: category[0], sections } };
    }

    async create(
        projectId: string,
        body: {
            title: string;
            slug: string;
            description: string;
            categoryId: string;
            readTime: number;
            thumbnail?: string;
            authorId?: string;
            isPublished?: boolean;
            styleId?: string;
        }
    ) {
        const [article] = await db
            .insert(articles)
            .values({
                title: body.title,
                slug: body.slug,
                description: body.description,
                categoryId: body.categoryId,
                readTime: body.readTime,
                thumbnail: body.thumbnail || null,
                authorId: body.authorId!,
                isPublished: body.isPublished || false,
                styleId: body.styleId || null,
                projectId,
            })
            .returning();

        // ── اگه منتشر شده، نوتیف ──
        if (article.isPublished) {
            await this.notifyArticlePublished(article, projectId);
        }

        return { success: true, data: article };
    }

    async update(
        id: string,
        projectId: string,
        user: FastifyJWT['user'],
        body: Partial<{
            title: string;
            slug: string;
            description: string;
            categoryId: string;
            authorId: string;
            readTime: number;
            thumbnail: string;
            isPublished: boolean;
            styleId: string | null;
        }>
    ) {
        const [article] = await db
            .select()
            .from(articles)
            .where(and(eq(articles.id, id), eq(articles.projectId, projectId)))
            .limit(1);

        if (!article) {
            return { success: false, error: 'Article not found', status: 404 };
        }

        if (article.authorId !== user.id && user.role !== 'admin') {
            return { success: false, error: 'Forbidden', status: 403 };
        }

        const [updated] = await db
            .update(articles)
            .set({ ...body, updatedAt: new Date() })
            .where(eq(articles.id, id))
            .returning();

        // ── اگه مقاله تازه منتشر شده ──
        if (body.isPublished && !article.isPublished) {
            await this.notifyArticlePublished(updated, projectId);
        }

        return { success: true, data: updated };
    }

    async remove(id: string, projectId: string) {
        const [article] = await db.select().from(articles).where(and(eq(articles.id, id), eq(articles.projectId, projectId))).limit(1);
        if (!article) return { success: false, error: 'Article not found' };
        await db.delete(articles).where(eq(articles.id, id));
        return { success: true, message: 'Article deleted' };
    }

    async addSection(articleId: string, projectId: string, user: FastifyJWT['user'], body: { title: string; content: string; imageUrl?: string; order: number }) {
        const [article] = await db.select().from(articles).where(and(eq(articles.id, articleId), eq(articles.projectId, projectId))).limit(1);
        if (!article) return { success: false, error: 'Article not found', status: 404 };
        if (article.authorId !== user.id && user.role !== 'admin') return { success: false, error: 'Forbidden', status: 403 };

        const [section] = await db.insert(articleSections).values({ ...body, articleId }).returning();
        return { success: true, data: section };
    }

    async updateSection(sectionId: string, projectId: string, user: FastifyJWT['user'], body: Partial<{ title: string; content: string; imageUrl: string; order: number }>) {
        const [section] = await db.select().from(articleSections).where(eq(articleSections.id, sectionId)).limit(1);
        if (!section) return { success: false, error: 'Section not found', status: 404 };

        const [article] = await db.select().from(articles).where(and(eq(articles.id, section.articleId), eq(articles.projectId, projectId))).limit(1);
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