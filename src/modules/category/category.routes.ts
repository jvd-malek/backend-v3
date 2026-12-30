import { FastifyInstance } from 'fastify';
import { CategoryController } from './category.controller.js';
import { CategoryService } from './category.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';
import { resolveProject } from '../../middlewares/resolveProject.js';

export async function categoryRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);
  const categoryService = new CategoryService();
  const controller = new CategoryController(categoryService);

  // GET /categories — public, tree
  fastify.get('/', { schema: { tags: ['Categories'] } }, controller.getTree.bind(controller) as any);

  // GET /categories/:id — public
  fastify.get('/:id', { schema: { tags: ['Categories'] } }, controller.getById.bind(controller) as any);

  // POST /categories — admin only
  fastify.post(
    '/',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Categories'] } },
    controller.create.bind(controller) as any
  );

  // PATCH /categories/:id — admin only
  fastify.patch(
    '/:id',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Categories'] } },
    controller.update.bind(controller) as any
  );

  // DELETE /categories/:id — admin only
  fastify.delete(
    '/:id',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Categories'] } },
    controller.remove.bind(controller) as any
  );
}
