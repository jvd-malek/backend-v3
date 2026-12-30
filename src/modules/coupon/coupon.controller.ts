import { FastifyRequest, FastifyReply } from 'fastify';
import { CouponService } from './coupon.service.js';

export class CouponController {
    constructor(private couponService: CouponService) { }

    // ── اعتبارسنجی کوپن ──
    async validate(
        request: FastifyRequest<{
            Body: {
                code: string;
                targetType?: string;
                targetId?: string;
                originalPrice?: number;
            };
        }>,
        reply: FastifyReply
    ) {
        try {
            const user = request.user;
            const projectId = request.project?.id as string;

            const result = await this.couponService.validate(
                request.body.code,
                projectId,
                user.id,
                request.body.targetType,
                request.body.targetId
            );

            if (!result.success) {
                return reply.status(400).send(result);
            }

            // ── محاسبه قیمت نهایی ──
            let finalPrice = null;
            let discountAmount = null;

            if (result.data && request.body.originalPrice) {
                finalPrice = this.couponService.calculateDiscountedPrice(
                    request.body.originalPrice,
                    result.data.discountType,
                    result.data.discountValue
                );
                discountAmount = request.body.originalPrice - finalPrice;
            }

            return reply.send({
                success: true,
                data: {
                    ...result.data,
                    originalPrice: request.body.originalPrice,
                    finalPrice,
                    discountAmount,
                },
            });
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    // ── ایجاد کوپن ──
    async create(
        request: FastifyRequest<{
            Body: {
                code: string;
                discountType: 'percent' | 'fixed';
                discountValue: number;
                userId?: string | null;
                targetType?: string;
                targetId?: string | null;
                maxUses?: number;
                maxUsesPerUser?: number;
                expiresAt?: string;
                conditions?: any;
                description?: string;
            };
        }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.couponService.create(projectId, request.body);
            if (!result.success) return reply.status(400).send(result);
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    // ── لیست کوپن‌ها ──
    async list(
        request: FastifyRequest<{
            Querystring: {
                isActive?: string;
                code?: string;
                page?: string;
                limit?: string;
            };
        }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;
            const page = parseInt(request.query.page || '1', 10);
            const limit = parseInt(request.query.limit || '20', 10);
            const isActive = request.query.isActive === 'true' ? true : request.query.isActive === 'false' ? false : undefined;

            const result = await this.couponService.list(projectId, {
                isActive,
                code: request.query.code,
                page,
                limit,
            });

            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    // ── بروزرسانی کوپن ──
    async update(
        request: FastifyRequest<{
            Params: { id: string };
            Body: {
                code?: string;
                discountType?: 'percent' | 'fixed';
                discountValue?: number;
                userId?: string | null;
                isActive?: boolean;
                maxUses?: number;
                maxUsesPerUser?: number;
                expiresAt?: string | null;
                conditions?: any;
                description?: string;
            };
        }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.couponService.update(
                request.params.id,
                projectId,
                request.body
            );
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    // ── حذف کوپن ──
    async remove(
        request: FastifyRequest<{ Params: { id: string } }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.couponService.remove(request.params.id, projectId);
            if (!result.success) {
                return reply.status(404).send(result);
            }
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}