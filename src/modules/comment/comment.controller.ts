import { FastifyRequest, FastifyReply } from 'fastify';
import { CommentService } from './comment.service.js';

export class CommentController {
    constructor(private commentService: CommentService) { }

    async list(
        request: FastifyRequest<{
            Querystring: {
                targetType: string;
                targetId: string;
                page?: string;
                limit?: string;
            };
        }>,
        reply: FastifyReply
    ) {
        try {
            const page = parseInt(request.query.page || '1', 10);
            const limit = parseInt(request.query.limit || '10', 10);
            const user = (request as any).user || null;

            const result = await this.commentService.list(
                request.query.targetType,
                request.query.targetId,
                page,
                limit,
                user
            );
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply
                .status(500)
                .send({ success: false, error: 'Internal server error' });
        }
    }

    async listForAdmin(
        request: FastifyRequest<{
            Querystring: {
                page?: string;
                limit?: string;
                targetType?: string;
                isApproved?: string;
            };
        }>,
        reply: FastifyReply
    ) {
        try {
            const page = parseInt(request.query.page || '1', 10);
            const limit = parseInt(request.query.limit || '10', 10);

            const isApproved =
                request.query.isApproved === 'true'
                    ? true
                    : request.query.isApproved === 'false'
                        ? false
                        : undefined;

            const result = await this.commentService.listForAdmin({
                page,
                limit,
                targetType: request.query.targetType,
                isApproved,
            });

            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply
                .status(500)
                .send({ success: false, error: 'Internal server error' });
        }
    }

    async create(request: FastifyRequest<{ Body: { targetType: string; targetId: string; content: string; parentId?: string } }>, reply: FastifyReply) {
        try {
            const projectId = request.project?.id as string;
            const user = request.user;
            const result = await this.commentService.create(user.id, request.body, projectId);
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async approve(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.commentService.approve(request.params.id, projectId);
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