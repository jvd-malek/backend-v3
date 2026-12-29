import { FastifyInstance } from 'fastify';
import { CouponController } from './coupon.controller';
import { CouponService } from './coupon.service';
import { verifyJWT } from '../../middlewares/auth';
import { isAdmin } from '../../middlewares/isAdmin';
import { resolveProject } from '../../middlewares/resolveProject';

export async function couponRoutes(fastify: FastifyInstance) {
    fastify.addHook('preHandler', resolveProject);
    const service = new CouponService();
    const controller = new CouponController(service);

    fastify.post('/validate', { preHandler: [verifyJWT], schema: { tags: ['Coupons'] } }, controller.validate.bind(controller) as any);
    fastify.post('/', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Coupons'] } }, controller.create.bind(controller) as any);
    fastify.get('/', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Coupons'] } }, controller.list.bind(controller) as any);
    fastify.patch('/:id', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Coupons'] } }, controller.update.bind(controller) as any);
    fastify.delete('/:id', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Coupons'] } }, controller.remove.bind(controller) as any);
}