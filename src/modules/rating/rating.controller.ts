import { FastifyRequest, FastifyReply } from 'fastify';
import { RatingService } from './rating.service.js';

export class RatingController {
    constructor(private ratingService: RatingService) {}

    async get(request: FastifyRequest<{ Querystring: { targetType: string; targetId: string } }>, reply: FastifyReply) {
        try {
            const result = await this.ratingService.get(request.query.targetType, request.query.targetId);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async upsert(request: FastifyRequest<{ Body: { targetType: string; targetId: string; score: number } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const result = await this.ratingService.upsert(user.id, request.body);
            if (!result.success) return reply.status(400).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}