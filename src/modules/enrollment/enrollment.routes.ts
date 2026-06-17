import { FastifyInstance } from 'fastify';
import { EnrollmentController } from './enrollment.controller';
import { EnrollmentService } from './enrollment.service';
import { ProgressController } from './progress.controller';
import { ProgressService } from './progress.service';
import { verifyJWT } from '../../middlewares/auth';

export async function enrollmentRoutes(fastify: FastifyInstance) {
  const enrollmentService = new EnrollmentService();
  const enrollmentController = new EnrollmentController(enrollmentService);

  const progressService = new ProgressService();
  const progressController = new ProgressController(progressService);

  // POST /enrollments — protected (student)
  fastify.post(
    '/',
    { preHandler: [verifyJWT], schema: { tags: ['Enrollments'] } },
    enrollmentController.enroll.bind(enrollmentController) as any
  );

  // GET /enrollments/my — protected
  fastify.get(
    '/my',
    { preHandler: [verifyJWT], schema: { tags: ['Enrollments'] } },
    enrollmentController.getMyEnrollments.bind(enrollmentController) as any
  );

  // POST /progress — protected
  fastify.post(
    '/progress',
    { preHandler: [verifyJWT], schema: { tags: ['Progress'] } },
    progressController.upsert.bind(progressController) as any
  );

  // GET /progress/:courseId — protected
  fastify.get(
    '/progress/:courseId',
    { preHandler: [verifyJWT], schema: { tags: ['Progress'] } },
    progressController.getByCourse.bind(progressController) as any
  );
}
