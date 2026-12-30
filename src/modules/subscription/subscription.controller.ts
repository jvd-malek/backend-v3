import { FastifyRequest, FastifyReply } from 'fastify';
import { SubscriptionService } from './subscription.service.js';

export class SubscriptionController {
    constructor(private subscriptionService: SubscriptionService) { }

    async list(
        request: FastifyRequest<{
            Querystring: { isActive?: string };
        }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;

            let isActiveFilter: boolean | undefined;

            if (request.query.isActive === 'true') isActiveFilter = true;
            else if (request.query.isActive === 'false') isActiveFilter = false;
            else {
                // ── پیش‌فرض: اگه کاربر لاگین نکرده یا ادمین نیست، فقط فعال ──
                try {
                    await request.jwtVerify();
                    if (request.user?.role !== 'admin') {
                        isActiveFilter = true;
                    }
                } catch {
                    isActiveFilter = true;
                }
            }

            const result = await this.subscriptionService.list(projectId, {
                isActive: isActiveFilter,
            });

            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async create(request: FastifyRequest<{ Body: { name: string; description?: string; price: number; durationDays: number; discountPercent?: number } }>, reply: FastifyReply) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.subscriptionService.create({ ...request.body, projectId });
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async update(request: FastifyRequest<{ Params: { id: string }; Body: Partial<{ name: string; description: string; price: number; durationDays: number; discountPercent: number; isActive: boolean }> }>, reply: FastifyReply) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.subscriptionService.update(request.params.id, projectId, request.body);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async remove(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.subscriptionService.remove(request.params.id, projectId);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async getMySubscriptions(
        request: FastifyRequest,
        reply: FastifyReply
    ) {
        try {
            const user = request.user;
            const projectId = request.project?.id as string;
            const result = await this.subscriptionService.getMySubscriptions(user.id, projectId);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

}