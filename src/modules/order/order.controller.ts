import { FastifyRequest, FastifyReply } from 'fastify';
import { OrderService } from './order.service.js';

export class OrderController {
  constructor(private orderService: OrderService) {}

  async list(
    request: FastifyRequest<{
      Querystring: { page?: string; limit?: string; status?: string };
    }>,
    reply: FastifyReply
  ) {
    try {
      const page = parseInt(request.query.page || '1', 10);
      const limit = parseInt(request.query.limit || '10', 10);
      const projectId = request.project?.id as string;
      const result = await this.orderService.list(projectId, page, limit, request.query.status);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async myOrders(
    request: FastifyRequest<{
      Querystring: { page?: string; limit?: string };
    }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const page = parseInt(request.query.page || '1', 10);
      const limit = parseInt(request.query.limit || '10', 10);
      const result = await this.orderService.myOrders(user.id, projectId, page, limit);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async getById(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const result = await this.orderService.getById(request.params.id, projectId, user);
      if (!result.success) return reply.status(404).send(result);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async create(
    request: FastifyRequest<{
      Body: {
        items?: Array<{
          targetType: string;
          targetId: string;
          quantity: number;
          variantOptions?: string[];
        }>;
        fromCart?: boolean;
        paymentMethod: 'zarinpal' | 'torobpay' | 'manual';
        couponCode?: string;
        useAccountAddress?: boolean;
        address?: string;
        postalCode?: string;
        city?: string;
        province?: string;
        notes?: string;
      };
    }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const result = await this.orderService.create(user.id, projectId, request.body);
      if (!result.success) return reply.status(400).send(result);
      return reply.status(201).send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async updateStatus(
    request: FastifyRequest<{
      Params: { id: string };
      Body: { status: string };
    }>,
    reply: FastifyReply
  ) {
    try {
      const projectId = request.project?.id as string;
      const result = await this.orderService.updateStatus(request.params.id, projectId, request.body.status);
      if (!result.success) return reply.status(404).send(result);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }
}