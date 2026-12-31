import test from 'node:test';
import assert from 'node:assert/strict';
import { mobile, normalizeEmail } from '../dist/shared/identity.js';

test('canonical Iranian mobile and email', () => {
  for (const input of ['۰۹۱۲۳۴۵۶۷۸۹','٠٩١٢٣٤٥٦٧٨٩','00989123456789','+989123456789']) {
    assert.equal(mobile(input), '09123456789');
  }
  assert.throws(() => mobile('02112345678'));
  assert.equal(normalizeEmail(' Test@Example.org '), 'test@example.org');
});

// Use an empty, migrated disposable database. This test creates rows.
test('accounts, instructor visibility, address ownership and order history',
  { skip: process.env.TEST_ACCOUNTS !== '1' }, async t => {
    assert.match(process.env.DATABASE_URL, /^postgres:\/\/\w+@127\.0\.0\.1:\d+\/accounts_test$/);
    const { buildApp } = await import('../dist/app.js');
    const { db, closeDatabase } = await import('../dist/db/index.js');
    const { users, orders, categories, products, otps } = await import('../dist/db/schema/index.js');
    const { eq } = await import('drizzle-orm');
    const app = await buildApp();
    t.after(async () => { await app.close(); await closeDatabase(); });
    const call = async (token, method, path, payload, status = 200) => {
      const r = await app.inject({ method, url: '/api/' + path, payload,
        headers: token ? { authorization: 'Bearer ' + token } : {} });
      assert.equal(r.statusCode, status, path + ' ' + (r.statusCode === status ? '' : r.body.slice(0,150)));
      return r.json().data;
    };
    const [admin] = await db.insert(users).values({ phone: '09120000001', role: 'admin' }).returning();
    const root = app.jwt.sign({ id: admin.id, role: admin.role, phone: admin.phone });
    const phone = '09120000002';
    await db.insert(otps).values({ phone, code: '123456', expiresAt: new Date(Date.now()+60000) });
    const { user, token } = await call(null,'POST','auth/verify-otp',{ phone: '+989120000002', code: '123456' });
    assert.equal(user.name, '');
    assert.equal(user.role, 'user');
    const account = 'users/' + user.id;
    const edited = await call(token,'PATCH',account,{ firstName: 'رضا', lastName: 'کریمی', role: 'admin', email: 'A@EXAMPLE.ORG' });
    assert.equal(edited.name,'رضا کریمی');
    assert.equal(edited.email,'a@example.org');
    assert.equal(edited.role,'user');
    await call(root,'PATCH',account+'/role',{role:'student'},400);
    await call(root,'PATCH',account+'/role',{role:'admin'});
    await call(token,'GET','auth/me',undefined,401);
    await call(root,'PATCH',account+'/role',{role:'user'});
    const profile = 'users/instructors/' + user.id + '/profile';
    await call(token,'PATCH',profile,{isPublished:true},403);
    await call(root,'PATCH',profile,{resume:'sample'});
    assert.equal((await call(null,'GET','instructors/')).length,0);
    await call(root,'PATCH',profile,{isPublished:true});
    const [teacher] = await call(null,'GET','instructors/');
    assert.equal(teacher.id,user.id);
    assert.ok(!('phone' in teacher || 'email' in teacher));
    const province = await call(root,'POST','provinces',{name:'تهران'});
    const city = await call(root,'POST','provinces/'+province.id+'/cities',{name:'تهران'});
    const body = { title:'خانه', address:'خیابان اول', recipientName:'گیرنده', cityId:city.id,
      recipientPhone: '۰۹۱۲۰۰۰۰۰۰۳', postalCode:'۰۱۲۳۴۵۶۷۸۹' };
    await Promise.all([1,2].map(() => call(token,'POST','addresses',body)));
    const rows = await call(token,'GET','addresses');
    assert.equal(rows.length,2);
    assert.equal(rows.filter(r=>r.isDefault).length,1);
    const selected = rows[1].id;
    await call(root,'PATCH','addresses/'+selected,{isDefault:true},404);
    await call(token,'PATCH','addresses/'+selected,{isDefault:true});
    const [category] = await db.insert(categories).values({name:'book',slug:'book'}).returning();
    const [product] = await db.insert(products).values({categoryId:category.id, title:'book',slug:'book',
      description:'demo',price:100000,totalStock:5,totalShowStock:5}).returning();
    const items = [{targetType:'product',targetId:product.id,quantity:1}];
    await call(root,'POST','orders/',{items,addressId:selected,paymentMethod:'manual'},400);
    await call(root,'POST','admin/orders/manual',{userId:user.id,items,addressId:selected},201);
    await call(token,'DELETE','addresses/'+selected);
    assert.equal((await call(token,'GET','addresses'))[0].isDefault,true);
    await call(root,'PATCH',account+'/status',{status:'suspended'});
    await call(token,'GET','auth/me',undefined,401);
    await call(root,'PATCH',account+'/status',{status:'active'});
    await call(token,'GET','auth/me');
    await call(root,'DELETE',account);
    await call(token,'GET','addresses',undefined,401);
    const [order] = await db.select().from(orders).where(eq(orders.userId,user.id));
    assert.equal(order.recipientPhone,'09120000003');
    assert.equal(order.postalCode,'0123456789');
    assert.equal(order.province,'تهران');
    await assert.rejects(db.delete(users).where(eq(users.id,user.id)), e => {
      const err = e.cause ?? e;
      return ['23503', '23001'].includes(err.code) && err.constraint_name === 'orders_user_id_users_id_fk';
    });
  });
