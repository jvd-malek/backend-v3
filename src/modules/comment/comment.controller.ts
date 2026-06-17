import { FastifyRequest, FastifyReply } from 'fastify';
import { CommentService } from './comment.service';

export class CommentController {
    constructor(private commentService: CommentService) {}

    async list(request: FastifyRequest<{ Querystring: { targetType: string; targetId: string; page?: string; limit?: string } }>, reply: FastifyReply) {
        try {
            const page = parseInt(request.query.page || '1', 10);
            const limit = parseInt(request.query.limit || '10', 10);
            const result = await this.commentService.list(request.query.targetType, request.query.targetId, page, limit);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async create(request: FastifyRequest<{ Body: { targetType: string; targetId: string; content: string; parentId?: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const result = await this.commentService.create(user.id, request.body);
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async approve(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const result = await this.commentService.approve(request.params.id);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async remove(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const result = await this.commentService.remove(request.params.id, user);
            if (!result.success) return reply.status(result.status || 404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}