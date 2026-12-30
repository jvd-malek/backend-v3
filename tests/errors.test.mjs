import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { buildApp } from '../dist/app.js';
import { OrderController } from '../dist/modules/order/order.controller.js';

test('validation, HTTP errors and logging', async t => {
  const app = await buildApp({
    host: '127.0.0.1', port: 0, production: true, uploadsPath: process.cwd() + '/uploads',
    cookieSecret: randomUUID(), jwtSecret: randomUUID(), jwtExpiresIn: '1h',
  });
  t.after(() => app.close());
  app.get('/test-error', async () => { throw new Error('private detail'); });
  app.get('/test-limit', async () => { throw Object.assign(new Error('private detail'), { statusCode: 429 }); });
  const item = { targetId: randomUUID(), targetType: 'product', quantity: 1 };
  const order = { paymentMethod: 'zarinpal', items: [item] };
  for (const [method,url,payload] of [
    ['POST','/api/cart/items',{...item,quantity:0}],
    ['POST','/api/cart/merge',{items:[{...item,quantity:-2}]}],
    ['PATCH','/api/cart/items/'+randomUUID(),{quantity:1.5}],
    ['DELETE','/api/cart/items/bad'],
    ['DELETE','/api/cart/products/bad'],
    ['GET','/api/orders/my?limit=101'],
    ['GET','/api/orders/?page=0'],
    ['GET','/api/orders/bad'],
    ['PATCH','/api/orders/'+randomUUID()+'/status',{status:'unknown'}],
    ['POST','/api/orders/',{...order,items:[]}],
    ['POST','/api/orders/',{...order,paymentMethod:'unknown'}],
    ['POST','/api/orders/',{...order,items:[{...item,quantity:-1}]}],
  ]) {
    const res = await app.inject({method,url,payload});
    assert.equal(res.statusCode,400,url);
    assert.equal(res.json().code,'VALIDATION_ERROR',url);
  }
  // Valid input reaches the project hook without a database query.
  for (const payload of [order,{paymentMethod:'torobpay',fromCart:true}]) {
    const res = await app.inject({method:'POST',url:'/api/orders/',payload});
    assert.match(res.json().message,/Project-Slug/);
  }
  for (const [path,status] of [['test-error',500],['test-limit',429],['unknown',404]]) {
    const res = await app.inject('/'+path+'?token=SECRET_QUERY');
    assert.equal(res.statusCode,status);
    assert.ok(res.json().requestId);
    assert.doesNotMatch(res.body,/private detail|SECRET_QUERY/);
  }
});

test('manual payment requires admin role', async () => {
  const controller = new OrderController({ create: () => assert.fail('unexpected order') });
  const reply = {code(status){this.status=status;return this},send(){}};
  await controller.create({user:{role:'user'},body:{paymentMethod:'manual'}},reply);
  assert.equal(reply.status,403);
});
