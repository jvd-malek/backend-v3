import { FastifyInstance } from 'fastify';
import { AssessmentController } from './assessment.controller';
import { AssessmentService } from './assessment.service';
import { verifyJWT } from '../../middlewares/auth';
import { isAdmin } from '../../middlewares/isAdmin';
import { resolveProject } from '../../middlewares/resolveProject';

export async function assessmentRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);
  const service = new AssessmentService();
  const controller = new AssessmentController(service);

  // ── کاربر ──
  fastify.get(
    '/me',
    { preHandler: [verifyJWT], schema: { tags: ['Assessments'] } },
    controller.getMyAssessments.bind(controller) as any
  );

  fastify.get(
    '/me/free-slot',
    { preHandler: [verifyJWT], schema: { tags: ['Assessments'] } },
    controller.checkFreeSlot.bind(controller) as any
  );

  fastify.get(
    '/:id',
    { preHandler: [verifyJWT], schema: { tags: ['Assessments'] } },
    controller.getById.bind(controller) as any
  );

  fastify.post(
    '/',
    { preHandler: [verifyJWT], schema: { tags: ['Assessments'] } },
    controller.create.bind(controller) as any
  );

  // ── ادمین ──
  const pre = [verifyJWT, isAdmin] as any;

  fastify.get(
    '/',
    { preHandler: pre, schema: { tags: ['Assessments'] } },
    controller.list.bind(controller) as any
  );

  fastify.patch(
    '/:id/status',
    { preHandler: pre, schema: { tags: ['Assessments'] } },
    controller.updateStatus.bind(controller) as any
  );

  fastify.post(
    '/:id/result',
    { preHandler: pre, schema: { tags: ['Assessments'] } },
    controller.addResult.bind(controller) as any
  );
}