import { FastifyRequest, FastifyReply } from 'fastify';
import { ProgressService } from './progress.service';

export class ProgressController {
  constructor(private progressService: ProgressService) {}

  async upsert(
    request: FastifyRequest<{
      Body: { sessionId: string; watchedSeconds: number; isCompleted: boolean };
    }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const result = await this.progressService.upsert(
        user.id,
        request.body.sessionId,
        request.body.watchedSeconds,
        request.body.isCompleted
      );
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async getByCourse(
    request: FastifyRequest<{ Params: { courseId: string } }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const result = await this.progressService.getByCourse(user.id, request.params.courseId);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }
}
