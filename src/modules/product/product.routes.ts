import {Type} from '@sinclair/typebox';
import { listQueries } from '../../shared/lists.js';
import { FastifyInstance } from 'fastify';
import { ProductController } from './product.controller.js';
import { ProductService } from './product.service.js';
import { optionalJWT, verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';

export async function productRoutes(fastify: FastifyInstance) {
  const count = Type.Integer({minimum:0, maximum:2147483647});
  const skuBody = Type.Object({
    value:Type.String({minLength:1,maxLength:100}),
    price:Type.Integer({minimum:0,maximum:Number.MAX_SAFE_INTEGER}),
    weightGrams:Type.Optional(Type.Union([Type.Integer({minimum:1,maximum:2147483647}),Type.Null()])),
    stock:Type.Optional(count),showStock:Type.Optional(count),order:Type.Optional(count),
  },{additionalProperties:false});
  const service = new ProductService();
  const controller = new ProductController(service);

  fastify.get('/', { preHandler: [optionalJWT], schema: { querystring: listQueries.product, tags: ['Products'] } }, controller.list.bind(controller) as any);
  fastify.get('/:id', { preHandler: [optionalJWT], schema: { tags: ['Products'] } }, controller.getById.bind(controller) as any);
  fastify.get('/slug/:slug', { preHandler: [optionalJWT], schema: { tags: ['Products'] } }, controller.getBySlug.bind(controller) as any);

  fastify.post('/', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.create.bind(controller) as any);
  fastify.patch('/:id', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.update.bind(controller) as any);
  fastify.delete('/:id', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.remove.bind(controller) as any);

  fastify.post('/:id/images', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.addImage.bind(controller) as any);
  fastify.delete('/:id/images/:imageId', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.removeImage.bind(controller) as any);

  fastify.post('/:id/features', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.addFeature.bind(controller) as any);
  fastify.patch('/:id/features/:featureId', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.updateFeature.bind(controller) as any);
  fastify.delete('/:id/features/:featureId', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.removeFeature.bind(controller) as any);
  fastify.get('/:id/variants', { preHandler: [optionalJWT], schema: { tags: ['Products'] } }, controller.getVariants.bind(controller) as any);

  // ── Variants ──
  fastify.post('/:id/variants', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.createVariant.bind(controller) as any);

  // ── Variant Options ──
  fastify.patch('/variants/:variantId', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.updateVariant.bind(controller) as any);
  fastify.delete('/variants/:variantId', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.removeVariant.bind(controller) as any);

  fastify.post('/variants/:variantId/options', { preHandler: [verifyJWT, isAdmin], schema: { body:skuBody, tags: ['Products'] } }, controller.createOption.bind(controller) as any);
  fastify.patch('/variants/options/:optionId', { preHandler: [verifyJWT, isAdmin], schema: { body:Type.Partial(skuBody,{minProperties:1,additionalProperties:false}), tags: ['Products'] } }, controller.updateOption.bind(controller) as any);
  fastify.delete('/variants/options/:optionId', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.removeOption.bind(controller) as any);
}