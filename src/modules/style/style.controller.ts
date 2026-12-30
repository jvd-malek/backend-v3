import { FastifyRequest, FastifyReply } from 'fastify';
import { CreateStyleData, StyleService } from './style.service.js';
import { parseMultipartForm } from '../../utils/upload.js';

export class StyleController {
    constructor(private styleService: StyleService) { }

    // ── لیست استایل‌ها ──
    async list(request: FastifyRequest, reply: FastifyReply) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.styleService.list(projectId);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async listForAdmin(
        request: FastifyRequest<{
            Querystring: { isActive?: string };
        }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;

            const isActive =
                request.query.isActive === 'true'
                    ? true
                    : request.query.isActive === 'false'
                        ? false
                        : undefined;

            const result = await this.styleService.listForAdmin(projectId, isActive);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply
                .status(500)
                .send({ success: false, error: 'Internal server error' });
        }
    }

    // ── دریافت استایل با اسلاگ ──
    async getBySlug(
        request: FastifyRequest<{ Params: { slug: string } }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.styleService.getBySlug(request.params.slug, projectId);
            if (!result.success) {
                return reply.status(404).send(result);
            }
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    // ── دریافت استایل با ID ──
    async getById(
        request: FastifyRequest<{ Params: { id: string } }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.styleService.getById(request.params.id, projectId);
            if (!result.success) {
                return reply.status(404).send(result);
            }
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    // ── دریافت محتوای کامل یک استایل ──
    async getFullContent(
        request: FastifyRequest<{
            Params: { slug: string };
            Querystring: { limit?: string };
        }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;
            const limit = request.query.limit ? parseInt(request.query.limit, 10) : undefined;

            const styleResult = await this.styleService.getBySlug(request.params.slug, projectId);
            if (!styleResult.success || !styleResult.data) {
                return reply.status(404).send({
                    success: false,
                    error: 'Style not found'
                });
            }

            const result = await this.styleService.getFullStyleContent(
                styleResult.data.id,
                projectId,
                limit
            );

            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    // ── دریافت دوره‌های یک استایل ──
    async getCourses(
        request: FastifyRequest<{
            Params: { slug: string };
            Querystring: { limit?: string };
        }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;
            const limit = request.query.limit ? parseInt(request.query.limit, 10) : undefined;

            const styleResult = await this.styleService.getBySlug(request.params.slug, projectId);
            if (!styleResult.success || !styleResult.data) {
                return reply.status(404).send({
                    success: false,
                    error: 'Style not found'
                });
            }

            const result = await this.styleService.getCoursesByStyle(
                styleResult.data.id,
                projectId,
                limit
            );

            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    // ── دریافت ورکشاپ‌های یک استایل ──
    async getWorkshops(
        request: FastifyRequest<{
            Params: { slug: string };
            Querystring: { limit?: string };
        }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;
            const limit = request.query.limit ? parseInt(request.query.limit, 10) : undefined;

            const styleResult = await this.styleService.getBySlug(request.params.slug, projectId);
            if (!styleResult.success || !styleResult.data) {
                return reply.status(404).send({
                    success: false,
                    error: 'Style not found'
                });
            }

            const result = await this.styleService.getWorkshopsByStyle(
                styleResult.data.id,
                projectId,
                limit
            );

            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    // ── دریافت مقالات یک استایل ──
    async getArticles(
        request: FastifyRequest<{
            Params: { slug: string };
            Querystring: { limit?: string };
        }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;
            const limit = request.query.limit ? parseInt(request.query.limit, 10) : undefined;

            const styleResult = await this.styleService.getBySlug(request.params.slug, projectId);
            if (!styleResult.success || !styleResult.data) {
                return reply.status(404).send({
                    success: false,
                    error: 'Style not found'
                });
            }

            const result = await this.styleService.getArticlesByStyle(
                styleResult.data.id,
                projectId,
                limit
            );

            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    // ── ایجاد استایل ──
    async create(request: FastifyRequest, reply: FastifyReply) {
        try {
            const projectId = request.project?.id as string;

            const contentType = request.headers['content-type'] || '';
            let data: {
                name?: string;
                slug?: string;
                description?: string;
                order?: number;
                isActive?: boolean;
                thumbnail?: string;
            } = {};

            if (contentType.includes('multipart')) {
                const { upload, fields } = await parseMultipartForm(request, 'styles');

                data = {
                    name: fields.name,
                    slug: fields.slug,
                    description: fields.description,
                    order: fields.order !== undefined ? Number(fields.order) : undefined,
                    isActive:
                        fields.isActive !== undefined
                            ? fields.isActive === 'true' || fields.isActive === true
                            : true,
                    thumbnail: upload?.filepath || undefined,
                };
            } else {
                data = request.body as any;
            }


            if (!data.name || !data.slug) {
                return reply.status(400).send({
                    success: false,
                    error: 'name and slug are required',
                });
            }

            const result = await this.styleService.create({
                name: data.name,
                slug: data.slug,
                description: data.description,
                thumbnail: data.thumbnail,
                order: data.order,
                isActive: data.isActive,
                projectId,
            });

            return reply.status(201).send(result);
        } catch (error: any) {
            request.log.error(error);
            return reply
                .status(500)
                .send({ success: false, error: error.message || 'Internal server error' });
        }
    }

    // ── بروزرسانی استایل ──
    async update(
        request: FastifyRequest<{ Params: { id: string } }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;

            const contentType = request.headers['content-type'] || '';
            let updateData: Record<string, any> = {};

            if (contentType.includes('multipart')) {
                const { upload, fields } = await parseMultipartForm(request, 'styles');

                if (fields.name !== undefined) updateData.name = fields.name;
                if (fields.slug !== undefined) updateData.slug = fields.slug;
                if (fields.description !== undefined)
                    updateData.description = fields.description;

                if (fields.order !== undefined)
                    updateData.order = Number(fields.order);

                if (fields.isActive !== undefined) {
                    updateData.isActive =
                        fields.isActive === 'true' || fields.isActive === true;
                }

                if (upload) updateData.thumbnail = upload.filepath;
            } else {
                updateData = request.body as Record<string, any>;
            }

            const result = await this.styleService.update(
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
            return reply
                .status(500)
                .send({ success: false, error: error.message || 'Internal server error' });
        }
    }

    // ── حذف استایل ──
    async remove(
        request: FastifyRequest<{ Params: { id: string } }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.styleService.remove(request.params.id, projectId);
            if (!result.success) {
                return reply.status(404).send(result);
            }
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}