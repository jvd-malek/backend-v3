import { Type, type Static } from '@sinclair/typebox';
import { and, desc, eq, getTableColumns } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { db } from '../../db/index.js';
import { users, userAddresses as addresses, cities, provinces } from '../../db/schema/index.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';
import { digits, mobile } from '../../shared/identity.js';

const id = Type.String({ format: 'uuid' });
const params = Type.Object({ id });
const label = (maxLength: number) => Type.String({ pattern: '\\S', maxLength });
const body = Type.Object({
  cityId: id, recipientName: label(255), recipientPhone: label(20),
  title: label(80), address: label(1500),
  postalCode: Type.String({ pattern: '^[0-9۰-۹٠-٩]{10}$' }),
  isDefault: Type.Optional(Type.Boolean()),
}, { additionalProperties: false });
type Address = Static<typeof body>;
type Params = Static<typeof params>;

function addressQuery(userId: string, filter?: ReturnType<typeof eq>) {
  return db.select({ ...getTableColumns(addresses), city: cities.name,
    province: provinces.name, provinceId: provinces.id })
    .from(addresses).innerJoin(cities, eq(cities.id, addresses.cityId))
    .innerJoin(provinces, eq(provinces.id, cities.provinceId))
    .where(and(eq(addresses.userId, userId), filter))
    .orderBy(desc(addresses.isDefault), addresses.createdAt, addresses.id);
}

export async function shippingAddress(userId: string, addressId?: string) {
  const [row] = await addressQuery(userId, addressId
    ? eq(addresses.id, addressId) : eq(addresses.isDefault, true)).limit(1);
  if (!row) return null;
  const { address, postalCode, city, province, recipientName, recipientPhone } = row;
  return { address, postalCode, city, province, recipientName, recipientPhone };
}

function fail(statusCode: number): never {
  throw Object.assign(new Error('Address request failed'), { statusCode });
}

type Change = { action: 'add'; data: Address } | { action: 'edit'; id: string; data: Partial<Address> }
  | { action: 'delete'; id: string };

async function changeAddress(userId: string, change: Change) {
  return db.transaction(async tx => {
    // Serialize changes even when the address book is empty.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
    const owner = eq(addresses.userId, userId);
    const [current] = await tx.select({ id: addresses.id }).from(addresses)
      .where(owner).orderBy(desc(addresses.isDefault), addresses.createdAt, addresses.id).limit(1);
    if (change.action === 'delete') {
      const [removed] = await tx.delete(addresses).where(and(owner, eq(addresses.id, change.id))).returning();
      if (!removed) fail(404);
      if (removed.isDefault) {
        const [next] = await tx.select({ id: addresses.id }).from(addresses).where(owner)
          .orderBy(addresses.createdAt, addresses.id).limit(1);
        if (next) await tx.update(addresses).set({ isDefault: true }).where(eq(addresses.id, next.id));
      }
      return { success: true };
    }
    const data = change.data;
    if (data.cityId) {
      const [city] = await tx.select({ id: cities.id }).from(cities).where(eq(cities.id, data.cityId));
      if (!city) fail(400);
    }
    if (data.recipientPhone) data.recipientPhone = mobile(data.recipientPhone);
    if (data.postalCode) data.postalCode = digits(data.postalCode);
    if (data.isDefault && current) {
      await tx.update(addresses).set({ isDefault: false }).where(eq(addresses.id, current.id));
    }
    if (change.action === 'add') {
      const [row] = await tx.insert(addresses).values({ ...change.data, userId,
        isDefault: !current || !!data.isDefault }).returning();
      return { success: true, data: row };
    }
    if (!Object.keys(data).length) fail(400);
    const [row] = await tx.update(addresses).set({ ...data,
      isDefault: current?.id === change.id || !!data.isDefault })
      .where(and(owner, eq(addresses.id, change.id))).returning();
    if (!row) fail(404);
    return { success: true, data: row };
  });
}

export async function addressRoutes(app: FastifyInstance) {
  app.get('/provinces', async () => ({ success: true, data: await db.select().from(provinces).orderBy(provinces.name) }));
  app.get<{ Params: Params }>('/provinces/:id/cities', { schema: { params } }, async req => ({
    success: true, data: await db.select().from(cities).where(eq(cities.provinceId, req.params.id)).orderBy(cities.name),
  }));
  const place = Type.Object({ name: label(100) });
  const manage = { preHandler: [verifyJWT, isAdmin] };
  app.post<{ Body: Static<typeof place> }>('/provinces', { ...manage, schema: { body: place } }, async req => {
    const [row] = await db.insert(provinces).values({ name: req.body.name.trim() }).onConflictDoNothing().returning();
    return { success: true, data: row ?? fail(409) };
  });
  app.post<{ Body: Static<typeof place>; Params: Params }>('/provinces/:id/cities',
    { ...manage, schema: { params, body: place } }, async req => {
      const [parent] = await db.select().from(provinces).where(eq(provinces.id, req.params.id));
      if (!parent) fail(404);
      const [row] = await db.insert(cities).values({ name: req.body.name.trim(), provinceId: parent.id })
        .onConflictDoNothing().returning();
      return { success: true, data: row ?? fail(409) };
    });
  const preHandler = [verifyJWT];
  app.get('/addresses', { preHandler }, async req => ({ success: true, data: await addressQuery(req.user.id) }));
  app.post<{ Body: Address }>('/addresses', { preHandler, schema: { body } },
    req => changeAddress(req.user.id, { action: 'add', data: req.body }));
  app.patch<{ Params: Params; Body: Partial<Address> }>('/addresses/:id',
    { preHandler, schema: { params, body: Type.Partial(body, { additionalProperties: false }) } },
    req => changeAddress(req.user.id, { action: 'edit', id: req.params.id, data: req.body }));
  app.delete<{ Params: Params }>('/addresses/:id', { preHandler, schema: { params } },
    req => changeAddress(req.user.id, { action: 'delete', id: req.params.id }));
}
