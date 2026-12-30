import { FastifyRequest, FastifyReply } from 'fastify';
import { NotificationService } from './notification.service.js';

export class NotificationController {
  constructor(private notificationService: NotificationService) {}

  async getUnreadCount(request: FastifyRequest, reply: FastifyReply) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const result = await this.notificationService.getUnreadCount(user.id, projectId);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async list(request: FastifyRequest<{ Querystring: { page?: string; limit?: string } }>, reply: FastifyReply) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const page = parseInt(request.query.page || '1', 10);
      const limit = parseInt(request.query.limit || '20', 10);
      const result = await this.notificationService.list(user.id, projectId, page, limit);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async markAsRead(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const user = request.user;
      const result = await this.notificationService.markAsRead(user.id, request.params.id);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async broadcast(request: FastifyRequest<{ Body: { title: string; body: string; type: string; targetType?: string; targetId?: string } }>, reply: FastifyReply) {
    try {
      const projectId = request.project?.id as string;
      const result = await this.notificationService.broadcast({ ...request.body, projectId });
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }
}
