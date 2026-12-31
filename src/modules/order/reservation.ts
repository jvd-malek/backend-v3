import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { orders, users } from '../../db/schema/index.js';
import { RESERVATION_MINUTES } from '../../shared/reservation.js';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Line = {targetId:string; targetType:string; quantity:number; variantOptions?:string[]};
type Checkout = {id:string; checkoutKey:string|null; checkoutUrl:string|null; reservationExpiresAt:Date|null};

export const deadline = sql`clock_timestamp() + make_interval(mins => ${RESERVATION_MINUTES}::int)`;

export function checkoutKey(items:Line[], body:Record<string,unknown>) {
  const lines = items.map(i => JSON.stringify([i.targetType,i.targetId,i.quantity,i.variantOptions ?? []])).sort();
  const fields = ['paymentMethod','couponCode','notes','addressId','useAccountAddress','address','postalCode','city','province'];
  return createHash('sha256').update(JSON.stringify([lines,...fields.map(k=>body[k] ?? null)])).digest('hex');
}

export async function activeCheckout(userId:string, tx?:Tx) {
  if (tx) await tx.select({id:users.id}).from(users).where(eq(users.id,userId)).for('update');
  const [row] = await (tx ?? db).select({
    id:orders.id, checkoutKey:orders.checkoutKey, checkoutUrl:orders.checkoutUrl,
    reservationExpiresAt:orders.reservationExpiresAt,
  }).from(orders).where(and(eq(orders.userId,userId),eq(orders.status,'pending'),
    sql`${orders.reservationExpiresAt} IS NOT NULL`));
  return row;
}

export function resume(row:Checkout,key:string) {
  if (row.reservationExpiresAt && row.reservationExpiresAt.getTime() <= Date.now())
    return {success:false,error:'مهلت رزرو پایان یافته است'};
  if (key !== row.checkoutKey || !row.checkoutUrl) return {
    success:false, orderId:row.id, reservationExpiresAt:row.reservationExpiresAt,
    error:key === row.checkoutKey ? 'لینک پرداخت در حال آماده‌سازی است' : 'یک سفارش در انتظار پرداخت دارید',
  };
  return {success:true, data:{orderId:row.id,paymentURL:row.checkoutUrl,
    reservationExpiresAt:row.reservationExpiresAt},message:'Resume checkout'};
}

export class StockConflict extends Error {}

export async function reserve(tx:Tx, lines:(Line & {sku?:number; unitPrice:number})[]) {
  const physical = lines.filter(i=>i.targetType==='product');
  if (!physical.length) return;
  const values = physical.map(i=>sql`(${i.targetId}::uuid,${i.sku}::int,${i.quantity}::int,${i.unitPrice}::bigint)`);
  const changed = await tx.execute(sql`
    WITH requested(product_id,sku,qty,price) AS (VALUES ${sql.join(values,sql`,`)}),
    locked AS MATERIALIZED (
      SELECT o.id,r.qty FROM requested r
      JOIN product_variant_options o ON o.sku=r.sku
      JOIN product_variants v ON v.id=o.variant_id AND v.product_id=r.product_id
      JOIN products p ON p.id=v.product_id
      WHERE p.status='active' AND o.price=r.price AND r.qty>0 AND o.show_stock>=r.qty
      ORDER BY r.product_id,r.sku FOR UPDATE OF o
    )
    UPDATE product_variant_options o SET show_stock=o.show_stock-l.qty,
      reserved_stock=o.reserved_stock+l.qty, updated_at=now()
    FROM locked l WHERE o.id=l.id AND o.show_stock>=l.qty RETURNING o.id`);
  if (changed.length!==physical.length) throw new StockConflict('قیمت یا موجودی کالا تغییر کرده است');
}

// Database time is authoritative. Each batch locks only the orders it processes.
export async function expireReservations() {
  const rows = await db.execute(sql`
    WITH due AS (
      SELECT id FROM orders WHERE status='pending' AND reservation_expires_at <= now()
      ORDER BY reservation_expires_at LIMIT 100 FOR UPDATE SKIP LOCKED
    )
    UPDATE orders SET status='cancelled',payment_status='cancelled',updated_at=now()
    FROM due WHERE orders.id=due.id RETURNING orders.id`);
  return rows.length;
}
