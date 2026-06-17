import { FastifyRequest, FastifyReply } from 'fastify';
import { CouponService } from './coupon.service';

export class CouponController {
    constructor(private couponService: CouponService) {}

    async validate(request: FastifyRequest<{ Body: { code: string; targetType?: string; targetId?: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const result = await this.couponService.validate(request.body.code, user.id, request.body.targetType, request.body.targetId);
            if (!result.success) return reply.status(400).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async create(request: FastifyRequest<{ Body: { code: string; discountPercent: number; userId?: string; targetType?: string; targetId?: string; maxUses?: number; expiresAt?: string } }>, reply: FastifyReply) {
        try {
            const result = await this.couponService.create(request.body);
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async list(_request: FastifyRequest, reply: FastifyReply) {
        try {
            const result = await this.couponService.list();
            return reply.send(result);
        } catch (error) {
            _request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async update(request: FastifyRequest<{ Params: { id: string }; Body: Partial<{ isActive: boolean; maxUses: number; expiresAt: string }> }>, reply: FastifyReply) {
        try {
            const result = await this.couponService.update(request.params.id, request.body);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async remove(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const result = await this.couponService.remove(request.params.id);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}