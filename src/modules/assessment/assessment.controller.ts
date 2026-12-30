import { FastifyRequest, FastifyReply } from 'fastify';
import { AssessmentService } from './assessment.service.js';
import { parseMultipartForm } from '../../utils/upload.js';

export class AssessmentController {
  constructor(private assessmentService: AssessmentService) { }

  async checkFreeSlot(request: FastifyRequest, reply: FastifyReply) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;

      const result = await this.assessmentService.checkFreeSlot(user.id, projectId);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  // ── دریافت ارزیابی‌های من ──
  async getMyAssessments(request: FastifyRequest, reply: FastifyReply) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;

      const result = await this.assessmentService.getMyAssessments(user.id, projectId);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  // ── دریافت یک ارزیابی ──
  async getById(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const result = await this.assessmentService.getById(request.params.id, user.id);

      if (!result.success) {
        return reply.status(404).send(result);
      }

      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  // ── ایجاد ارزیابی ──
  async create(request: FastifyRequest, reply: FastifyReply) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;

      const { upload, fields } = await parseMultipartForm(request, 'assessments');

      if (!upload) {
        return reply.status(400).send({ success: false, error: 'عکس دستخط الزامی است' });
      }

      const result = await this.assessmentService.create({
        userId: user.id,
        projectId,
        fullName: fields.fullName,
        phone: fields.phone || user.phone,
        handwritingImage: upload.filepath,
        description: fields.description,
      });

      if (!result.success) {
        return reply.status(400).send(result);
      }

      return reply.status(201).send(result);
    } catch (error: any) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: error.message || 'Internal server error' });
    }
  }

  // ── لیست ارزیابی‌ها (ادمین) ──
  async list(
    request: FastifyRequest<{
      Querystring: {
        status?: string;
        page?: string;
        limit?: string;
      };
    }>,
    reply: FastifyReply
  ) {
    try {
      const projectId = request.project?.id as string;
      const page = parseInt(request.query.page || '1', 10);
      const limit = parseInt(request.query.limit || '10', 10);

      const result = await this.assessmentService.list(projectId, {
        status: request.query.status,
        page,
        limit,
      });

      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  // ── بروزرسانی وضعیت (ادمین) ──
  async updateStatus(
    request: FastifyRequest<{
      Params: { id: string };
      Body: { status: 'pending' | 'reviewing' | 'completed' | 'cancelled' };
    }>,
    reply: FastifyReply
  ) {
    try {
      const projectId = request.project?.id as string;

      const result = await this.assessmentService.updateStatus(
        request.params.id,
        projectId,
        request.body.status
      );

      if (!result.success) {
        return reply.status(404).send(result);
      }

      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  // ── ثبت نتیجه (ادمین) ──
  async addResult(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    try {
      const projectId = request.project?.id as string;

      const contentType = request.headers['content-type'] || '';
      let body: { text: string; file?: string; score?: number };

      if (contentType.includes('multipart')) {
        const { upload, fields } = await parseMultipartForm(request, 'assessments');

        body = {
          text: fields.text,
          score: fields.score !== undefined ? Number(fields.score) : undefined,
          file: upload?.filepath || undefined,
        };
      } else {
        body = request.body as any;
      }

      const result = await this.assessmentService.addResult(
        request.params.id,
        projectId,
        body
      );

      if (!result.success) {
        return reply.status(404).send(result);
      }

      return reply.send(result);
    } catch (error: any) {
      request.log.error(error);
      return reply
        .status(500)
        .send({ success: false, error: error.message || 'Internal server error' });
    }
  }
}