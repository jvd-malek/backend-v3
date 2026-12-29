import { FastifyInstance } from 'fastify';
import { FaqController } from './faq.controller';
import { FaqService } from './faq.service';
import { verifyJWT } from '../../middlewares/auth';
import { isAdmin } from '../../middlewares/isAdmin';
import { resolveProject } from '../../middlewares/resolveProject';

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