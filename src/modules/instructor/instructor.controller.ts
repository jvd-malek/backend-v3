import { FastifyRequest, FastifyReply } from 'fastify';
import { InstructorService } from './instructor.service.js';

export class InstructorController {
  constructor(private instructorService: InstructorService) {}

  // ── لیست مدرسین ──
  async list(
    request: FastifyRequest<{
      Querystring: {
        page?: string;
        limit?: string;
        search?: string;
      };
    }>,
    reply: FastifyReply
  ) {
    const projectId = request.project?.id as string;
    const page = parseInt(request.query.page || '1', 10);
    const limit = parseInt(request.query.limit || '10', 10);

    const result = await this.instructorService.list({
      page,
      limit,
      projectId,
      search: request.query.search,
    });

    return reply.send(result);
  }

  // ── دریافت مدرس با ID ──
  async getById(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    const projectId = request.project?.id as string;
    const result = await this.instructorService.getById(request.params.id, projectId);
    if (!result.success) {
      return reply.status(404).send(result);
    }
    return reply.send(result);
  }

  // ── دریافت پروفایل مدرس ──
  async getProfile(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    const result = await this.instructorService.getProfile(request.params.id);
    if (!result.success) {
      return reply.status(404).send(result);
    }
    return reply.send(result);
  }

  // ── دریافت محتوای کامل یک مدرس ──
  async getFullContent(
    request: FastifyRequest<{
      Params: { id: string };
      Querystring: { limit?: string };
    }>,
    reply: FastifyReply
  ) {
    const projectId = request.project?.id as string;
    const limit = request.query.limit ? parseInt(request.query.limit, 10) : undefined;

    const result = await this.instructorService.getFullContent(
      request.params.id,
      projectId,
      limit
    );

    if (!result.success) {
      return reply.status(404).send(result);
    }
    return reply.send(result);
  }

  // ── دریافت دوره‌های یک مدرس ──
  async getCourses(
    request: FastifyRequest<{
      Params: { id: string };
      Querystring: { limit?: string };
    }>,
    reply: FastifyReply
  ) {
    const projectId = request.project?.id as string;
    const limit = request.query.limit ? parseInt(request.query.limit, 10) : undefined;

    const result = await this.instructorService.getCourses(
      request.params.id,
      projectId,
      limit
    );

    return reply.send(result);
  }

  // ── دریافت ورکشاپ‌های یک مدرس ──
  async getWorkshops(
    request: FastifyRequest<{
      Params: { id: string };
      Querystring: { limit?: string };
    }>,
    reply: FastifyReply
  ) {
    const projectId = request.project?.id as string;
    const limit = request.query.limit ? parseInt(request.query.limit, 10) : undefined;

    const result = await this.instructorService.getWorkshops(
      request.params.id,
      projectId,
      limit
    );

    return reply.send(result);
  }

  // ── دریافت مقالات یک مدرس ──
  async getArticles(
    request: FastifyRequest<{
      Params: { id: string };
      Querystring: { limit?: string };
    }>,
    reply: FastifyReply
  ) {
    const projectId = request.project?.id as string;
    const limit = request.query.limit ? parseInt(request.query.limit, 10) : undefined;

    const result = await this.instructorService.getArticles(
      request.params.id,
      projectId,
      limit
    );

    return reply.send(result);
  }
}