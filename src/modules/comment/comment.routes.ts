import { listQueries } from '../../shared/lists.js';
import { FastifyInstance } from 'fastify';
import { CommentController } from './comment.controller.js';
import { CommentService } from './comment.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';

export async function commentRoutes(fastify: FastifyInstance) {
    const service = new CommentService();
    const controller = new CommentController(service);

    fastify.get(
        '/admin/list',
        { preHandler: [verifyJWT, isAdmin], schema: { querystring: listQueries.adminComment, tags: ['Comments'] } },
        controller.listForAdmin.bind(controller) as any
    );
    fastify.get('/', { schema: { querystring: listQueries.comment, tags: ['Comments'] } }, controller.list.bind(controller) as any);
    fastify.post('/', { preHandler: [verifyJWT], schema: { tags: ['Comments'] } }, controller.create.bind(controller) as any);
    fastify.patch('/:id/approve', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Comments'] } }, controller.approve.bind(controller) as any);
    fastify.delete('/:id', { preHandler: [verifyJWT], schema: { tags: ['Comments'] } }, controller.remove.bind(controller) as any);
}