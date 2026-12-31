import test from 'node:test';
import assert from 'node:assert/strict';

test('Persian ranking, explicit sorting and click attribution', { skip: process.env.TEST_ACCOUNTS !== '1' }, async t => {
  const url = new URL(process.env.DATABASE_URL);
  assert.equal(url.hostname,'127.0.0.1');
  assert.match(url.pathname,/^\/ney_test_[a-f0-9]{32}$/);
  const { buildApp } = await import('../dist/app.js');
  const { db, closeDatabase } = await import('../dist/db/index.js');
  const { products, categories } =
    await import('../dist/db/schema/index.js');
  const app = await buildApp();
  t.after(async () => { await app.close(); await closeDatabase(); });
  const [cat] = await db.insert(categories).values({name:'هنر',slug:'persian'}).returning();
  const items = await db.insert(products).values(['مرکب امیران آبی','مرکب زرد','قلم آبی','کتاب'].map((title,i)=>({
    title,description:'هنری',slug:'persian-'+i,categoryId:cat.id,price:400-100*i,
    totalStock:5,totalShowStock:1,status:'active',
  }))).returning();
  async function get(path,query,sort=''){
    const res = await app.inject({url:'/api/'+path+encodeURIComponent(query)+sort});
    assert.equal(res.statusCode,200);
    return res.json();
  }
  for(const path of ['products/?search=','search/?type=products&q=']){
    const result = await get(path,'مركب آبي مرکب');
    const rows = result.data.products ?? result.data;
    assert.equal(rows.length,3);
    assert.equal(rows[0].id,items[0].id);
    const sorted = await get(path,'مرکب آبی','&sort=price_asc');
    assert.deepEqual((sorted.data.products ?? sorted.data).map(p=>p.id),[2,1,0].map(i=>items[i].id));
    const click = async productId => (await app.inject({method:'POST',
      url:'/api/search/'+result.meta.searchId+'/click',payload:{productId}})).statusCode;
    assert.equal(await click(items[3].id),404);
    assert.equal(await click(items[0].id),200);
    assert.equal(await click(items[0].id),404);
  }
  assert.equal((await get('products/?search=','جوهر')).meta.total,2);
  assert.equal((await get('products/?search=','امیرانن')).data[0]?.id,items[0].id);
  assert.equal((await get('search/suggest?q=','مرکب')).meta?.searchId,undefined);
  assert.equal((await get('products/?search=','09123456789')).meta.searchId,undefined);
});
