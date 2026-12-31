import {isToman} from '../../shared/money.js';
import { catalogOrder } from '../../shared/search/ranking.js';
import { searchMeta } from '../../shared/search/log.js';
import { categoryTree } from '../../shared/category-tree.js';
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
    price: number;
    weightGrams?: number | null;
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
    price?: number;
    stock?: number;
    showStock?: number;
    weightGrams?: number;
    categoryId: string;
    condition: 'new' | 'like_new' | 'second_hand';
    status: 'active' | 'inactive' | 'out_of_stock' | 'contact_us' | 'coming_soon';
    discountPercent?: number;
    discountExpiresAt?: Date;
    thumbnail?: string;
    videoUrl?: string;
    videoTitle?: string;
    videoDescription?: string;
}

// ──────────────────────────────────────────────
// Service
// ──────────────────────────────────────────────

const validCount = (n:number) => Number.isInteger(n) && n >= 0 && n <= 2147483647;
function validSku(o: VariantOptionInput) {
    return o && typeof o.value === 'string' && !!o.value.trim() && o.value.length <= 100 &&
        isToman(o.price) && validCount(o.stock ?? 0) && validCount(o.showStock ?? 0) &&
        (o.showStock ?? 0) <= (o.stock ?? 0) &&
        (o.weightGrams == null || (validCount(o.weightGrams) && o.weightGrams > 0));
}
function skuValues(variantId:string, o:VariantOptionInput) {
    return {variantId, value:o.value.trim(), price:o.price, weightGrams:o.weightGrams,
        stock:o.stock ?? 0, showStock:o.showStock ?? Math.min(1,o.stock ?? 0), order:o.order ?? 0};
}
const invalid = (error:string) => ({success:false as const,error});
export class ProductService {

    async list(query: ProductQuery, admin = false) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const offset = (page - 1) * limit;

        const conditions: SQL[] = [];
        if (!admin) conditions.push(sql`${products.status} <> 'inactive'`);

        if (query.category) {
            const allIds = await categoryTree(query.category);
            conditions.push(inArray(products.categoryId, allIds));
        }
        if (query.condition) conditions.push(eq(products.condition, query.condition as any));
        if (query.status) conditions.push(eq(products.status, query.status as any));

        if (query.minPrice !== undefined || query.maxPrice !== undefined) {
            conditions.push(sql`EXISTS (SELECT 1 FROM product_variants v
              JOIN product_variant_options o ON o.variant_id=v.id WHERE v.product_id=${products.id}
              AND o.price BETWEEN ${query.minPrice ?? 0} AND ${query.maxPrice ?? Number.MAX_SAFE_INTEGER}
              ${query.inStock ? sql`AND o.show_stock>0` : sql.empty()})`);
        }
        if (query.hasDiscount) conditions.push(buildDiscountCondition(products));
        if (query.inStock) conditions.push(buildInStockCondition());

        if (query.minRating !== undefined) {
            conditions.push(gte(products.rating, query.minRating));
        }

        let rank: SQL | undefined;
        if (query.search && query.search.trim().length > 0) {
            const searchResult = buildSearchWithRank(query.search, products);
            if (searchResult.where) conditions.push(searchResult.where);
            rank = searchResult.rank;
        }

        const where = conditions.length > 0 ? and(...conditions) : undefined;

        const selectFields = {
            id: products.id,
            title: products.title,
            slug: products.slug,
            price: products.price,
            discountPercent: products.discountPercent,
            discountExpiresAt: products.discountExpiresAt,
            ...(admin ? { totalStock: products.totalStock } : {}),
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
                .orderBy(...catalogOrder(products, query.sort, rank)),
            db.select({ count: sql<number>`count(*)` })
                .from(products)
                .where(where),
        ]);

        const total = Number(countResult[0]?.count || 0);

        const variantsByProduct = await this.variantsFor(data.map(p => p.id), admin);

        // ── attach variants به هر محصول ──
        const dataWithVariants = data.map(p => ({
            ...p,
            variants: variantsByProduct[p.id] || [],
            hasVariants: (variantsByProduct[p.id] || []).some(v => !v.isDefault),
        }));

        return {
            success: true,
            data: dataWithVariants,
            meta: { ...await searchMeta(query.search, 'products', page, total, data.map(row => row.id)), total, page, limit, totalPages: Math.ceil(total / limit) },
        };
    }

    // ──────────────────────────────────────────────
    // GET BY ID
    // ──────────────────────────────────────────────
    private async variantsFor(ids: string[], admin: boolean) {
        type Option = Omit<typeof productVariantOptions.$inferSelect, 'stock' | 'reservedStock'> & { stock?: number; reservedStock?: number };
        type Variant = typeof productVariants.$inferSelect & { options: Option[] };
        const grouped: Record<string, Variant[]> = {};
        if (!ids.length) return grouped;
        const variants = await db.select().from(productVariants)
            .where(inArray(productVariants.productId, ids))
            .orderBy(desc(productVariants.isDefault), productVariants.createdAt, productVariants.id);
        if (!variants.length) return grouped;
        const options = await db.select().from(productVariantOptions)
            .where(inArray(productVariantOptions.variantId, variants.map(v => v.id)))
            .orderBy(productVariantOptions.order, productVariantOptions.id);
        const byVariant: Record<string, Option[]> = {};
        for (const option of options) {
            const { stock, reservedStock, ...visible } = option;
            (byVariant[option.variantId] ??= []).push(admin ? option : visible);
        }
        for (const variant of variants) {
            (grouped[variant.productId] ??= []).push({ ...variant, options: byVariant[variant.id] ?? [] });
        }
        return grouped;
    }

    async getById(id: string, admin = false) {
        return this.detail(eq(products.id, id), admin);
    }

    async getBySlug(slug: string, admin = false) {
        return this.detail(eq(products.slug, slug), admin);
    }

    private async detail(condition: SQL, admin: boolean) {
        const [product] = await db.select().from(products).where(condition).limit(1);
        if (!product || (!admin && product.status === 'inactive')) {
            return { success: false, error: 'Product not found' };
        }
        const { id, totalStock, ...visible } = product;
        const [images, features, variants] = await Promise.all([
            db.select().from(productImages).where(eq(productImages.productId, id))
                .orderBy(productImages.order, productImages.id),
            db.select().from(productFeatures).where(eq(productFeatures.productId, id))
                .orderBy(productFeatures.order, productFeatures.id),
            this.variantsFor([id], admin),
        ]);
        return { success: true, data: { id, ...visible, ...(admin ? { totalStock } : {}),
            images, features, variants: variants[id] ?? [] } };
    }

    async create(data: CreateProductData, variants?: VariantInput[]) {
        const {price,stock,showStock,weightGrams,...fields} = data;
        if (variants !== undefined && !Array.isArray(variants)) return invalid('Invalid variants');
        const group = variants?.length ? variants[0] : {
            name:'پیش‌فرض',isDefault:true,options:[{value:'پیش‌فرض',price:price ?? NaN,stock,showStock,weightGrams}]
        };
        if ((variants?.length ?? 0)>1 || typeof group?.name !== 'string' || !group.name.trim() || (group.isDefault !== undefined && typeof group.isDefault !== 'boolean') || !Array.isArray(group.options) ||
            !group.options.length || (group.isDefault && group.options.length !== 1) ||
            !group.options.every(validSku) || new Set(group.options.map(o=>o.value.trim())).size !== group.options.length)
            return invalid('Invalid SKU group, price, weight or inventory');
        try {
            const id = await db.transaction(async tx => {
                const [created] = await tx.insert(products).values({...fields,price:group.options[0].price}).returning();
                const [variant] = await tx.insert(productVariants).values({
                    productId:created.id,name:group.name.trim(),isDefault:!!group.isDefault,isRequired:!group.isDefault,
                }).returning();
                await tx.insert(productVariantOptions).values(group.options.map(o=>skuValues(variant.id,o)));
                return created.id;
            });
            return this.getById(id,true);
        } catch {
            return invalid('Product could not be created');
        }
    }

    // UPDATE (فقط فیلدهای محصول، نه variants)
    // ──────────────────────────────────────────────
    async update(id: string, data: Partial<CreateProductData>) {
        const [existing] = await db
            .select()
            .from(products)
            .where(eq(products.id, id))
            .limit(1);

        if (!existing) return { success: false, error: 'Product not found' };

        if (['price','stock','showStock','totalStock','totalShowStock','weightGrams','id','variants'].some(k=>k in data))
            return invalid('Edit price and stock through the SKU endpoint');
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
    async remove(id: string) {
        const [reserved] = await db.select({id:productVariants.id}).from(productVariants)
            .innerJoin(productVariantOptions,eq(productVariants.id,productVariantOptions.variantId))
            .where(and(eq(productVariants.productId,id),gte(productVariantOptions.reservedStock,1))).limit(1);
        if (reserved) return invalid('Product has active reservations');
        const [deleted] = await db
            .delete(products)
            .where(eq(products.id, id))
            .returning();

        if (!deleted) return { success: false, error: 'Product not found' };
        return { success: true, message: 'Product deleted' };
    }

    // ──────────────────────────────────────────────
    // VARIANTS — CRUD
    // ──────────────────────────────────────────────

    async createVariant(_productId:string, _data:VariantInput) {
        return invalid('A product has one group. Edit its existing group.');
    }

    async updateVariant(variantId:string, data:Partial<VariantInput>) {
        if (typeof data.name !== 'string' || !data.name.trim() || data.name.length>100 || data.options || data.isDefault !== undefined)
            return invalid('Only group name can be changed');
        const [row] = await db.update(productVariants).set({name:data.name.trim(),updatedAt:new Date()})
            .where(eq(productVariants.id,variantId)).returning();
        return row ? {success:true,data:row} : invalid('Variant not found');
    }

    async removeVariant(_variantId:string) {
        return invalid('A product must retain its SKU group');
    }

    async createOption(variantId:string, data:VariantOptionInput) {
        if (!validSku(data)) return invalid('Invalid SKU');
        return db.transaction(async tx=>{
            const [group] = await tx.select().from(productVariants).where(eq(productVariants.id,variantId)).for('update');
            if (!group || group.isDefault) return invalid('Expected a selectable group');
            const [row] = await tx.insert(productVariantOptions).values(skuValues(variantId,data))
                .onConflictDoNothing().returning();
            return row ? {success:true,data:row} : invalid('Duplicate SKU value');
        });
    }

    async updateOption(optionId:string, data:Partial<VariantOptionInput>) {
        return db.transaction(async tx=>{
            const [old] = await tx.select().from(productVariantOptions).where(eq(productVariantOptions.id,optionId)).for('update');
            if (!old) return invalid('SKU not found');
            const input = {...old,...data};
            if (old.reservedStock && (data.stock !== undefined || data.showStock !== undefined || data.value !== undefined)) return invalid('SKU has active reservations');
            if (!validSku(input) || 'priceModifier' in data || 'sku' in data) return invalid('Invalid SKU');
            if (input.value.trim() !== old.value) {
                const [taken] = await tx.select({id:productVariantOptions.id}).from(productVariantOptions)
                    .where(and(eq(productVariantOptions.variantId,old.variantId),eq(productVariantOptions.value,input.value.trim())));
                if (taken) return invalid('Duplicate SKU value');
            }
            const [row] = await tx.update(productVariantOptions).set({...skuValues(old.variantId,input),updatedAt:new Date()})
                .where(eq(productVariantOptions.id,optionId)).returning();
            return {success:true,data:row};
        });
    }

    async removeOption(optionId:string) {
        return db.transaction(async tx=>{
            const [group] = await tx.select({id:productVariants.id,reserved:productVariantOptions.reservedStock}).from(productVariants)
                .innerJoin(productVariantOptions,eq(productVariants.id,productVariantOptions.variantId))
                .where(eq(productVariantOptions.id,optionId)).for('update',{of:productVariants});
            if (!group) return invalid('SKU not found');
            if (group.reserved) return invalid('SKU has active reservations');
            const rows = await tx.select({id:productVariantOptions.id}).from(productVariantOptions)
                .where(eq(productVariantOptions.variantId,group.id)).limit(2);
            if (rows.length<2) return invalid('Cannot remove the last SKU');
            await tx.delete(productVariantOptions).where(eq(productVariantOptions.id,optionId));
            return {success:true,message:'SKU deleted'};
        });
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

    async getVariants(productId: string, admin = false) {
        const [product] = await db.select({ status: products.status }).from(products)
            .where(eq(products.id, productId)).limit(1);
        if (!product || (!admin && product.status === 'inactive')) {
            return { success: false, error: 'Product not found' };
        }
        const grouped = await this.variantsFor([productId], admin);
        return { success: true, data: grouped[productId] ?? [] };
    }
}
