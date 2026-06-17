import { FastifyRequest, FastifyReply } from 'fastify';
import { FaqService } from './faq.service';

export class FaqController {
    constructor(private faqService: FaqService) {}

    async list(request: FastifyRequest<{ Querystring: { targetType?: string; targetId?: string } }>, reply: FastifyReply) {
        try {
            const result = await this.faqService.list(request.query.targetType, request.query.targetId);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async create(request: FastifyRequest<{ Body: { question: string; answer: string; targetType: string; targetId?: string; order?: number } }>, reply: FastifyReply) {
        try {
            const result = await this.faqService.create(request.body);
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async update(request: FastifyRequest<{ Params: { id: string }; Body: Partial<{ question: string; answer: string; order: number; isActive: boolean }> }>, reply: FastifyReply) {
        try {
            const result = await this.faqService.update(request.params.id, request.body);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async remove(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const result = await this.faqService.remove(request.params.id);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}