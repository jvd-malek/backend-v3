import { db } from '../../db/index.js';
import {
    products,
    productImages,
    productFeatures,
    categories,
    productVariants,
    productVariantOptions,
} from '../../db/schema/index.js';
import {
    eq, and, sql, desc, asc, type SQL,
    gte, inArray
} from 'drizzle-orm';
import { buildSearchWithRank } from '../../utils/search.js';
import {
    buildDiscountCondition,
    buildInStockCondition,
    buildPriceRangeCondition,
} from '../../utils/conditions.js';

// ──────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────

export interface ProductQuery {
    page: number;
    limit: number;
    sort?: string;
    category?: string;
    condition?: string;
    status?: string;
    projectId: string;
    minPrice?: number;
    maxPrice?: number;
    hasDiscount?: boolean;
    search?: string;
    inStock?: boolean;
    minRating?: number;
}

export interface VariantOptionInput {
    id?: string;
    value: string;
    priceModifier?: number;
    stock?: number;
    showStock?: number;
    order?: number;
}

export interface VariantInput {
    id?: string;
    name: string;
    isRequired?: boolean;
    isDefault?: boolean;
    options: VariantOptionInput[];
}

interface CreateProductData {
    title: string;
    slug: string;
    description: string;
    price: number;
    categoryId: string;
    condition: 'new' | 'like_new' | 'second_hand';
    status: 'active' | 'inactive' | 'out_of_stock' | 'contact_us' | 'coming_soon';
    discountPercent?: number;
    discountExpiresAt?: Date;
    thumbnail?: string;
    projectId: string;
    videoUrl?: string;
    videoTitle?: string;
    videoDescription?: string;
}

// ──────────────────────────────────────────────
// Service
// ──────────────────────────────────────────────

export class ProductService {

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

    // ── محاسبه totalStock و totalShowStock از options ──
    private async recalcTotalStock(productId: string) {
        const result = await db
            .select({
                totalStock: sql<number>`COALESCE(SUM(${productVariantOptions.stock}), 0)`,
                totalShowStock: sql<number>`COALESCE(SUM(${productVariantOptions.showStock}), 0)`,
            })
            .from(productVariantOptions)
            .innerJoin(productVariants, eq(productVariants.id, productVariantOptions.variantId))
            .where(eq(productVariants.productId, productId));

        const totalStock = Number(result[0]?.totalStock || 0);
        const totalShowStock = Number(result[0]?.totalShowStock || 0);

        await db
            .update(products)
            .set({ totalStock, totalShowStock, updatedAt: new Date() })
            .where(eq(products.id, productId));

        return { totalStock, totalShowStock };
    }

    // ── محاسبه totalStock از variantId ──
    private async recalcByVariantId(variantId: string) {
        const [variant] = await db
            .select({ productId: productVariants.productId })
            .from(productVariants)
            .where(eq(productVariants.id, variantId))
            .limit(1);

        if (variant) await this.recalcTotalStock(variant.productId);
    }

    // ──────────────────────────────────────────────
    // LIST
    // ──────────────────────────────────────────────
    async list(query: ProductQuery) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const offset = (page - 1) * limit;

        const conditions: SQL[] = [eq(products.projectId, query.projectId)];

        if (query.category) {
            const subCategoryIds = await this.getAllSubCategoryIds(query.category);
            const allIds = [query.category, ...subCategoryIds];
            conditions.push(inArray(products.categoryId, allIds));
        }
        if (query.condition) conditions.push(eq(products.condition, query.condition as any));
        if (query.status) conditions.push(eq(products.status, query.status as any));

        const priceConditions = buildPriceRangeCondition(products, query.minPrice, query.maxPrice);
        conditions.push(...priceConditions);

        if (query.hasDiscount) conditions.push(buildDiscountCondition(products));
        if (query.inStock) conditions.push(buildInStockCondition());

        if (query.minRating !== undefined) {
            conditions.push(gte(products.rating, query.minRating));
        }

        let rank: SQL | undefined;
        if (query.search && query.search.trim().length > 0) {
            const searchResult = buildSearchWithRank(query.search, {
                title: products.title,
                description: products.description,
            });
            if (searchResult.where) conditions.push(searchResult.where);
            rank = searchResult.rank;
        }

        const where = conditions.length > 0 ? and(...conditions) : undefined;

        let orderBy: any;
        if (rank) {
            orderBy = desc(rank);
        } else {
            switch (query.sort) {
                case 'newest': orderBy = desc(products.createdAt); break;
                case 'oldest': orderBy = asc(products.createdAt); break;
                case 'price_asc': orderBy = asc(products.price); break;
                case 'price_desc': orderBy = desc(products.price); break;
                case 'stock_asc': orderBy = asc(products.totalShowStock); break;
                case 'stock_desc': orderBy = desc(products.totalShowStock); break;
                case 'discount_desc': orderBy = desc(products.discountPercent); break;
                case 'rating': orderBy = desc(products.rating); break;
                default: orderBy = desc(products.createdAt);
            }
        }

        const selectFields = {
            id: products.id,
            title: products.title,
            slug: products.slug,
            price: products.price,
            discountPercent: products.discountPercent,
            discountExpiresAt: products.discountExpiresAt,
            totalStock: products.totalStock,
            totalShowStock: products.totalShowStock,
            thumbnail: products.thumbnail,
            condition: products.condition,
            status: products.status,
            createdAt: products.createdAt,
            rating: products.rating,
            ratingCount: products.ratingCount,
            category: { id: categories.id, name: categories.name, slug: categories.slug },
        };

        const selectWithRank = rank ? { ...selectFields, rank } : selectFields;

        const [data, countResult] = await Promise.all([
            db.select(selectWithRank)
                .from(products)
                .leftJoin(categories, eq(products.categoryId, categories.id))
                .where(where)
                .limit(limit)
                .offset(offset)
                .orderBy(orderBy),
            db.select({ count: sql<number>`count(*)` })
                .from(products)
                .where(where),
        ]);

        const total = Number(countResult[0]?.count || 0);

        // ── 🆕 گرفتن variants برای محصولات این صفحه ──
        const productIds = data.map(p => p.id);

        let variantsByProduct: Record<string, any[]> = {};

        if (productIds.length > 0) {
            // ── همه variants محصولات این صفحه ──
            const allVariants = await db
                .select()
                .from(productVariants)
                .where(inArray(productVariants.productId, productIds))
                .orderBy(desc(productVariants.isDefault), productVariants.createdAt);

            const variantIds = allVariants.map(v => v.id);

            // ── همه options این variants ──
            const allOptions = variantIds.length > 0
                ? await db
                    .select()
                    .from(productVariantOptions)
                    .where(inArray(productVariantOptions.variantId, variantIds))
                    .orderBy(productVariantOptions.order)
                : [];

            // ── group options by variantId ──
            const optionsByVariant: Record<string, any[]> = {};
            for (const opt of allOptions) {
                if (!optionsByVariant[opt.variantId]) optionsByVariant[opt.variantId] = [];
                optionsByVariant[opt.variantId].push(opt);
            }

            // ── attach options به هر variant ──
            const variantsWithOptions = allVariants.map(v => ({
                ...v,
                options: optionsByVariant[v.id] || [],
            }));

            // ── group variants by productId ──
            for (const v of variantsWithOptions) {
                if (!variantsByProduct[v.productId]) variantsByProduct[v.productId] = [];
                variantsByProduct[v.productId].push(v);
            }
        }

        // ── attach variants به هر محصول ──
        const dataWithVariants = data.map(p => ({
            ...p,
            variants: variantsByProduct[p.id] || [],
            hasVariants: (variantsByProduct[p.id] || []).some(v => !v.isDefault),
        }));

        return {
            success: true,
            data: dataWithVariants,
            meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
        };
    }

    // ──────────────────────────────────────────────
    // GET BY ID
    // ──────────────────────────────────────────────
    async getById(id: string, projectId: string) {
        const [product] = await db
            .select()
            .from(products)
            .where(and(eq(products.id, id), eq(products.projectId, projectId)))
            .limit(1);

        if (!product) return { success: false, error: 'Product not found' };

        const [images, features, variants] = await Promise.all([
            db.select().from(productImages)
                .where(eq(productImages.productId, id))
                .orderBy(productImages.order),
            db.select().from(productFeatures)
                .where(eq(productFeatures.productId, id))
                .orderBy(productFeatures.order),
            db.select().from(productVariants)
                .where(eq(productVariants.productId, id))
                .orderBy(desc(productVariants.isDefault), productVariants.createdAt),
        ]);

        const variantsWithOptions = await Promise.all(
            variants.map(async (variant) => {
                const options = await db
                    .select()
                    .from(productVariantOptions)
                    .where(eq(productVariantOptions.variantId, variant.id))
                    .orderBy(productVariantOptions.order);
                return { ...variant, options };
            })
        );

        return {
            success: true,
            data: { ...product, images, features, variants: variantsWithOptions },
        };
    }

    // ──────────────────────────────────────────────
    // GET BY SLUG
    // ──────────────────────────────────────────────
    async getBySlug(slug: string, projectId: string) {
        const [product] = await db
            .select()
            .from(products)
            .where(and(eq(products.slug, slug), eq(products.projectId, projectId)))
            .limit(1);

        if (!product) return { success: false, error: 'Product not found' };

        return this.getById(product.id, projectId);
    }

    // ──────────────────────────────────────────────
    // CREATE
    // ──────────────────────────────────────────────
    async create(data: CreateProductData, variants?: VariantInput[]) {
        // ── اعتبارسنجی: حداقل یک variant ──
        if (!variants || variants.length === 0) {
            return { success: false, error: 'حداقل یک اپشن برای محصول الزامی است' };
        }

        // ── اعتبارسنجی: هر variant حداقل یک option ──
        for (const v of variants) {
            if (!v.options || v.options.length === 0) {
                return { success: false, error: `اپشن "${v.name}" باید حداقل یک مقدار داشته باشد` };
            }
        }

        // ── فقط یک Default مجاز ──
        const defaultCount = variants.filter(v => v.isDefault).length;
        if (defaultCount > 1) {
            return { success: false, error: 'فقط یک اپشن می‌تواند پیش‌فرض باشد' };
        }

        try {
            const result = await db.transaction(async (tx) => {
                // ── ساخت محصول ──
                const [created] = await tx.insert(products).values({
                    ...data,
                    totalStock: 0,
                    totalShowStock: 0,
                }).returning();

                // ── ساخت variantها ──
                for (const v of variants) {
                    const [variant] = await tx.insert(productVariants).values({
                        productId: created.id,
                        name: v.name,
                        isRequired: v.isRequired ?? false,
                        isDefault: v.isDefault ?? false,
                    }).returning();

                    // ── ساخت options ──
                    for (const opt of v.options) {
                        await tx.insert(productVariantOptions).values({
                            variantId: variant.id,
                            value: opt.value,
                            priceModifier: opt.priceModifier ?? 0,
                            stock: opt.stock ?? 0,
                            showStock: opt.showStock ?? opt.stock ?? 0,
                            order: opt.order ?? 0,
                        });
                    }
                }

                return created;
            });

            // ── محاسبه totalStock ──
            await this.recalcTotalStock(result.id);

            // ── برگرداندن محصول کامل ──
            return this.getById(result.id, data.projectId);
        } catch (error: any) {
            return { success: false, error: error.message || 'خطا در ایجاد محصول' };
        }
    }

    // ──────────────────────────────────────────────
    // UPDATE (فقط فیلدهای محصول، نه variants)
    // ──────────────────────────────────────────────
    async update(id: string, projectId: string, data: Partial<CreateProductData>) {
        const [existing] = await db
            .select()
            .from(products)
            .where(and(eq(products.id, id), eq(products.projectId, projectId)))
            .limit(1);

        if (!existing) return { success: false, error: 'Product not found' };

        const [updated] = await db
            .update(products)
            .set({ ...data, updatedAt: new Date() })
            .where(eq(products.id, id))
            .returning();

        return { success: true, data: updated };
    }

    // ──────────────────────────────────────────────
    // REMOVE
    // ──────────────────────────────────────────────
    async remove(id: string, projectId: string) {
        const [deleted] = await db
            .delete(products)
            .where(and(eq(products.id, id), eq(products.projectId, projectId)))
            .returning();

        if (!deleted) return { success: false, error: 'Product not found' };
        return { success: true, message: 'Product deleted' };
    }

    // ──────────────────────────────────────────────
    // VARIANTS — CRUD
    // ──────────────────────────────────────────────

    async createVariant(productId: string, projectId: string, data: VariantInput) {
        const [product] = await db
            .select()
            .from(products)
            .where(and(eq(products.id, productId), eq(products.projectId, projectId)))
            .limit(1);

        if (!product) return { success: false, error: 'Product not found' };

        if (!data.options || data.options.length === 0) {
            return { success: false, error: 'حداقل یک option برای variant الزامی است' };
        }

        const result = await db.transaction(async (tx) => {
            const [variant] = await tx.insert(productVariants).values({
                productId,
                name: data.name,
                isRequired: data.isRequired ?? false,
                isDefault: data.isDefault ?? false,
            }).returning();

            for (const opt of data.options) {
                await tx.insert(productVariantOptions).values({
                    variantId: variant.id,
                    value: opt.value,
                    priceModifier: opt.priceModifier ?? 0,
                    stock: opt.stock ?? 0,
                    showStock: opt.showStock ?? opt.stock ?? 0,
                    order: opt.order ?? 0,
                });
            }

            return variant;
        });

        await this.recalcTotalStock(productId);

        return { success: true, data: result };
    }

    async updateVariant(variantId: string, data: Partial<VariantInput>) {
        const [variant] = await db
            .select()
            .from(productVariants)
            .where(eq(productVariants.id, variantId))
            .limit(1);

        if (!variant) return { success: false, error: 'Variant not found' };

        const [updated] = await db
            .update(productVariants)
            .set({
                name: data.name ?? variant.name,
                isRequired: data.isRequired ?? variant.isRequired,
                isDefault: data.isDefault ?? variant.isDefault,
                updatedAt: new Date(),
            })
            .where(eq(productVariants.id, variantId))
            .returning();

        return { success: true, data: updated };
    }

    async removeVariant(variantId: string) {
        const [variant] = await db
            .select()
            .from(productVariants)
            .where(eq(productVariants.id, variantId))
            .limit(1);

        if (!variant) return { success: false, error: 'Variant not found' };

        await db.delete(productVariants).where(eq(productVariants.id, variantId));
        await this.recalcTotalStock(variant.productId);

        return { success: true, message: 'Variant deleted' };
    }

    // ──────────────────────────────────────────────
    // VARIANTS OPTIONS — CRUD
    // ──────────────────────────────────────────────

    async createOption(variantId: string, data: VariantOptionInput) {
        const [variant] = await db
            .select()
            .from(productVariants)
            .where(eq(productVariants.id, variantId))
            .limit(1);

        if (!variant) return { success: false, error: 'Variant not found' };

        const [option] = await db.insert(productVariantOptions).values({
            variantId,
            value: data.value,
            priceModifier: data.priceModifier ?? 0,
            stock: data.stock ?? 0,
            showStock: data.showStock ?? data.stock ?? 0,
            order: data.order ?? 0,
        }).returning();

        await this.recalcTotalStock(variant.productId);

        return { success: true, data: option };
    }

    async updateOption(optionId: string, data: Partial<VariantOptionInput>) {
        const [option] = await db
            .select()
            .from(productVariantOptions)
            .where(eq(productVariantOptions.id, optionId))
            .limit(1);

        if (!option) return { success: false, error: 'Option not found' };

        const [updated] = await db
            .update(productVariantOptions)
            .set({
                value: data.value ?? option.value,
                priceModifier: data.priceModifier ?? option.priceModifier,
                stock: data.stock ?? option.stock,
                showStock: data.showStock ?? option.showStock,
                order: data.order ?? option.order,
                updatedAt: new Date(),
            })
            .where(eq(productVariantOptions.id, optionId))
            .returning();

        await this.recalcByVariantId(option.variantId);

        return { success: true, data: updated };
    }

    async removeOption(optionId: string) {
        const [option] = await db
            .select()
            .from(productVariantOptions)
            .where(eq(productVariantOptions.id, optionId))
            .limit(1);

        if (!option) return { success: false, error: 'Option not found' };

        await db.delete(productVariantOptions).where(eq(productVariantOptions.id, optionId));
        await this.recalcByVariantId(option.variantId);

        return { success: true, message: 'Option deleted' };
    }

    // ──────────────────────────────────────────────
    // IMAGES / FEATURES
    // ──────────────────────────────────────────────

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

    // ──────────────────────────────────────────────
    // GET VARIANTS
    // ──────────────────────────────────────────────

    async getVariants(productId: string, projectId: string) {
        const [product] = await db
            .select()
            .from(products)
            .where(and(eq(products.id, productId), eq(products.projectId, projectId)))
            .limit(1);

        if (!product) return { success: false, error: 'Product not found' };

        const variants = await db
            .select()
            .from(productVariants)
            .where(eq(productVariants.productId, productId))
            .orderBy(desc(productVariants.isDefault), productVariants.createdAt);

        const variantsWithOptions = await Promise.all(
            variants.map(async (variant) => {
                const options = await db
                    .select()
                    .from(productVariantOptions)
                    .where(eq(productVariantOptions.variantId, variant.id))
                    .orderBy(productVariantOptions.order);
                return { ...variant, options };
            })
        );

        return { success: true, data: variantsWithOptions };
    }
}