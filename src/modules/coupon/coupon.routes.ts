import { FastifyInstance } from 'fastify';
import { CouponController } from './coupon.controller.js';
import { CouponService } from './coupon.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';
import { resolveProject } from '../../middlewares/resolveProject.js';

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