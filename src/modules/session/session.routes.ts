import { FastifyInstance } from 'fastify';
import { SessionController } from './session.controller';
import { SessionService } from './session.service';
import { verifyJWT } from '../../middlewares/auth';
import { isAdmin } from '../../middlewares/isAdmin';
import { resolveProject } from '../../middlewares/resolveProject';

export async function sessionRoutes(fastify: FastifyInstance) {
    fastify.addHook('preHandler', resolveProject);
    const sessionService = new SessionService();
    const controller = new SessionController(sessionService);

    // ── دریافت جلسات یک دوره (عمومی) ──
    fastify.get(
        '/courses/:courseId/sessions',
        { schema: { tags: ['Sessions'] } },
        controller.getByCourse.bind(controller) as any
    );

    // ── دریافت یک جلسه با دسترسی (عمومی) ──
    fastify.get(
        '/courses/:courseSlug/sessions/:sessionId',
        { schema: { tags: ['Sessions'] } },
        controller.getByIdWithAccess.bind(controller) as any
    );

    // ── ایجاد جلسه (مدرس/ادمین) ──
    fastify.post(
        '/courses/:courseId/sessions',
        { preHandler: [verifyJWT], schema: { tags: ['Sessions'] } },
        controller.create.bind(controller) as any
    );

    // ── بروزرسانی جلسه (مدرس/ادمین) ──
    fastify.patch(
        '/courses/:courseId/sessions/:sessionId',
        { preHandler: [verifyJWT], schema: { tags: ['Sessions'] } },
        controller.update.bind(controller) as any
    );

    // ── حذف جلسه (ادمین) ──
    fastify.delete(
        '/courses/:courseId/sessions/:sessionId',
        { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Sessions'] } },
        controller.remove.bind(controller) as any
    );
}