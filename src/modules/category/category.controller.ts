import { FastifyRequest, FastifyReply } from 'fastify';
import { CategoryService } from './category.service.js';

export class CategoryController {
  constructor(private categoryService: CategoryService) {}

  async getTree(request: FastifyRequest, reply: FastifyReply) {
    const projectId = request.project?.id as string;
    const result = await this.categoryService.getTree(projectId);
    return reply.send(result);
  }

  async getById(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    const projectId = request.project?.id as string;
    const result = await this.categoryService.getById(request.params.id, projectId);
    if (!result.success) return reply.status(404).send(result);
    return reply.send(result);
  }

  async create(
    request: FastifyRequest<{
      Body: { name: string; slug: string; parentId?: string; order?: number };
    }>,
    reply: FastifyReply
  ) {
    const projectId = request.project?.id as string;
    const result = await this.categoryService.create({ ...request.body, projectId });
    return reply.status(201).send(result);
  }

  async update(
    request: FastifyRequest<{
      Params: { id: string };
      Body: Partial<{ name: string; slug: string; parentId: string | null; order: number; isActive: boolean }>;
    }>,
    reply: FastifyReply
  ) {
    const projectId = request.project?.id as string;
    const result = await this.categoryService.update(request.params.id, projectId, request.body);
    if (!result.success) return reply.status(404).send(result);
    return reply.send(result);
  }

  async remove(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    const projectId = request.project?.id as string;
    const result = await this.categoryService.remove(request.params.id, projectId);
    if (!result.success) return reply.status(400).send(result);
    return reply.send(result);
  }
}
