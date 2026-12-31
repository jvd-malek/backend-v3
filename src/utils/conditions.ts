import { sql, type SQL } from "drizzle-orm";
import { products, courses, workshops } from "../db/schema/index.js";

// ──────────────────────────────────────────────
// تخفیف‌دار
// ──────────────────────────────────────────────

export const buildDiscountCondition = (table: typeof products | typeof courses | typeof workshops): SQL => {
    return sql`(${table.discountPercent} IS NOT NULL AND ${table.discountPercent} > 0 AND (${table.discountExpiresAt} IS NULL OR ${table.discountExpiresAt} > NOW()))`;
};

// ──────────────────────────────────────────────
// فقط موجود (برای محصولات) — 🆕 آپدیت شد
// ──────────────────────────────────────────────

export const buildInStockCondition = (): SQL => {
    return sql`${products.status} = 'active' AND ${products.totalShowStock} > 0 AND ${products.totalStock} > 0`;
};

// ──────────────────────────────────────────────
// بازه قیمت
// ──────────────────────────────────────────────

export const buildPriceRangeCondition = (
    table: typeof products | typeof courses | typeof workshops,
    minPrice?: number,
    maxPrice?: number
): SQL[] => {
    const conditions: SQL[] = [];

    if (minPrice !== undefined) {
        conditions.push(sql`${table.price} >= ${minPrice}`);
    }
    if (maxPrice !== undefined) {
        conditions.push(sql`${table.price} <= ${maxPrice}`);
    }

    return conditions;
};

// ──────────────────────────────────────────────
// سطح (برای دوره و ورکشاپ)
// ──────────────────────────────────────────────

export const buildLevelCondition = (level?: string): SQL | undefined => {
    if (!level) return undefined;
    return sql`${courses.level} = ${level}`;
};

// ──────────────────────────────────────────────
// ترکیب شرط‌ها
// ──────────────────────────────────────────────

export const combineConditions = (...conditions: (SQL | undefined)[]): SQL | undefined => {
    const validConditions = conditions.filter((c): c is SQL => c !== undefined);
    if (validConditions.length === 0) return undefined;
    if (validConditions.length === 1) return validConditions[0];
    return sql`${validConditions.join(' AND ')}`;
};