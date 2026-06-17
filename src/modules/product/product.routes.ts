import { FastifyInstance } from 'fastify';
import { ProductController } from './product.controller';
import { ProductService } from './product.service';
import { verifyJWT } from '../../middlewares/auth';
import { isAdmin } from '../../middlewares/isAdmin';

export async function productRoutes(fastify: FastifyInstance) {
    const service = new ProductService();
    const controller = new ProductController(service);

    fastify.get('/', { schema: { tags: ['Products'] } }, controller.list.bind(controller) as any);
    fastify.get('/:id', { schema: { tags: ['Products'] } }, controller.getById.bind(controller) as any);

    fastify.post('/', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.create.bind(controller) as any);
    fastify.patch('/:id', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.update.bind(controller) as any);
    fastify.delete('/:id', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.remove.bind(controller) as any);

    fastify.post('/:id/images', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.addImage.bind(controller) as any);
    fastify.delete('/:id/images/:imageId', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.removeImage.bind(controller) as any);

    fastify.post('/:id/features', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.addFeature.bind(controller) as any);
    fastify.patch('/:id/features/:featureId', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.updateFeature.bind(controller) as any);
    fastify.delete('/:id/features/:featureId', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Products'] } }, controller.removeFeature.bind(controller) as any);
}