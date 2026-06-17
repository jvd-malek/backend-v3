import { FastifyRequest, FastifyReply } from 'fastify';
import { SubscriptionService } from './subscription.service';

export class SubscriptionController {
    constructor(private subscriptionService: SubscriptionService) {}

    async list(_request: FastifyRequest, reply: FastifyReply) {
        try {
            const result = await this.subscriptionService.list();
            return reply.send(result);
        } catch (error) {
            _request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async create(request: FastifyRequest<{ Body: { name: string; description?: string; price: number; durationDays: number; discountPercent?: number } }>, reply: FastifyReply) {
        try {
            const result = await this.subscriptionService.create(request.body);
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async update(request: FastifyRequest<{ Params: { id: string }; Body: Partial<{ name: string; description: string; price: number; durationDays: number; discountPercent: number; isActive: boolean }> }>, reply: FastifyReply) {
        try {
            const result = await this.subscriptionService.update(request.params.id, request.body);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async remove(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const result = await this.subscriptionService.remove(request.params.id);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}