import { FastifyInstance } from 'fastify';
import { FaqController } from './faq.controller.js';
import { FaqService } from './faq.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';
import { resolveProject } from '../../middlewares/resolveProject.js';

export async function faqRoutes(fastify: FastifyInstance) {
    fastify.addHook('preHandler', resolveProject);

    const service = new FaqService();
    const controller = new FaqController(service);

    // ── عمومی ──
    fastify.get(
        '/',
        { schema: { tags: ['FAQs'] } },
        controller.list.bind(controller) as any
    );

    // ── ادمین ──
    fastify.get(
        '/admin/list',
        { preHandler: [verifyJWT, isAdmin], schema: { tags: ['FAQs'] } },
        controller.listForAdmin.bind(controller) as any
    );

    fastify.post(
        '/',
        { preHandler: [verifyJWT, isAdmin], schema: { tags: ['FAQs'] } },
        controller.create.bind(controller) as any
    );

    fastify.patch(
        '/:id',
        { preHandler: [verifyJWT, isAdmin], schema: { tags: ['FAQs'] } },
        controller.update.bind(controller) as any
    );

    fastify.delete(
        '/:id',
        { preHandler: [verifyJWT, isAdmin], schema: { tags: ['FAQs'] } },
        controller.remove.bind(controller) as any
    );
}