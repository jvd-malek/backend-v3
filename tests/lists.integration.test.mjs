import test from 'node:test';
import assert from 'node:assert/strict';

test('list filters, stock visibility, tied sorts and grouped results', { skip: process.env.TEST_ACCOUNTS !== '1' }, async t => {
  const url = new URL(process.env.DATABASE_URL);
  assert.equal(url.hostname,'127.0.0.1');
  assert.match(url.pathname,/^\/ney_test_[a-f0-9]{32}$/);
  const { buildApp } = await import('../dist/app.js');
  const { db, closeDatabase } = await import('../dist/db/index.js');
  const { products, categories, users, articles, workshops, orders, productVariants, productVariantOptions } =
    await import('../dist/db/schema/index.js');
  const app = await buildApp();
  t.after(async () => { await app.close(); await closeDatabase(); });
  const [admin, suspended] = await db.insert(users).values([
    { phone:'09120000004', role:'admin' },{ phone:'09120000005',status:'suspended' }
  ]).returning();
  const token = app.jwt.sign({id:admin.id, phone:admin.phone, role:admin.role});
  const get = async (path, auth=false) => {
    const res = await app.inject({url:'/api/'+path,headers:auth ? {authorization:'Bearer '+token} : {}});
    assert.equal(res.statusCode,200,path);
    return res.json();
  };
  const [root,other] = await db.insert(categories).values([{name:'root',slug:'root'},{name:'other',slug:'other'}]).returning();
  const [leaf] = await db.insert(categories).values({name:'leaf',slug:'leaf',parentId:root.id}).returning();
  const base = {title:'marker53',description:'demo',categoryId:leaf.id};
  const items = await db.insert(products).values(['a','b','c','d'].map((slug,i)=>({
    ...base,slug,price:200,totalStock:8,totalShowStock:i===2?0:1,status:i===3?'inactive':'active',
  }))).returning();
  const [variant] = await db.insert(productVariants).values({productId:items[0].id,name:'color'}).returning();
  await db.insert(productVariantOptions).values({variantId:variant.id,value:'red',price:200,stock:8,showStock:1});
  await db.insert(articles).values({...base,slug:'demo53',authorId:admin.id,isPublished:true,readTime:4});
  await db.insert(workshops).values({...base,title:'Workshop',slug:'work53',instructorId:admin.id,
    isPublished:true,startDate:new Date(),endDate:new Date(Date.now()+3600000)});
  const query = 'products/?inStock=true&sort=price_asc&limit=1&category='+root.id;
  const first = await get(query);
  const second = await get(query+'&page=2');
  assert.equal(first.meta.total,2);
  assert.deepEqual([first.data[0].id,second.data[0].id],items.slice(0,2).map(p=>p.id).sort());
  const detail = (await get('products/slug/a')).data;
  assert.ok(!('stock' in detail.variants[0].options[0]) && !('totalStock' in detail));
  assert.equal((await get('products/slug/a',true)).data.totalStock,8);
  assert.equal((await get('products/?status=inactive',true)).meta.total,1);
  assert.equal((await get('articles/?minReadTime=4&category='+root.id)).meta.total,1);
  assert.equal((await get('workshops/?category='+other.id)).meta.total,0);
  assert.equal((await get('workshops/?category='+root.id)).meta.total,1);
  assert.equal((await get('courses/?category='+root.id)).meta.total,0);
  assert.equal((await get('search/suggest?q=marker53')).data.products.length,3);
  assert.equal((await get('search/suggest')).data.products.some(p => p.slug === 'd'),false);
  const search = await get('search/?q=marker53&limit=1');
  assert.equal(search.meta.total,4);
  assert.equal(search.meta.totalPages,3);
  assert.equal((await get('users/?status=suspended&search=۰۹۱۲۰۰۰۰۰۰۵',true)).data[0].id,suspended.id);
  await db.insert(orders).values({userId:admin.id,totalPrice:10,finalPrice:10,paymentMethod:'manual',status:'paid'});
  assert.equal((await get('orders/my?status=pending',true)).meta.total,0);
  assert.equal((await get('orders/my?status=paid',true)).meta.total,1);
});
