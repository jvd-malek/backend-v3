import { FastifyInstance } from 'fastify';
import { TicketController } from './ticket.controller.js';
import { TicketService } from './ticket.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';
import { resolveProject } from '../../middlewares/resolveProject.js';

export async function ticketRoutes(fastify: FastifyInstance) {
    fastify.addHook('preHandler', resolveProject);
    const service = new TicketService();
    const controller = new TicketController(service);

    fastify.get('/', { preHandler: [verifyJWT], schema: { tags: ['Tickets'] } }, controller.list.bind(controller) as any);
    fastify.post('/', { preHandler: [verifyJWT], schema: { tags: ['Tickets'] } }, controller.create.bind(controller) as any);
    fastify.get('/:id', { preHandler: [verifyJWT], schema: { tags: ['Tickets'] } }, controller.getById.bind(controller) as any);
    fastify.patch('/:id/status', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Tickets'] } }, controller.updateStatus.bind(controller) as any);
    fastify.post('/:id/messages', { preHandler: [verifyJWT], schema: { tags: ['Tickets'] } }, controller.addMessage.bind(controller) as any);
}