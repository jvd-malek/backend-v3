import { FastifyRequest, FastifyReply } from 'fastify';
import { NotificationService } from './notification.service.js';

export class NotificationController {
  constructor(private notificationService: NotificationService) {}

  async getUnreadCount(request: FastifyRequest, reply: FastifyReply) {
    const user = request.user;
    const projectId = request.project?.id as string;
    const result = await this.notificationService.getUnreadCount(user.id, projectId);
    return reply.send(result);
  }

  async list(request: FastifyRequest<{ Querystring: { page?: string; limit?: string } }>, reply: FastifyReply) {
    const user = request.user;
    const projectId = request.project?.id as string;
    const page = parseInt(request.query.page || '1', 10);
    const limit = parseInt(request.query.limit || '20', 10);
    const result = await this.notificationService.list(user.id, projectId, page, limit);
    return reply.send(result);
  }

  async markAsRead(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const user = request.user;
    const result = await this.notificationService.markAsRead(user.id, request.params.id);
    return reply.send(result);
  }

  async broadcast(request: FastifyRequest<{ Body: { title: string; body: string; type: string; targetType?: string; targetId?: string } }>, reply: FastifyReply) {
    const projectId = request.project?.id as string;
    const result = await this.notificationService.broadcast({ ...request.body, projectId });
    return reply.send(result);
  }
}
