import { FastifyInstance } from 'fastify';
import { EnrollmentController } from './enrollment.controller';
import { EnrollmentService } from './enrollment.service';
import { ProgressController } from './progress.controller';
import { ProgressService } from './progress.service';
import { verifyJWT } from '../../middlewares/auth';
import { resolveProject } from '../../middlewares/resolveProject';

export async function enrollmentRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);
  
  const enrollmentService = new EnrollmentService();
  const enrollmentController = new EnrollmentController(enrollmentService);

  const progressService = new ProgressService();
  const progressController = new ProgressController(progressService);

  // ── ثبت‌نام در دوره ──
  fastify.post(
    '/',
    { preHandler: [verifyJWT], schema: { tags: ['Enrollments'] } },
    enrollmentController.enroll.bind(enrollmentController) as any
  );

  // ── دریافت ثبت‌نام‌های من ──
  fastify.get(
    '/my',
    { preHandler: [verifyJWT], schema: { tags: ['Enrollments'] } },
    enrollmentController.getMyEnrollments.bind(enrollmentController) as any
  );

  // ── 🆕 مارک کردن جلسه به عنوان کامل ──
  fastify.post(
    '/progress/complete',
    { preHandler: [verifyJWT], schema: { tags: ['Progress'] } },
    progressController.markComplete.bind(progressController) as any
  );

  // ── 🆕 دریافت پیشرفت کل دوره ──
  fastify.get(
    '/progress/course/:courseId',
    { preHandler: [verifyJWT], schema: { tags: ['Progress'] } },
    progressController.getCourseProgress.bind(progressController) as any
  );

  // ── 🆕 دریافت پیشرفت هر فصل ──
  fastify.get(
    '/progress/course/:courseId/chapters',
    { preHandler: [verifyJWT], schema: { tags: ['Progress'] } },
    progressController.getChapterProgress.bind(progressController) as any
  );

  // ── 🆕 دریافت وضعیت یک جلسه ──
  fastify.get(
    '/progress/session/:sessionId',
    { preHandler: [verifyJWT], schema: { tags: ['Progress'] } },
    progressController.getSessionProgress.bind(progressController) as any
  );
}