import { FastifyRequest, FastifyReply } from 'fastify';
import { EnrollmentService } from './enrollment.service.js';

export class EnrollmentController {
  constructor(private enrollmentService: EnrollmentService) {}

  async enroll(
    request: FastifyRequest<{ Body: { courseId: string } }>,
    reply: FastifyReply
  ) {
    const user = request.user;
    const projectId = request.project?.id as string;
    const result = await this.enrollmentService.enroll(user.id, projectId, request.body.courseId);
    if (!result.success) return reply.status(400).send(result);
    return reply.status(201).send(result);
  }

  async getMyEnrollments(request: FastifyRequest, reply: FastifyReply) {
    const user = request.user;
    const projectId = request.project?.id as string;
    const result = await this.enrollmentService.getMyEnrollments(user.id, projectId);
    return reply.send(result);
  }
}
