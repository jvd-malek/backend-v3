import { FastifyRequest, FastifyReply } from 'fastify';
import { ProgressService } from './progress.service.js';

export class ProgressController {
  constructor(private progressService: ProgressService) {}

  // ── مارک کردن جلسه به عنوان کامل ──
  async markComplete(
    request: FastifyRequest<{
      Body: { sessionId: string };
    }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const result = await this.progressService.markComplete(
        user.id,
        request.body.sessionId
      );
      
      if (!result.success) {
        return reply.status(400).send(result);
      }
      
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  // ── دریافت پیشرفت کل دوره ──
  async getCourseProgress(
    request: FastifyRequest<{ Params: { courseId: string } }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const result = await this.progressService.getCourseProgress(
        user.id,
        request.params.courseId
      );
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  // ── دریافت پیشرفت هر فصل ──
  async getChapterProgress(
    request: FastifyRequest<{ Params: { courseId: string } }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const result = await this.progressService.getChapterProgress(
        user.id,
        request.params.courseId
      );
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  // ── دریافت وضعیت یک جلسه ──
  async getSessionProgress(
    request: FastifyRequest<{ Params: { sessionId: string } }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const result = await this.progressService.getSessionProgress(
        user.id,
        request.params.sessionId
      );
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }
}