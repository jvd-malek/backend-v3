import { db } from '../../db/index';
import { products, productImages, productFeatures, categories } from '../../db/schema/index';
import { eq, and, sql, desc, asc } from 'drizzle-orm';

export interface ProductQuery {
    page: number;
    limit: number;
    sort?: string;
    category?: string;
    condition?: string;
    status?: string;
}

interface CreateProductData {
    title: string;
    slug: string;
    description: string;
    price: number;
    categoryId: string;
    condition: 'new' | 'like_new' | 'second_hand';
    status: 'active' | 'inactive' | 'out_of_stock' | 'contact_us' | 'coming_soon';
    stock: number;
    showStock: number;
    discountPercent?: number;
    discountExpiresAt?: Date;
    thumbnail?: string;
}

export class ProductService {
    async list(query: ProductQuery) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const offset = (page - 1) * limit;

        const conditions = [];
        if (query.category) conditions.push(eq(products.categoryId, query.category));
        if (query.condition) conditions.push(eq(products.condition, query.condition as any));
        if (query.status) conditions.push(eq(products.status, query.status as any));
        const where = conditions.length ? and(...conditions) : undefined;

        let orderBy: any;
        switch (query.sort) {
            case 'oldest': orderBy = asc(products.createdAt); break;
            case 'price_asc': orderBy = asc(products.price); break;
            case 'price_desc': orderBy = desc(products.price); break;
            case 'stock_asc': orderBy = asc(products.stock); break;
            default: orderBy = desc(products.createdAt);
        }

        const [data, countResult] = await Promise.all([
            db.select({
                id: products.id,
                title: products.title,
                slug: products.slug,
                price: products.price,
                discountPercent: products.discountPercent,
                discountExpiresAt: products.discountExpiresAt,
                stock: products.stock,
                showStock: products.showStock,
                thumbnail: products.thumbnail,
                condition: products.condition,
                status: products.status,
                createdAt: products.createdAt,
                category: { id: categories.id, name: categories.name, slug: categories.slug },
            })
            .from(products)
            .leftJoin(categories, eq(products.categoryId, categories.id))
            .where(where)
            .limit(limit)
            .offset(offset)
            .orderBy(orderBy),
            db.select({ count: sql<number>`count(*)` }).from(products).where(where),
        ]);

        const total = Number(countResult[0]?.count || 0);
        return { success: true, data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
    }

    async getById(id: string) {
        const [product] = await db.select().from(products).where(eq(products.id, id)).limit(1);
        if (!product) return { success: false, error: 'Product not found' };

        const [images, features] = await Promise.all([
            db.select().from(productImages).where(eq(productImages.productId, id)).orderBy(productImages.order),
            db.select().from(productFeatures).where(eq(productFeatures.productId, id)).orderBy(productFeatures.order),
        ]);

        return { success: true, data: { ...product, images, features } };
    }

    async create(data: CreateProductData) {
        const [created] = await db.insert(products).values(data).returning();
        return { success: true, data: created };
    }

    async update(id: string, data: Partial<CreateProductData>) {
        const [existing] = await db.select().from(products).where(eq(products.id, id)).limit(1);
        if (!existing) return { success: false, error: 'Product not found' };

        const [updated] = await db
            .update(products)
            .set({ ...data, updatedAt: new Date() })
            .where(eq(products.id, id))
            .returning();

        return { success: true, data: updated };
    }

    async remove(id: string) {
        const [deleted] = await db.delete(products).where(eq(products.id, id)).returning();
        if (!deleted) return { success: false, error: 'Product not found' };
        return { success: true, message: 'Product deleted' };
    }

    async addImage(productId: string, body: { imageUrl: string; order: number }) {
        const [image] = await db.insert(productImages).values({ productId, ...body }).returning();
        return { success: true, data: image };
    }

    async removeImage(imageId: string) {
        const [deleted] = await db.delete(productImages).where(eq(productImages.id, imageId)).returning();
        if (!deleted) return { success: false, error: 'Image not found' };
        return { success: true, message: 'Image deleted' };
    }

    async addFeature(productId: string, body: { key: string; value: string; order: number }) {
        const [feature] = await db.insert(productFeatures).values({ productId, ...body }).returning();
        return { success: true, data: feature };
    }

    async updateFeature(featureId: string, body: Partial<{ key: string; value: string; order: number }>) {
        const [updated] = await db
            .update(productFeatures)
            .set(body)
            .where(eq(productFeatures.id, featureId))
            .returning();
        if (!updated) return { success: false, error: 'Feature not found' };
        return { success: true, data: updated };
    }

    async removeFeature(featureId: string) {
        const [deleted] = await db.delete(productFeatures).where(eq(productFeatures.id, featureId)).returning();
        if (!deleted) return { success: false, error: 'Feature not found' };
        return { success: true, message: 'Feature deleted' };
    }
}