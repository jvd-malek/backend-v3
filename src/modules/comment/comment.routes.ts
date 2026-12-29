import { FastifyInstance } from 'fastify';
import { CommentController } from './comment.controller';
import { CommentService } from './comment.service';
import { verifyJWT } from '../../middlewares/auth';
import { isAdmin } from '../../middlewares/isAdmin';

export async function commentRoutes(fastify: FastifyInstance) {
    const service = new CommentService();
    const controller = new CommentController(service);

    fastify.get(
        '/admin/list',
        { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Comments'] } },
        controller.listForAdmin.bind(controller) as any
    );
    fastify.get('/', { schema: { tags: ['Comments'] } }, controller.list.bind(controller) as any);
    fastify.post('/', { preHandler: [verifyJWT], schema: { tags: ['Comments'] } }, controller.create.bind(controller) as any);
    fastify.patch('/:id/approve', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Comments'] } }, controller.approve.bind(controller) as any);
    fastify.delete('/:id', { preHandler: [verifyJWT], schema: { tags: ['Comments'] } }, controller.remove.bind(controller) as any);
}