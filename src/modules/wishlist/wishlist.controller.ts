import { FastifyRequest, FastifyReply } from 'fastify';
import { WishlistService } from './wishlist.service.js';

export class WishlistController {
    constructor(private wishlistService: WishlistService) {}

    async list(request: FastifyRequest<{ Querystring: { targetType?: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const result = await this.wishlistService.list(user.id, request.query.targetType);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async toggle(request: FastifyRequest<{ Body: { targetType: string; targetId: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const result = await this.wishlistService.toggle(user.id, request.body.targetType, request.body.targetId);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}