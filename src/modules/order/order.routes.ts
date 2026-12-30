import { orderSchema } from '../../shared/purchase.schema.js';
import { FastifyInstance } from 'fastify';
import { OrderController } from './order.controller.js';
import { OrderService } from './order.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';
import { resolveProject } from '../../middlewares/resolveProject.js';

export async function orderRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);
  const service = new OrderService();
  const controller = new OrderController(service);

  // ── لیست سفارش‌ها (ادمین) ──
  fastify.get(
    '/',
    {
      preHandler: [verifyJWT, isAdmin],
      schema: { tags: ['Orders'], ...orderSchema.list },
    },
    controller.list.bind(controller) as any
  );

  // ── سفارش‌های من ──
  fastify.get(
    '/my',
    {
      preHandler: [verifyJWT],
      schema: { tags: ['Orders'], ...orderSchema.list },
    },
    controller.myOrders.bind(controller) as any
  );

  // ── دریافت سفارش با ID ──
  fastify.get(
    '/:id',
    {
      preHandler: [verifyJWT],
      schema: { tags: ['Orders'], ...orderSchema.byId },
    },
    controller.getById.bind(controller) as any
  );

  // ── ایجاد سفارش جدید ──
  fastify.post(
    '/',
    {
      preHandler: [verifyJWT],
      schema: { tags: ['Orders'], ...orderSchema.create },
    },
    controller.create.bind(controller) as any
  );

  // ── بروزرسانی وضعیت سفارش (ادمین) ──
  fastify.patch(
    '/:id/status',
    {
      preHandler: [verifyJWT, isAdmin],
      schema: { tags: ['Orders'], ...orderSchema.byId, ...orderSchema.update },
    },
    controller.updateStatus.bind(controller) as any
  );
}