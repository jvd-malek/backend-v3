import { FastifyInstance } from 'fastify';
import { OrderController } from './order.controller';
import { OrderService } from './order.service';
import { verifyJWT } from '../../middlewares/auth';
import { isAdmin } from '../../middlewares/isAdmin';

export async function orderRoutes(fastify: FastifyInstance) {
    const service = new OrderService();
    const controller = new OrderController(service);

    fastify.get('/', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Orders'] } }, controller.list.bind(controller) as any);
    fastify.get('/my', { preHandler: [verifyJWT], schema: { tags: ['Orders'] } }, controller.myOrders.bind(controller) as any);
    fastify.get('/:id', { preHandler: [verifyJWT], schema: { tags: ['Orders'] } }, controller.getById.bind(controller) as any);
    fastify.post('/', { preHandler: [verifyJWT], schema: { tags: ['Orders'] } }, controller.create.bind(controller) as any);
    fastify.get('/verify', { schema: { tags: ['Orders'] } }, controller.verify.bind(controller) as any);
    fastify.patch('/:id/status', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Orders'] } }, controller.updateStatus.bind(controller) as any);
}