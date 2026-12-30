import { FastifyRequest, FastifyReply } from 'fastify';
import { AdminService } from './admin.service.js';

export class AdminController {
  constructor(private adminService: AdminService) { }

  async salesReport(request: FastifyRequest<{ Querystring: { from?: string; to?: string; page?: string; limit?: string } }>, reply: FastifyReply) {
    const page = parseInt(request.query.page || '1', 10);
    const limit = parseInt(request.query.limit || '10', 10);
    const result = await this.adminService.getSalesReport(request.query.from, request.query.to, page, limit);
    return reply.send(result);
  }

  async enrollmentsReport(request: FastifyRequest<{ Querystring: { from?: string; to?: string; courseId?: string } }>, reply: FastifyReply) {
    const result = await this.adminService.getEnrollmentsReport(request.query.from, request.query.to, request.query.courseId);
    return reply.send(result);
  }

  async inventoryReport(request: FastifyRequest<{ Querystring: { productId?: string; type?: string; from?: string; to?: string } }>, reply: FastifyReply) {
    const result = await this.adminService.getInventoryReport(request.query.productId, request.query.type, request.query.from, request.query.to);
    return reply.send(result);
  }

  async usersReport(request: FastifyRequest<{ Querystring: { from?: string; to?: string } }>, reply: FastifyReply) {
    const result = await this.adminService.getUsersReport(request.query.from, request.query.to);
    return reply.send(result);
  }

  async topCourses(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.adminService.getTopCourses();
    return reply.send(result);
  }

  async topProducts(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.adminService.getTopProducts();
    return reply.send(result);
  }

  async topArticles(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.adminService.getTopArticles();
    return reply.send(result);
  }

  async couponsReport(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.adminService.getCouponsReport();
    return reply.send(result);
  }

  async lowStock(request: FastifyRequest<{ Querystring: { threshold?: string } }>, reply: FastifyReply) {
    const threshold = parseInt(request.query.threshold || '5', 10);
    const result = await this.adminService.getLowStock(threshold);
    return reply.send(result);
  }

  async applyCategoryDiscount(request: FastifyRequest<{ Params: { id: string }; Body: { discountPercent: number; expiresAt?: string } }>, reply: FastifyReply) {
    const result = await this.adminService.applyCategoryDiscount(request.params.id, request.body.discountPercent, request.body.expiresAt ? new Date(request.body.expiresAt) : undefined);
    return reply.send(result);
  }

 async searchUsers(
  request: FastifyRequest<{ Querystring: { q: string } }>,
  reply: FastifyReply
) {
  const result = await this.adminService.searchUsers(request.query.q);
  return reply.send(result);
}

  async createUser(
    request: FastifyRequest<{
      Body: {
        name: string;
        phone: string;
        address?: string;
        city?: string;
        province?: string;
        postalCode?: string;
      };
    }>,
    reply: FastifyReply
  ) {
    const result = await this.adminService.createUserByAdmin(request.body);
    if (!result.success) return reply.status(400).send(result);
    return reply.status(201).send(result);
  }

  async createManualOrder(
    request: FastifyRequest<{
      Body: {
        userId: string;
        items: Array<{
          targetType: string;
          targetId: string;
          quantity: number;
          variantOptions?: string[];
        }>;
        address?: string;
        city?: string;
        province?: string;
        postalCode?: string;
        notes?: string;
      };
    }>,
    reply: FastifyReply
  ) {
    const adminId = request.user.id;
    const result = await this.adminService.createManualOrder(
      adminId,
      request.body
    );
    if (!result.success) return reply.status(400).send(result);
    return reply.status(201).send(result);
  }
}
