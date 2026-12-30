import { FastifyInstance } from 'fastify';
import { ArticleController } from './article.controller.js';
import { ArticleService } from './article.service.js';
import { resolveProject } from '../../middlewares/resolveProject.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';

export async function articleRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);
  const service = new ArticleService();
  const controller = new ArticleController(service);

  // ── Public ──
  fastify.get('/', { schema: { tags: ['Articles'] } }, controller.list.bind(controller) as any);
  fastify.get('/slug/:slug', { schema: { tags: ['Articles'] } }, controller.getBySlug.bind(controller) as any);

  // ── Protected (ادمین/مدرس) ──
  fastify.get('/:id', { preHandler: [verifyJWT], schema: { tags: ['Articles'] } }, controller.getById.bind(controller) as any);

  fastify.post(
    '/',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Articles'] } },
    controller.create.bind(controller) as any
  );

  fastify.patch(
    '/:id',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Articles'] } },
    controller.update.bind(controller) as any
  );

  fastify.delete(
    '/:id',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Articles'] } },
    controller.remove.bind(controller) as any
  );

  // ── Sections ──
  fastify.post(
    '/:id/sections',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Articles'] } },
    controller.addSection.bind(controller) as any
  );

  fastify.patch(
    '/:id/sections/:sectionId',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Articles'] } },
    controller.updateSection.bind(controller) as any
  );

  fastify.delete(
    '/:id/sections/:sectionId',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Articles'] } },
    controller.deleteSection.bind(controller) as any
  );
}