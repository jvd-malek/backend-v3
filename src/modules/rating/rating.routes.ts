import { FastifyInstance } from 'fastify';
import { RatingController } from './rating.controller';
import { RatingService } from './rating.service';
import { verifyJWT } from '../../middlewares/auth';

export async function ratingRoutes(fastify: FastifyInstance) {
    const service = new RatingService();
    const controller = new RatingController(service);

    fastify.get('/', { schema: { tags: ['Ratings'] } }, controller.get.bind(controller) as any);
    fastify.post('/', { preHandler: [verifyJWT], schema: { tags: ['Ratings'] } }, controller.upsert.bind(controller) as any);
}