import { Type } from '@sinclair/typebox';
import { orderStatusEnum } from '../db/schema/order.js';

const id = Type.String({ format: 'uuid' });
const quantity = Type.Integer({ minimum: 1, maximum: 2147483647 });
const options = Type.Optional(Type.Array(id, { uniqueItems: true, maxItems: 1 }));
const product = { targetType: Type.Literal('product'), targetId: id, variantOptions: options };
const item = Type.Object({
  ...product,
  targetType: Type.String({ enum: ['product', 'course', 'subscription', 'workshop'] }),
  quantity,
});
const status = Type.String({ enum: orderStatusEnum.enumValues });
export const cartSchema = {
  add: { body: Type.Object({ ...product, quantity: Type.Optional(quantity) }) },
  merge: { body: Type.Object({ items: Type.Array(Type.Object({ ...product, quantity })) }) },
  item: { params: Type.Object({ itemId: id }) },
  product: { params: Type.Object({ productId: id }) },
  update: { body: Type.Object({ quantity: Type.Integer({ minimum: 0, maximum: 2147483647 }) }) },
};

const pagination = Type.Object({
  page: Type.Optional(Type.String({ pattern: '^[1-9][0-9]{0,6}$' })),
  limit: Type.Optional(Type.String({ pattern: '^([1-9][0-9]?|100)$' })),
  status: Type.Optional(status),
});

export const manualOrderBody = Type.Object({
  userId: id, items: Type.Array(item, { minItems: 1 }), addressId: Type.Optional(id),
  address: Type.Optional(Type.String()), city: Type.Optional(Type.String({ maxLength: 100 })),
  province: Type.Optional(Type.String({ maxLength: 100 })), postalCode: Type.Optional(Type.String({ maxLength: 20 })),
  notes: Type.Optional(Type.String()),
});

export const orderSchema = {
  list: { querystring: pagination },
  byId: { params: Type.Object({ id }) },
  update: { body: Type.Object({ status }) },
  create: {
    body: Type.Object({
      paymentMethod: Type.String({ enum: ['zarinpal', 'torobpay', 'manual'] }),
      fromCart: Type.Optional(Type.Boolean()),
      items: Type.Optional(Type.Array(item)),
      addressId: Type.Optional(id),
      useAccountAddress: Type.Optional(Type.Boolean()),
      ...Object.fromEntries(['couponCode', 'notes', 'address', 'postalCode', 'city', 'province']
        .map(key => [key, Type.Optional(Type.String())])),
    }, {
      anyOf: [
        { type: 'object', required: ['fromCart'], properties: { fromCart: { const: true } } },
        { type: 'object', required: ['items'], properties: { items: { type: 'array', minItems: 1 } } },
      ],
    }),
  },
};
