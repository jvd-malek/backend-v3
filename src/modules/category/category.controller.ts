import { FastifyRequest, FastifyReply } from 'fastify';
import { CategoryService } from './category.service';

export class CategoryController {
  constructor(private categoryService: CategoryService) {}

  async getTree(_request: FastifyRequest, reply: FastifyReply) {
    try {
      const result = await this.categoryService.getTree();
      return reply.send(result);
    } catch (error) {
      _request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async getById(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    try {
      const result = await this.categoryService.getById(request.params.id);
      if (!result.success) return reply.status(404).send(result);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async create(
    request: FastifyRequest<{
      Body: { name: string; slug: string; parentId?: string; order?: number };
    }>,
    reply: FastifyReply
  ) {
    try {
      const result = await this.categoryService.create(request.body);
      return reply.status(201).send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async update(
    request: FastifyRequest<{
      Params: { id: string };
      Body: Partial<{ name: string; slug: string; parentId: string | null; order: number; isActive: boolean }>;
    }>,
    reply: FastifyReply
  ) {
    try {
      const result = await this.categoryService.update(request.params.id, request.body);
      if (!result.success) return reply.status(404).send(result);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async remove(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    try {
      const result = await this.categoryService.remove(request.params.id);
      if (!result.success) return reply.status(400).send(result);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }
}
