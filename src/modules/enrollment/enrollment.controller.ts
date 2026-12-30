import { FastifyRequest, FastifyReply } from 'fastify';
import { EnrollmentService } from './enrollment.service.js';

export class EnrollmentController {
  constructor(private enrollmentService: EnrollmentService) {}

  async enroll(
    request: FastifyRequest<{ Body: { courseId: string } }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const result = await this.enrollmentService.enroll(user.id, projectId, request.body.courseId);
      if (!result.success) return reply.status(400).send(result);
      return reply.status(201).send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async getMyEnrollments(request: FastifyRequest, reply: FastifyReply) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const result = await this.enrollmentService.getMyEnrollments(user.id, projectId);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }
}
