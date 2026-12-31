import { and, eq, sql, gte, inArray } from 'drizzle-orm';
import { db } from '../db/index.js';
import { products, productVariants as groups, productVariantOptions as options } from '../db/schema/index.js';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const skuFields = {
    id: options.id, sku: options.sku, price: options.price, weightGrams: options.weightGrams,
    showStock: options.showStock, value: options.value, name: groups.name,
  };

export async function cartCatalog(ids:string[]) {
  const catalog = new Map<string, typeof rows[number]>();
  const rows = ids.length ? await db.select({product:products, sku:skuFields, simple:groups.isDefault})
    .from(products).innerJoin(groups,eq(groups.productId,products.id))
    .innerJoin(options,eq(options.variantId,groups.id))
    .where(inArray(products.id,ids)) : [];
  for (const row of rows) {
    catalog.set(row.product.id + ':' + row.sku.id,row);
    if (row.simple) catalog.set(row.product.id + ':',row);
  }
  return catalog;
}

export async function resolveSku(productId: string, ids?: string[] | null, client: Tx | typeof db = db) {
  if (ids && (!Array.isArray(ids) || ids.length > 1)) return;
  if (ids?.length && !/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(ids[0])) return;
  const [row] = await client.select(skuFields).from(options).innerJoin(groups, eq(groups.id, options.variantId))
    .where(and(eq(groups.productId, productId), ids?.length ? eq(options.id, ids[0]) : eq(groups.isDefault,true)));
  return row;
}

export async function sellSku(tx: Tx, productId: string, ids: string[] | null, quantity: number) {
  if (!Number.isSafeInteger(quantity) || quantity < 1) throw new Error('Invalid quantity');
  const sku = await resolveSku(productId, ids, tx);
  if (!sku) throw new Error('Invalid SKU');
  const [sold] = await tx.update(options).set({
    stock: sql`${options.stock} - ${quantity}`,
    showStock: sql`CASE WHEN ${options.stock} = ${quantity} THEN 0 WHEN ${options.reservedStock} > 0 THEN ${options.showStock} - ${quantity}
      ELSE greatest(1, ${options.showStock} - ${quantity}) END`,
    updatedAt: new Date(),
  }).where(and(eq(options.id,sku.id),gte(options.stock,quantity),gte(options.showStock,quantity)))
    .returning({sku:options.sku});
  if (!sold) throw new Error('Insufficient SKU stock');
  return sold.sku;
}
