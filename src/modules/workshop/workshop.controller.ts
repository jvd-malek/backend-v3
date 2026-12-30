import { FastifyRequest, FastifyReply } from 'fastify';
import { WorkshopService } from './workshop.service.js';
import { parseMultipartForm } from '../../utils/upload.js';

export class WorkshopController {
  constructor(private workshopService: WorkshopService) { }

  // ── لیست کلاس‌ها ──
  async list(
    request: FastifyRequest<{
      Querystring: {
        page?: string;
        limit?: string;
        sort?: string;
        status?: string;
        instructorId?: string;
        fromDate?: string;
        toDate?: string;
        search?: string;
        minPrice?: string;
        maxPrice?: string;
        hasDiscount?: string;
        hasCapacity?: string;
        minRating?: string;
        category?: string;
      };
    }>,
    reply: FastifyReply
  ) {
    try {
      const page = parseInt(request.query.page || '1', 10);
      const limit = parseInt(request.query.limit || '10', 10);
      const projectId = request.project?.id as string;

      const result = await this.workshopService.list({
        page,
        limit,
        sort: request.query.sort,
        status: request.query.status,
        instructorId: request.query.instructorId,
        fromDate: request.query.fromDate,
        toDate: request.query.toDate,
        search: request.query.search,
        minPrice: request.query.minPrice ? Number(request.query.minPrice) : undefined,
        maxPrice: request.query.maxPrice ? Number(request.query.maxPrice) : undefined,
        hasDiscount: request.query.hasDiscount === 'true',
        hasCapacity: request.query.hasCapacity === 'true',
        minRating: request.query.minRating ? Number(request.query.minRating) : undefined,
        projectId,
      });

      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  // ── دریافت جزئیات با ID ──
  async getById(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    try {
      let userId: string | undefined;
      try {
        await request.jwtVerify();
        userId = request.user?.id;
      } catch {
        // not logged in
      }

      const projectId = request.project?.id as string;
      const result = await this.workshopService.getById(
        request.params.id,
        projectId,
        userId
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

  // ── دریافت جزئیات با Slug ──
  async getBySlug(
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) {
    try {
      let userId: string | undefined;
      try {
        await request.jwtVerify();
        userId = request.user?.id;
      } catch {
        // not logged in
      }

      const projectId = request.project?.id as string;
      const result = await this.workshopService.getBySlug(
        request.params.slug,
        projectId,
        userId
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

  // ── ایجاد کلاس ──
  async create(request: FastifyRequest, reply: FastifyReply) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;

      if (user.role !== 'instructor' && user.role !== 'admin') {
        return reply.status(403).send({ success: false, error: 'Forbidden' });
      }

      const { upload, fields } = await parseMultipartForm(request, 'thumbnails');

      if (!fields.categoryId) {
        return reply.status(400).send({
          success: false,
          error: 'categoryId is required',
        });
      }

      if (!fields.startDate) {
        return reply.status(400).send({
          success: false,
          error: 'startDate is required',
        });
      }

      if (!fields.endDate) {
        return reply.status(400).send({
          success: false,
          error: 'endDate is required',
        });
      }

      const result = await this.workshopService.create({
        title: fields.title,
        slug: fields.slug,
        description: fields.description,
        thumbnail: upload?.filepath || undefined,
        price: Number(fields.price) || 0,
        maxCapacity: fields.maxCapacity ? Number(fields.maxCapacity) : undefined,
        startDate: new Date(fields.startDate),
        endDate: new Date(fields.endDate),
        location: fields.location,
        requirements: fields.requirements,
        projectId,
        instructorId: fields.instructorId || user.id,
        categoryId: fields.categoryId,
        discountPercent: fields.discountPercent ? Number(fields.discountPercent) : undefined,
        discountExpiresAt: fields.discountExpiresAt ? new Date(fields.discountExpiresAt) : undefined,
        styleId: fields.styleId || undefined,
        isPublished: fields.isPublished === 'true' || fields.isPublished === true || false,
      });

      return reply.status(201).send(result);
    } catch (error: any) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: error.message || 'Internal server error' });
    }
  }

  // ── بروزرسانی کلاس ──
  async update(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;

      const isAuthorized = await this.workshopService.isOwnerOrAdmin(
        request.params.id,
        user.id,
        user.role
      );

      if (!isAuthorized) {
        return reply.status(403).send({ success: false, error: 'Forbidden' });
      }

      const contentType = request.headers['content-type'] || '';
      let updateData: Record<string, any> = {};

      if (contentType.includes('multipart')) {
        const { upload, fields } = await parseMultipartForm(request, 'thumbnails');

        // ── متنی ──
        if (fields.title !== undefined) updateData.title = fields.title;
        if (fields.slug !== undefined) updateData.slug = fields.slug;
        if (fields.description !== undefined) updateData.description = fields.description;
        if (fields.location !== undefined) updateData.location = fields.location;
        if (fields.requirements !== undefined) updateData.requirements = fields.requirements;
        if (fields.categoryId !== undefined) updateData.categoryId = fields.categoryId;
        if (fields.instructorId !== undefined) updateData.instructorId = fields.instructorId;
        if (fields.status !== undefined) updateData.status = fields.status;
        if (fields.styleId !== undefined) updateData.styleId = fields.styleId || null;

        // ── عدد ──
        if (fields.price !== undefined) updateData.price = Number(fields.price) || 0;
        if (fields.maxCapacity !== undefined) {
          updateData.maxCapacity = fields.maxCapacity ? Number(fields.maxCapacity) : null;
        }
        if (fields.discountPercent !== undefined) {
          updateData.discountPercent = fields.discountPercent ? Number(fields.discountPercent) : null;
        }

        // ── boolean ──
        if (fields.isPublished !== undefined) {
          updateData.isPublished = fields.isPublished === 'true' || fields.isPublished === true;
        }

        // ── تاریخ ──
        if (fields.startDate !== undefined) updateData.startDate = new Date(fields.startDate);
        if (fields.endDate !== undefined) updateData.endDate = new Date(fields.endDate);
        if (fields.discountExpiresAt !== undefined) {
          updateData.discountExpiresAt = fields.discountExpiresAt
            ? new Date(fields.discountExpiresAt)
            : null;
        }

        // ── فایل ──
        if (upload) updateData.thumbnail = upload.filepath;
      } else {
        // ── JSON mode ──
        updateData = request.body as Record<string, any>;

        // ── تبدیل تاریخ ──
        if (updateData.startDate) updateData.startDate = new Date(updateData.startDate);
        if (updateData.endDate) updateData.endDate = new Date(updateData.endDate);
        if (updateData.discountExpiresAt) {
          updateData.discountExpiresAt = new Date(updateData.discountExpiresAt);
        }
      }

      const result = await this.workshopService.update(
        request.params.id,
        projectId,
        updateData
      );

      if (!result.success) {
        return reply.status(404).send(result);
      }

      return reply.send(result);
    } catch (error: any) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: error.message || 'Internal server error' });
    }
  }

  // ── حذف کلاس ──
  async remove(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    try {
      const projectId = request.project?.id as string;
      const result = await this.workshopService.remove(
        request.params.id,
        projectId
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

  // ── ثبت‌نام در کلاس ──
  async enroll(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const result = await this.workshopService.enroll(
        request.params.id,
        user.id
      );

      if (!result.success) {
        return reply.status(400).send(result);
      }

      return reply.status(201).send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  // ── لغو ثبت‌نام ──
  async cancelEnrollment(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const result = await this.workshopService.cancelEnrollment(
        request.params.id,
        user.id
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

  // ── کلاس‌های من ──
  async myEnrollments(
    request: FastifyRequest,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;

      const result = await this.workshopService.myEnrollments(
        user.id,
        projectId
      );

      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }
}