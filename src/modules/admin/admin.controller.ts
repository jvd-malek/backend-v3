import { FastifyRequest, FastifyReply } from 'fastify';
import { AdminService } from './admin.service';

export class AdminController {
  constructor(private adminService: AdminService) {}

  async salesReport(request: FastifyRequest<{ Querystring: { from?: string; to?: string; page?: string; limit?: string } }>, reply: FastifyReply) {
    try {
      const page = parseInt(request.query.page || '1', 10);
      const limit = parseInt(request.query.limit || '10', 10);
      const result = await this.adminService.getSalesReport(request.query.from, request.query.to, page, limit);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async enrollmentsReport(request: FastifyRequest<{ Querystring: { from?: string; to?: string; courseId?: string } }>, reply: FastifyReply) {
    try {
      const result = await this.adminService.getEnrollmentsReport(request.query.from, request.query.to, request.query.courseId);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async inventoryReport(request: FastifyRequest<{ Querystring: { productId?: string; type?: string; from?: string; to?: string } }>, reply: FastifyReply) {
    try {
      const result = await this.adminService.getInventoryReport(request.query.productId, request.query.type, request.query.from, request.query.to);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async usersReport(request: FastifyRequest<{ Querystring: { from?: string; to?: string } }>, reply: FastifyReply) {
    try {
      const result = await this.adminService.getUsersReport(request.query.from, request.query.to);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async topCourses(_request: FastifyRequest, reply: FastifyReply) {
    try {
      const result = await this.adminService.getTopCourses();
      return reply.send(result);
    } catch (error) {
      _request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async topProducts(_request: FastifyRequest, reply: FastifyReply) {
    try {
      const result = await this.adminService.getTopProducts();
      return reply.send(result);
    } catch (error) {
      _request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async topArticles(_request: FastifyRequest, reply: FastifyReply) {
    try {
      const result = await this.adminService.getTopArticles();
      return reply.send(result);
    } catch (error) {
      _request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async couponsReport(_request: FastifyRequest, reply: FastifyReply) {
    try {
      const result = await this.adminService.getCouponsReport();
      return reply.send(result);
    } catch (error) {
      _request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async lowStock(request: FastifyRequest<{ Querystring: { threshold?: string } }>, reply: FastifyReply) {
    try {
      const threshold = parseInt(request.query.threshold || '5', 10);
      const result = await this.adminService.getLowStock(threshold);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async applyCategoryDiscount(request: FastifyRequest<{ Params: { id: string }; Body: { discountPercent: number; expiresAt?: string } }>, reply: FastifyReply) {
    try {
      const result = await this.adminService.applyCategoryDiscount(request.params.id, request.body.discountPercent, request.body.expiresAt ? new Date(request.body.expiresAt) : undefined);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }
}
