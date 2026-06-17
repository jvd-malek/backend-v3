import { FastifyInstance } from 'fastify';
import { FaqController } from './faq.controller';
import { FaqService } from './faq.service';
import { verifyJWT } from '../../middlewares/auth';
import { isAdmin } from '../../middlewares/isAdmin';

export async function faqRoutes(fastify: FastifyInstance) {
    const service = new FaqService();
    const controller = new FaqController(service);

    fastify.get('/', { schema: { tags: ['FAQs'] } }, controller.list.bind(controller) as any);
    fastify.post('/', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['FAQs'] } }, controller.create.bind(controller) as any);
    fastify.patch('/:id', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['FAQs'] } }, controller.update.bind(controller) as any);
    fastify.delete('/:id', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['FAQs'] } }, controller.remove.bind(controller) as any);
}