import { FastifyInstance } from 'fastify';
import { NotificationController } from './notification.controller';
import { NotificationService } from './notification.service';
import { verifyJWT } from '../../middlewares/auth';
import { isAdmin } from '../../middlewares/isAdmin';
import { resolveProject } from '../../middlewares/resolveProject';

export async function notificationRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);
  const service = new NotificationService();
  const controller = new NotificationController(service);

  fastify.get('/unread-count', { preHandler: [verifyJWT], schema: { tags: ['Notifications'] } }, controller.getUnreadCount.bind(controller) as any);
  fastify.get('/', { preHandler: [verifyJWT], schema: { tags: ['Notifications'] } }, controller.list.bind(controller) as any);
  fastify.patch('/:id/read', { preHandler: [verifyJWT], schema: { tags: ['Notifications'] } }, controller.markAsRead.bind(controller) as any);
  fastify.post('/broadcast', { preHandler: [verifyJWT, isAdmin], schema: { tags: ['Notifications'] } }, controller.broadcast.bind(controller) as any);
}
