import { FastifyInstance } from 'fastify';
import { WishlistController } from './wishlist.controller';
import { WishlistService } from './wishlist.service';
import { verifyJWT } from '../../middlewares/auth';

export async function wishlistRoutes(fastify: FastifyInstance) {
    const service = new WishlistService();
    const controller = new WishlistController(service);

    fastify.get('/', { preHandler: [verifyJWT], schema: { tags: ['Wishlist'] } }, controller.list.bind(controller) as any);
    fastify.post('/', { preHandler: [verifyJWT], schema: { tags: ['Wishlist'] } }, controller.toggle.bind(controller) as any);
}