import { FastifyInstance } from 'fastify';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';
import { resolveProject } from '../../middlewares/resolveProject.js';

export async function adminRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);
  const service = new AdminService();
  const controller = new AdminController(service);
  const pre = [verifyJWT, isAdmin] as any;

  fastify.get('/reports/sales', { preHandler: pre, schema: { tags: ['Admin'] } }, controller.salesReport.bind(controller) as any);
  fastify.get('/reports/enrollments', { preHandler: pre, schema: { tags: ['Admin'] } }, controller.enrollmentsReport.bind(controller) as any);
  fastify.get('/reports/inventory', { preHandler: pre, schema: { tags: ['Admin'] } }, controller.inventoryReport.bind(controller) as any);
  fastify.get('/reports/users', { preHandler: pre, schema: { tags: ['Admin'] } }, controller.usersReport.bind(controller) as any);
  fastify.get('/reports/top-courses', { preHandler: pre, schema: { tags: ['Admin'] } }, controller.topCourses.bind(controller) as any);
  fastify.get('/reports/top-products', { preHandler: pre, schema: { tags: ['Admin'] } }, controller.topProducts.bind(controller) as any);
  fastify.get('/reports/top-articles', { preHandler: pre, schema: { tags: ['Admin'] } }, controller.topArticles.bind(controller) as any);
  fastify.get('/reports/coupons', { preHandler: pre, schema: { tags: ['Admin'] } }, controller.couponsReport.bind(controller) as any);
  fastify.get('/inventory/low-stock', { preHandler: pre, schema: { tags: ['Admin'] } }, controller.lowStock.bind(controller) as any);
  fastify.post('/categories/:id/discount', { preHandler: pre, schema: { tags: ['Admin'] } }, controller.applyCategoryDiscount.bind(controller) as any);

  // ── جستجوی کاربر با شماره ──
  fastify.get(
    '/users/search',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Admin'] } },
    controller.searchUsers.bind(controller) as any
  );

  // ── ثبت کاربر جدید ──
  fastify.post(
    '/users',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Admin'] } },
    controller.createUser.bind(controller) as any
  );

  // ── ثبت سفارش دستی ──
  fastify.post(
    '/orders/manual',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Admin'] } },
    controller.createManualOrder.bind(controller) as any
  );
}
