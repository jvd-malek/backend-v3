import { FastifyInstance } from 'fastify';
import { SessionController } from './session.controller';
import { SessionService } from './session.service';
import { verifyJWT } from '../../middlewares/auth';
import { isAdmin } from '../../middlewares/isAdmin';

export async function sessionRoutes(fastify: FastifyInstance) {
  const sessionService = new SessionService();
  const controller = new SessionController(sessionService);

  // GET /courses/:courseId/sessions — public (free only) / enrolled (all published)
  fastify.get(
    '/courses/:courseId/sessions',
    { schema: { tags: ['Sessions'] } },
    controller.getByCourse.bind(controller) as any
  );

  // POST /courses/:courseId/sessions — instructor/admin (owner)
  fastify.post(
    '/courses/:courseId/sessions',
    { preHandler: [verifyJWT] as any, schema: { tags: ['Sessions'] } },
    controller.create.bind(controller) as any
  );

  // PATCH /courses/:courseId/sessions/:id — instructor/admin (owner)
  fastify.patch(
    '/courses/:courseId/sessions/:id',
    { preHandler: [verifyJWT] as any, schema: { tags: ['Sessions'] } },
    controller.update.bind(controller) as any
  );

  // DELETE /courses/:courseId/sessions/:id — admin only
  fastify.delete(
    '/courses/:courseId/sessions/:id',
    { preHandler: [verifyJWT, isAdmin] as any, schema: { tags: ['Sessions'] } },
    controller.remove.bind(controller) as any
  );
}
