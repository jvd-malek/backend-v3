import { FastifyRequest, FastifyReply } from 'fastify';
import { FaqService } from './faq.service.js';

export class FaqController {
    constructor(private faqService: FaqService) {}

    async list(
        request: FastifyRequest<{
            Querystring: { targetType?: string; targetId?: string };
        }>,
        reply: FastifyReply
    ) {
        try {
            const result = await this.faqService.list(
                request.query.targetType,
                request.query.targetId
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
                targetType?: string;
                targetId?: string;
                isActive?: string;
            };
        }>,
        reply: FastifyReply
    ) {
        try {
            const isActive =
                request.query.isActive === 'true'
                    ? true
                    : request.query.isActive === 'false'
                    ? false
                    : undefined;

            const result = await this.faqService.listForAdmin({
                targetType: request.query.targetType,
                targetId: request.query.targetId,
                isActive,
            });
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply
                .status(500)
                .send({ success: false, error: 'Internal server error' });
        }
    }

    async create(
        request: FastifyRequest<{
            Body: {
                question: string;
                answer: string;
                targetType: string;
                targetId?: string;
                order?: number;
            };
        }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.faqService.create(request.body, projectId);
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply
                .status(500)
                .send({ success: false, error: 'Internal server error' });
        }
    }

    async update(
        request: FastifyRequest<{
            Params: { id: string };
            Body: Partial<{
                question: string;
                answer: string;
                targetType: string;
                targetId: string | null;
                order: number;
                isActive: boolean;
            }>;
        }>,
        reply: FastifyReply
    ) {
        try {
            const result = await this.faqService.update(
                request.params.id,
                request.body
            );
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply
                .status(500)
                .send({ success: false, error: 'Internal server error' });
        }
    }

    async remove(
        request: FastifyRequest<{ Params: { id: string } }>,
        reply: FastifyReply
    ) {
        try {
            const result = await this.faqService.remove(request.params.id);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply
                .status(500)
                .send({ success: false, error: 'Internal server error' });
        }
    }
}