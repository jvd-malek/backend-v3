import { db } from '../../db/index.js';
import { categories, courses, articles, products } from '../../db/schema/index.js';
import { eq } from 'drizzle-orm';

interface CategoryTree extends Record<string, any> {
    id: string;
    name: string;
    slug: string;
    parentId: string | null;
    order: number;
    children: CategoryTree[];
}

export class CategoryService {
    async getTree() {
        const allCategories = await db
            .select()
            .from(categories)
            .where(eq(categories.isActive, true))
            .orderBy(categories.order);

        const buildTree = (parentId: string | null): CategoryTree[] => {
            return allCategories
                .filter((c) => c.parentId === parentId)
                .map((c) => ({
                    ...c,
                    order: c.order ?? 0,
                    children: buildTree(c.id),
                }));
        };

        return { success: true, data: buildTree(null) };
    }

    async getById(id: string) {
        const [cat] = await db
            .select()
            .from(categories)
            .where(eq(categories.id, id))
            .limit(1);

        if (!cat) return { success: false, error: 'Category not found' };

        const breadcrumb: Array<{ id: string; name: string; slug: string }> = [];
        let current: typeof cat | undefined = cat;
        while (current) {
            breadcrumb.unshift({ id: current.id, name: current.name, slug: current.slug });
            if (current.parentId) {
                const [parent] = await db
                    .select()
                    .from(categories)
                    .where(eq(categories.id, current.parentId))
                    .limit(1);
                current = parent;
                if (!current) break;
            } else {
                break;
            }
        }

        return { success: true, data: { ...cat, breadcrumb } };
    }

    async create(data: { name: string; slug: string; parentId?: string; order?: number }) {
        if (data.parentId) {
            const [parent] = await db
                .select()
                .from(categories)
                .where(eq(categories.id, data.parentId))
                .limit(1);
            if (!parent) return { success: false, error: 'Parent category not found' };
        }

        const [created] = await db
            .insert(categories)
            .values({
                name: data.name,
                slug: data.slug,
                parentId: data.parentId || null,
                order: data.order || 0,
            })
            .returning();

        return { success: true, data: created };
    }

    async update(id: string, data: Partial<{ name: string; slug: string; parentId: string | null; order: number; isActive: boolean }>) {
        if (data.parentId) {
            const [parent] = await db
                .select()
                .from(categories)
                .where(eq(categories.id, data.parentId))
                .limit(1);
            if (!parent) return { success: false, error: 'Parent category not found' };
        }

        const [updated] = await db
            .update(categories)
            .set({ ...data, updatedAt: new Date() })
            .where(eq(categories.id, id))
            .returning();

        if (!updated) return { success: false, error: 'Category not found' };
        return { success: true, data: updated };
    }

    async remove(id: string) {
        const children = await db
            .select({ id: categories.id })
            .from(categories)
            .where(eq(categories.parentId, id))
            .limit(1);

        if (children.length > 0) {
            return { success: false, error: 'Cannot delete category with subcategories' };
        }

        const linkedCourses = await db
            .select({ id: courses.id })
            .from(courses)
            .where(eq(courses.categoryId, id))
            .limit(1);

        if (linkedCourses.length > 0) {
            return { success: false, error: 'Cannot delete category with linked courses' };
        }

        const linkedArticles = await db
            .select({ id: articles.id })
            .from(articles)
            .where(eq(articles.categoryId, id))
            .limit(1);

        if (linkedArticles.length > 0) {
            return { success: false, error: 'Cannot delete category with linked articles' };
        }

        const linkedProducts = await db
            .select({ id: products.id })
            .from(products)
            .where(eq(products.categoryId, id))
            .limit(1);

        if (linkedProducts.length > 0) {
            return { success: false, error: 'Cannot delete category with linked products' };
        }

        const [deleted] = await db
            .delete(categories)
            .where(eq(categories.id, id))
            .returning();

        if (!deleted) return { success: false, error: 'Category not found' };
        return { success: true, message: 'Category deleted' };
    }
}