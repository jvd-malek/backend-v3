import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import { buildApp } from '../dist/app.js';
import { db, closeDatabase } from '../dist/db/index.js';
import { products, categories } from '../dist/db/schema/index.js';
import { buildSearchWithRank } from '../dist/utils/search.js';

const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname,'127.0.0.1');
assert.match(url.pathname,/^\/ney_test_[a-f0-9]{32}$/);
assert.equal(process.env.TEST_ACCOUNTS,'1');
const app = await buildApp();
let queries = 0, client = 0;
db.$client.options.debug = () => { queries++; };
async function measure(size, route, concurrency, phrase) {
  const request = async () => {
    const start = performance.now();
    const res = await app.inject({remoteAddress:"192.0.2."+ ((++client % 250 + 1)),url:route+encodeURIComponent(phrase)});
    const elapsed = performance.now()-start;
    assert.equal(res.statusCode,200);
    const { data } = res.json();
    const first = (data.products ?? data)[0];
    assert.ok(first?.title.includes(phrase === 'کتاب' ? phrase : 'مرکب امیران آبی'));
    return elapsed;
  };
  await request();
  queries = 0;
  const times = [];
  for (let i=0;i<20;i+=concurrency)
    times.push(...await Promise.all(Array.from({length:concurrency},request)));
  times.sort((a,b)=>a-b);
  console.log('BENCH',JSON.stringify({size,route,phrase,concurrency,
    meanMs:+(times.reduce((a,b)=>a+b)/times.length).toFixed(2),p95Ms:+times[18].toFixed(2),
    sqlPerRequest:queries/times.length,nodeRssMiB:Math.round(process.memoryUsage.rss()/1048576)}));
}
try {
  const [cat] = await db.insert(categories).values({name:'هنر',slug:'art'}).returning();
  let previous = 0;
  for (const size of [1000,10000,100000]) {
    await db.execute(sql`INSERT INTO products(title,slug,description,category_id,price,total_stock,total_show_stock,status)
      SELECT (CASE WHEN i%1000=0 THEN 'مرکب امیران آبی' WHEN i%100=1 THEN 'مرکب زرد'
        WHEN i%100=2 THEN 'قلم آبی' WHEN i%10=3 THEN 'کتاب' ELSE 'قلم نی' END) || ' ' || i,
        'bench-'||i,'لوازم خوشنویسی',${cat.id},1000+i,5,1,'active'
        FROM generate_series(${previous+1}::int,${size}::int) i`);
    await db.execute(sql`WITH inserted AS (
      INSERT INTO product_variants(product_id,name,is_default)
      SELECT id,'default',true FROM products WHERE price > ${previous + 1000}
      RETURNING id,product_id)
      INSERT INTO product_variant_options(variant_id,value,price,weight_grams,stock,show_stock)
      SELECT i.id,'default',p.price,50,5,1 FROM inserted i JOIN products p ON p.id=i.product_id`);
    await db.execute(sql`ANALYZE product_variants`);
    await db.execute(sql`ANALYZE product_variant_options`);
    previous = size;
    await db.execute(sql`VACUUM ANALYZE products`);
    const {where,rank} = buildSearchWithRank('مرکب آبی',products);
    const plan = await db.execute(sql`EXPLAIN (ANALYZE,FORMAT JSON) SELECT id FROM products WHERE ${where}
      ORDER BY ${rank} DESC LIMIT 10`);
    console.log('PLAN',size,[...new Set(Array.from(JSON.stringify(plan).matchAll(/"Index Name":"([^"]+)"/g),m=>m[1]))].join(','));
    await measure(size,'/api/products/?limit=10&search=',1,'مرکب آبی');
    await measure(size,'/api/search/?limit=10&type=products&q=',4,'مرکب آبی');
    await measure(size,'/api/products/?limit=10&search=',1,'کتاب');
    await measure(size,'/api/products/?limit=10&minPrice=1500&inStock=true&search=',1,'مرکب آبی');
  }
} finally {
  await app.close();
  await closeDatabase();
}
