import { db } from '../../db/index.js';
import { banners } from '../../db/schema/index.js';
import { eq, and, desc, asc, sql, type SQL } from 'drizzle-orm';

export interface CreateBannerData {
    title: string;
    description?: string;
    badge?: string;
    type: 'category_discount' | 'product_discount' | 'featured' | 'seasonal';
    position: 'home_hero' | 'home_top' | 'home_bottom' | 'category_page' | 'product_page' | 'sidebar';
    imageUrl?: string;
    linkUrl?: string;
    order?: number;
    isActive?: boolean;
    startsAt?: string | null;
    expiresAt?: string | null;
    projectId: string;
}

export class BannerService {

    async list(projectId: string, filters?: {
        type?: string;
        position?: string;
        isActive?: boolean;
        page?: number;
        limit?: number;
    }) {
        const page = filters?.page || 1;
        const limit = filters?.limit || 10;
        const offset = (page - 1) * limit;

        const conditions: SQL[] = [eq(banners.projectId, projectId)];

        if (filters?.type) conditions.push(eq(banners.type, filters.type as any));
        if (filters?.position) conditions.push(eq(banners.position, filters.position as any));
        if (filters?.isActive !== undefined) conditions.push(eq(banners.isActive, filters.isActive));

        const where = conditions.length > 0 ? and(...conditions) : undefined;

        const data = await db
            .select()
            .from(banners)
            .where(where)
            .orderBy(asc(banners.order), desc(banners.createdAt))
            .limit(limit)
            .offset(offset);

        const countResult = await db
            .select({ count: sql<number>`count(*)` })
            .from(banners)
            .where(where);

        const total = Number(countResult[0]?.count || 0);

        return {
            success: true,
            data,
            meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
        };
    }

    async getActiveBanners(projectId: string, position?: string, limit?: number) {
        const conditions: SQL[] = [
            eq(banners.projectId, projectId),
            eq(banners.isActive, true),
        ];

        // ── استفاده از sql با NOW() به جای Date ──
        conditions.push(
            sql`(${banners.startsAt} IS NULL OR ${banners.startsAt} <= NOW())`,
            sql`(${banners.expiresAt} IS NULL OR ${banners.expiresAt} >= NOW())`
        );

        if (position) conditions.push(eq(banners.position, position as any));

        const where = and(...conditions);

        const data = await db
            .select({
                id: banners.id,
                title: banners.title,
                badge: banners.badge,
                description: banners.description,
                type: banners.type,
                position: banners.position,
                imageUrl: banners.imageUrl,
                linkUrl: banners.linkUrl,
                order: banners.order,
                isActive: banners.isActive,
                startsAt: banners.startsAt,
                expiresAt: banners.expiresAt,
                createdAt: banners.createdAt,
                updatedAt: banners.updatedAt,
            })
            .from(banners)
            .where(where)
            .orderBy(asc(banners.order))
            .limit(limit || 10);

        return { success: true, data };
    }

    async getById(id: string, projectId: string) {
        const [banner] = await db
            .select()
            .from(banners)
            .where(and(eq(banners.id, id), eq(banners.projectId, projectId)))
            .limit(1);

        if (!banner) return { success: false, error: 'Banner not found' };
        return { success: true, data: banner };
    }

    async create(data: CreateBannerData) {
        const [created] = await db
            .insert(banners)
            .values({
                title: data.title,
                description: data.description,
                type: data.type,
                badge: data.badge,
                position: data.position,
                imageUrl: data.imageUrl,
                linkUrl: data.linkUrl,
                order: data.order || 0,
                isActive: data.isActive !== undefined ? data.isActive : true,
                startsAt: data.startsAt ? new Date(data.startsAt) : null,
                expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
                projectId: data.projectId,
            })
            .returning();

        return { success: true, data: created };
    }

    async update(id: string, projectId: string, data: Partial<CreateBannerData>) {
        const [existing] = await db
            .select()
            .from(banners)
            .where(and(eq(banners.id, id), eq(banners.projectId, projectId)))
            .limit(1);

        if (!existing) return { success: false, error: 'Banner not found' };

        const updateData: any = { ...data, updatedAt: new Date() };

        if (data.startsAt !== undefined) {
            updateData.startsAt = data.startsAt ? new Date(data.startsAt) : null;
        }
        if (data.expiresAt !== undefined) {
            updateData.expiresAt = data.expiresAt ? new Date(data.expiresAt) : null;
        }

        if (data.badge !== undefined) {
            updateData.badge = data.badge;
        }

        const [updated] = await db
            .update(banners)
            .set(updateData)
            .where(eq(banners.id, id))
            .returning();

        return { success: true, data: updated };
    }

    async remove(id: string, projectId: string) {
        const [deleted] = await db
            .delete(banners)
            .where(and(eq(banners.id, id), eq(banners.projectId, projectId)))
            .returning();

        if (!deleted) return { success: false, error: 'Banner not found' };
        return { success: true, message: 'Banner deleted' };
    }
}