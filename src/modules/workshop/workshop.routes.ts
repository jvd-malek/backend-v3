import { FastifyInstance } from 'fastify';
import { WorkshopController } from './workshop.controller';
import { WorkshopService } from './workshop.service';
import { verifyJWT } from '../../middlewares/auth';
import { isAdmin } from '../../middlewares/isAdmin';
import { resolveProject } from '../../middlewares/resolveProject';

export async function workshopRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);

  const service = new WorkshopService();
  const controller = new WorkshopController(service);

  // ── Public ──
  fastify.get('/', { schema: { tags: ['Workshops'] } }, controller.list.bind(controller) as any);
  fastify.get('/:id', { schema: { tags: ['Workshops'] } }, controller.getById.bind(controller) as any);
  fastify.get('/slug/:slug', { schema: { tags: ['Workshops'] } }, controller.getBySlug.bind(controller) as any);

  // ── Admin (ایجاد/ویرایش/حذف) ──
  fastify.post(
    '/',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Workshops'] } },
    controller.create.bind(controller) as any
  );

  fastify.patch(
    '/:id',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Workshops'] } },
    controller.update.bind(controller) as any
  );

  fastify.delete(
    '/:id',
    { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Workshops'] } },
    controller.remove.bind(controller) as any
  );

  // ── User (ثبت‌نام/لغو) ──
  fastify.post(
    '/:id/enroll',
    { preHandler: [verifyJWT], schema: { tags: ['Workshops'] } },
    controller.enroll.bind(controller) as any
  );

  fastify.delete(
    '/:id/enroll',
    { preHandler: [verifyJWT], schema: { tags: ['Workshops'] } },
    controller.cancelEnrollment.bind(controller) as any
  );

  fastify.get(
    '/my/enrollments',
    { preHandler: [verifyJWT], schema: { tags: ['Workshops'] } },
    controller.myEnrollments.bind(controller) as any
  );
}