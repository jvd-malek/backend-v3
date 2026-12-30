import { FastifyInstance } from 'fastify';
import { StyleController } from './style.controller.js';
import { StyleService } from './style.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';
import { resolveProject } from '../../middlewares/resolveProject.js';

export async function styleRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);
  const service = new StyleService();
  const controller = new StyleController(service);

  // ── Admin Routes (قبل از slug) ──
  const pre = [verifyJWT, isAdmin] as any;

  fastify.get(
    '/admin/list',
    { preHandler: pre, schema: { tags: ['Styles'] } },
    controller.listForAdmin.bind(controller) as any
  );

  fastify.get(
    '/admin/:id',
    { preHandler: pre, schema: { tags: ['Styles'] } },
    controller.getById.bind(controller) as any
  );

  fastify.post(
    '/',
    { preHandler: pre, schema: { tags: ['Styles'] } },
    controller.create.bind(controller) as any
  );

  fastify.patch(
    '/:id',
    { preHandler: pre, schema: { tags: ['Styles'] } },
    controller.update.bind(controller) as any
  );

  fastify.delete(
    '/:id',
    { preHandler: pre, schema: { tags: ['Styles'] } },
    controller.remove.bind(controller) as any
  );

  // ── Public Routes ──
  fastify.get('/', { schema: { tags: ['Styles'] } }, controller.list.bind(controller) as any);

  fastify.get('/:slug', { schema: { tags: ['Styles'] } }, controller.getBySlug.bind(controller) as any);

  fastify.get('/:slug/full', { schema: { tags: ['Styles'] } }, controller.getFullContent.bind(controller) as any);

  fastify.get('/:slug/courses', { schema: { tags: ['Styles'] } }, controller.getCourses.bind(controller) as any);

  fastify.get('/:slug/workshops', { schema: { tags: ['Styles'] } }, controller.getWorkshops.bind(controller) as any);

  fastify.get('/:slug/articles', { schema: { tags: ['Styles'] } }, controller.getArticles.bind(controller) as any);
}