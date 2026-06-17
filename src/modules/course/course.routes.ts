import { FastifyInstance } from 'fastify';
import { CourseController } from './course.controller';
import { CourseService } from './course.service';
import { verifyJWT } from '../../middlewares/auth';
import { isAdmin } from '../../middlewares/isAdmin';

export async function courseRoutes(fastify: FastifyInstance) {
  const courseService = new CourseService();
  const controller = new CourseController(courseService);

  // GET /courses — public
  fastify.get('/', { schema: { tags: ['Courses'] } }, controller.list.bind(controller) as any);

  // GET /courses/:id — public (with enrollment check)
  fastify.get('/:id', { schema: { tags: ['Courses'] } }, controller.getById.bind(controller) as any);

  // POST /courses — instructor/admin
  fastify.post(
    '/',
    { preHandler: [verifyJWT] as any, schema: { tags: ['Courses'] } },
    controller.create.bind(controller) as any
  );

  // PATCH /courses/:id — owner or admin
  fastify.patch(
    '/:id',
    { preHandler: [verifyJWT] as any, schema: { tags: ['Courses'] } },
    controller.update.bind(controller) as any
  );

  // DELETE /courses/:id — admin only
  fastify.delete(
    '/:id',
    { preHandler: [verifyJWT, isAdmin] as any, schema: { tags: ['Courses'] } },
    controller.remove.bind(controller) as any
  );
}
