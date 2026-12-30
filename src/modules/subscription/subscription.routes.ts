import { FastifyInstance } from 'fastify';
import { SubscriptionController } from './subscription.controller.js';
import { SubscriptionService } from './subscription.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';
import { resolveProject } from '../../middlewares/resolveProject.js';

export async function subscriptionRoutes(fastify: FastifyInstance) {
    fastify.addHook('preHandler', resolveProject);
    const service = new SubscriptionService();
    const controller = new SubscriptionController(service);

    fastify.get('/', { schema: { tags: ['Subscriptions'] } }, controller.list.bind(controller) as any);
    fastify.post('/', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Subscriptions'] } }, controller.create.bind(controller) as any);
    fastify.patch('/:id', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Subscriptions'] } }, controller.update.bind(controller) as any);
    fastify.delete('/:id', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Subscriptions'] } }, controller.remove.bind(controller) as any);
    fastify.get(
        '/my',
        { preHandler: [verifyJWT], schema: { tags: ['Subscriptions'] } },
        controller.getMySubscriptions.bind(controller) as any
    );
}