import { cartSchema } from '../../shared/purchase.schema.js';
import { FastifyInstance } from 'fastify';
import { CartController } from './cart.controller.js';
import { CartService } from './cart.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { resolveProject } from '../../middlewares/resolveProject.js';

export async function cartRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);
  const service = new CartService();
  const controller = new CartController(service);

  fastify.get('/', { preHandler: [verifyJWT], schema: { tags: ['Cart'] } }, controller.getCart.bind(controller) as any);
  fastify.post('/items', { preHandler: [verifyJWT], schema: { tags: ['Cart'], ...cartSchema.add } }, controller.addItem.bind(controller) as any);
  fastify.post('/merge', { preHandler: [verifyJWT], schema: { tags: ['Cart'], ...cartSchema.merge } }, controller.mergeItems.bind(controller) as any);
  fastify.delete('/items/:itemId', { preHandler: [verifyJWT], schema: { tags: ['Cart'], ...cartSchema.item } }, controller.removeItem.bind(controller) as any);
  fastify.delete('/products/:productId', { preHandler: [verifyJWT], schema: { tags: ['Cart'], ...cartSchema.product } }, controller.removeProduct.bind(controller) as any);
  fastify.patch('/items/:itemId', { preHandler: [verifyJWT], schema: { tags: ['Cart'], ...cartSchema.item, ...cartSchema.update } }, controller.updateQuantity.bind(controller) as any);
  fastify.delete('/', { preHandler: [verifyJWT], schema: { tags: ['Cart'] } }, controller.clearCart.bind(controller) as any);
}