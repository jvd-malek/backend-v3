import { FastifyInstance } from 'fastify';
import { BannerController } from './banner.controller.js';
import { BannerService } from './banner.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';
import { resolveProject } from '../../middlewares/resolveProject.js';

export async function bannerRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);
  const service = new BannerService();
  const controller = new BannerController(service);

  // ── عمومی (بدون احراز هویت) ──
  fastify.get(
    '/active',
    { schema: { tags: ['Banners'] } },
    controller.getActive.bind(controller) as any
  );

  // ── مدیریت (با احراز هویت + ادمین) ──
  const pre = [verifyJWT, isAdmin] as any;

  fastify.get(
    '/',
    { preHandler: pre, schema: { tags: ['Banners'] } },
    controller.list.bind(controller) as any
  );

  fastify.get(
    '/:id',
    { preHandler: pre, schema: { tags: ['Banners'] } },
    controller.getById.bind(controller) as any
  );

  fastify.post(
    '/',
    { preHandler: pre, schema: { tags: ['Banners'] } },
    controller.create.bind(controller) as any
  );

  fastify.patch(
    '/:id',
    { preHandler: pre, schema: { tags: ['Banners'] } },
    controller.update.bind(controller) as any
  );

  fastify.delete(
    '/:id',
    { preHandler: pre, schema: { tags: ['Banners'] } },
    controller.remove.bind(controller) as any
  );
}