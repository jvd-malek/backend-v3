import { FastifyInstance } from 'fastify';
import { CourseController } from './course.controller.js';
import { CourseService } from './course.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';
import { resolveProject } from '../../middlewares/resolveProject.js';

export async function courseRoutes(fastify: FastifyInstance) {
    fastify.addHook('preHandler', resolveProject);
    const courseService = new CourseService();
    const controller = new CourseController(courseService);

    fastify.get('/', { schema: { tags: ['Courses'] } }, controller.list.bind(controller) as any);
    fastify.get('/:id', { schema: { tags: ['Courses'] } }, controller.getById.bind(controller) as any);
    fastify.get('/slug/:slug', { schema: { tags: ['Courses'] } }, controller.getBySlug.bind(controller) as any);
    fastify.post(
        '/',
        { preHandler: [verifyJWT, isAdmin] as any, schema: { tags: ['Courses'] } },
        controller.create.bind(controller) as any
    );

    fastify.patch(
        '/:id',
        { preHandler: [verifyJWT, isAdmin] as any, schema: { tags: ['Courses'] } },
        controller.update.bind(controller) as any
    );

    fastify.delete(
        '/:id',
        { preHandler: [verifyJWT, isAdmin] as any, schema: { tags: ['Courses'] } },
        controller.remove.bind(controller) as any
    );

    fastify.post(
        '/:id/watch-free',
        {
            preHandler: [verifyJWT] as any,
            schema: { tags: ['Courses'] }
        },
        controller.watchFreeSession.bind(controller) as any
    );

    // ═══════════════════════════════════════════
    // CHAPTERS
    // ═══════════════════════════════════════════

    // ── لیست فصل‌های یک دوره (عمومی) ──
    fastify.get(
        '/:courseId/chapters',
        { schema: { tags: ['Courses', 'Chapters'] } },
        controller.getChapters.bind(controller) as any
    );

    // ── دریافت یک فصل ──
    fastify.get(
        '/chapters/:chapterId',
        { schema: { tags: ['Chapters'] } },
        controller.getChapterById.bind(controller) as any
    );

    // ── ایجاد فصل (ادمین/مدرس) ──
    fastify.post(
        '/:courseId/chapters',
        { preHandler: [verifyJWT] as any, schema: { tags: ['Chapters'] } },
        controller.createChapter.bind(controller) as any
    );

    // ── بروزرسانی فصل (ادمین/مدرس) ──
    fastify.patch(
        '/chapters/:chapterId',
        { preHandler: [verifyJWT] as any, schema: { tags: ['Chapters'] } },
        controller.updateChapter.bind(controller) as any
    );

    // ── حذف فصل (ادمین) ──
    fastify.delete(
        '/chapters/:chapterId',
        { preHandler: [verifyJWT, isAdmin] as any, schema: { tags: ['Chapters'] } },
        controller.removeChapter.bind(controller) as any
    );
}