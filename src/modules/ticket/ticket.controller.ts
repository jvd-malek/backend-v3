import { FastifyRequest, FastifyReply } from 'fastify';
import { TicketService } from './ticket.service.js';

export class TicketController {
    constructor(private ticketService: TicketService) { }

    async list(
        request: FastifyRequest<{
            Querystring: {
                page?: string;
                limit?: string;
                status?: string;
                userId?: string;
            };
        }>,
        reply: FastifyReply
    ) {
        try {
            const user = request.user;
            const projectId = request.project?.id as string;
            const page = parseInt(request.query.page || '1', 10);
            const limit = parseInt(request.query.limit || '10', 10);
            const result = await this.ticketService.list(
                projectId,
                user,
                page,
                limit,
                request.query.status,
                request.query.userId
            );
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply
                .status(500)
                .send({ success: false, error: 'Internal server error' });
        }
    }

    async create(request: FastifyRequest<{ Body: { subject: string; priority?: 'low' | 'medium' | 'high'; message: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const projectId = request.project?.id as string;
            const result = await this.ticketService.create(projectId, user.id, request.body);
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const projectId = request.project?.id as string;
            const result = await this.ticketService.getById(request.params.id, projectId, user);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async updateStatus(request: FastifyRequest<{ Params: { id: string }; Body: { status: 'open' | 'in_progress' | 'closed' } }>, reply: FastifyReply) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.ticketService.updateStatus(request.params.id, projectId, request.body.status);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async addMessage(request: FastifyRequest<{ Params: { id: string }; Body: { content: string; attachmentUrl?: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const projectId = request.project?.id as string;
            const result = await this.ticketService.addMessage(request.params.id, projectId, user, request.body);
            if (!result.success) return reply.status(result.status || 400).send(result);
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}