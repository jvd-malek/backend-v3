import { FastifyRequest, FastifyReply } from 'fastify';
import { BannerService } from './banner.service.js';
import { parseMultipartForm } from '../../utils/upload.js';

export class BannerController {
  constructor(private bannerService: BannerService) { }

  async list(request: FastifyRequest<{
    Querystring: {
      type?: string;
      position?: string;
      isActive?: string;
      page?: string;
      limit?: string;
    };
  }>, reply: FastifyReply) {
    try {
      const projectId = request.project?.id as string;

      if (!projectId) {
        return reply.status(400).send({
          success: false,
          error: 'Project ID is required'
        });
      }

      const page = parseInt(request.query.page || '1', 10);
      const limit = parseInt(request.query.limit || '10', 10);
      const isActive = request.query.isActive === 'true' ? true :
        request.query.isActive === 'false' ? false : undefined;

      const result = await this.bannerService.list(projectId, {
        type: request.query.type,
        position: request.query.position,
        isActive,
        page,
        limit,
      });

      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async getActive(request: FastifyRequest<{
    Querystring: {
      position?: string;
      limit?: string;
    };
  }>, reply: FastifyReply) {
    try {
      const projectId = request.project?.id as string;

      if (!projectId) {
        return reply.status(400).send({
          success: false,
          error: 'Project ID is required'
        });
      }

      const limit = parseInt(request.query.limit || '10', 10);

      const result = await this.bannerService.getActiveBanners(
        projectId,
        request.query.position,
        limit
      );

      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const projectId = request.project?.id as string;

      if (!projectId) {
        return reply.status(400).send({
          success: false,
          error: 'Project ID is required'
        });
      }

      const result = await this.bannerService.getById(request.params.id, projectId);
      if (!result.success) return reply.status(404).send(result);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    try {
      const projectId = request.project?.id as string;

      if (!projectId) {
        return reply.status(400).send({
          success: false,
          error: 'Project ID is required',
        });
      }

      const { upload, fields } = await parseMultipartForm(request, 'banners');

      const result = await this.bannerService.create({
        title: fields.title,
        description: fields.description,
        badge: fields.badge,
        type: fields.type,
        position: fields.position,
        imageUrl: upload?.filepath || undefined,
        linkUrl: fields.linkUrl,
        order: fields.order ? Number(fields.order) : undefined,
        isActive: fields.isActive === 'true' || fields.isActive === true,
        startsAt: fields.startsAt || null,
        expiresAt: fields.expiresAt || null,
        projectId,
      });

      return reply.status(201).send(result);
    } catch (error: any) {
      request.log.error(error);
      return reply.status(500).send({
        success: false,
        error: error.message || 'Internal server error',
      });
    }
  }

  async update(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    try {
      const projectId = request.project?.id as string;

      if (!projectId) {
        return reply.status(400).send({
          success: false,
          error: 'Project ID is required',
        });
      }

      const contentType = request.headers['content-type'] || '';
      let updateData: Record<string, any> = {};

      if (contentType.includes('multipart')) {
        const { upload, fields } = await parseMultipartForm(request, 'banners');

        // ── متنی ──
        if (fields.title !== undefined) updateData.title = fields.title;
        if (fields.description !== undefined) updateData.description = fields.description;
        if (fields.badge !== undefined) updateData.badge = fields.badge;
        if (fields.type !== undefined) updateData.type = fields.type;
        if (fields.position !== undefined) updateData.position = fields.position;
        if (fields.linkUrl !== undefined) updateData.linkUrl = fields.linkUrl;

        // ── عدد ──
        if (fields.order !== undefined) updateData.order = Number(fields.order);

        // ── boolean ──
        if (fields.isActive !== undefined) {
          updateData.isActive = fields.isActive === 'true' || fields.isActive === true;
        }

        // ── تاریخ ──
        if (fields.startsAt !== undefined) {
          updateData.startsAt = fields.startsAt || null;
        }
        if (fields.expiresAt !== undefined) {
          updateData.expiresAt = fields.expiresAt || null;
        }

        // ── فایل ──
        if (upload) updateData.imageUrl = upload.filepath;
      } else {
        updateData = request.body as Record<string, any>;
      }

      const result = await this.bannerService.update(
        request.params.id,
        projectId,
        updateData
      );

      if (!result.success) return reply.status(404).send(result);
      return reply.send(result);
    } catch (error: any) {
      request.log.error(error);
      return reply.status(500).send({
        success: false,
        error: error.message || 'Internal server error',
      });
    }
  }

  async remove(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const projectId = request.project?.id as string;

      if (!projectId) {
        return reply.status(400).send({
          success: false,
          error: 'Project ID is required'
        });
      }

      const result = await this.bannerService.remove(request.params.id, projectId);
      if (!result.success) return reply.status(404).send(result);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }
}