import { FastifyRequest, FastifyReply } from 'fastify';
import { ArticleService } from './article.service.js';
import { parseMultipartForm } from '../../utils/upload.js';

export class ArticleController {
    constructor(private articleService: ArticleService) { }

    async list(
        request: FastifyRequest<{
            Querystring: {
                page?: string;
                limit?: string;
                sort?: string;
                category?: string;
                search?: string;
                minReadTime?: string;
                maxReadTime?: string;
                minViews?: string;
                maxViews?: string;
                authorId?: string;
                minRating?: string;
            };
        }>,
        reply: FastifyReply
    ) {
        try {
            const page = parseInt(request.query.page || '1', 10);
            const limit = parseInt(request.query.limit || '10', 10);
            const projectId = request.project?.id as string;

            const result = await this.articleService.list({
                page,
                limit,
                sort: request.query.sort,
                category: request.query.category,
                search: request.query.search,
                minReadTime: request.query.minReadTime ? Number(request.query.minReadTime) : undefined,
                maxReadTime: request.query.maxReadTime ? Number(request.query.maxReadTime) : undefined,
                minViews: request.query.minViews ? Number(request.query.minViews) : undefined,
                maxViews: request.query.maxViews ? Number(request.query.maxViews) : undefined,
                authorId: request.query.authorId,
                minRating: request.query.minRating ? Number(request.query.minRating) : undefined,
                projectId,
            });

            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async getBySlug(request: FastifyRequest<{ Params: { slug: string } }>, reply: FastifyReply) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.articleService.getBySlug(request.params.slug, projectId);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async getById(
        request: FastifyRequest<{ Params: { id: string } }>,
        reply: FastifyReply
    ) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.articleService.getById(request.params.id, projectId);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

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

            const result = await this.articleService.create(projectId, {
                title: fields.title,
                slug: fields.slug,
                description: fields.description,
                categoryId: fields.categoryId,
                readTime: Number(fields.readTime) || 5,
                thumbnail: upload?.filepath || undefined,
                authorId: fields.authorId || user.id,
                isPublished: fields.isPublished === 'true' || fields.isPublished === true || false,
                styleId: fields.styleId || undefined,
            });

            return reply.status(201).send(result);
        } catch (error: any) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: error.message || 'Internal server error' });
        }
    }

    async update(
        request: FastifyRequest<{
            Params: { id: string };
        }>,
        reply: FastifyReply
    ) {
        try {
            const user = request.user;
            const projectId = request.project?.id as string;

            const contentType = request.headers['content-type'] || '';
            let updateData: Record<string, any> = {};

            if (contentType.includes('multipart')) {
                const { upload, fields } = await parseMultipartForm(request, 'thumbnails');

                // ── متنی ──
                if (fields.title !== undefined) updateData.title = fields.title;
                if (fields.slug !== undefined) updateData.slug = fields.slug;
                if (fields.description !== undefined) updateData.description = fields.description;
                if (fields.categoryId !== undefined) updateData.categoryId = fields.categoryId;
                if (fields.authorId !== undefined) updateData.authorId = fields.authorId;
                if (fields.styleId !== undefined) updateData.styleId = fields.styleId || null;

                // ── عدد ──
                if (fields.readTime !== undefined) {
                    updateData.readTime = Number(fields.readTime) || 5;
                }

                // ── boolean ──
                if (fields.isPublished !== undefined) {
                    updateData.isPublished = fields.isPublished === 'true' || fields.isPublished === true;
                }

                // ── فایل ──
                if (upload) updateData.thumbnail = upload.filepath;
            } else {
                updateData = request.body as Record<string, any>;
            }

            const result = await this.articleService.update(
                request.params.id,
                projectId,
                user,
                updateData
            );

            if (!result.success) {
                return reply.status(result.status || 400).send(result);
            }

            return reply.send(result);
        } catch (error: any) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: error.message || 'Internal server error' });
        }
    }

    async remove(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.articleService.remove(request.params.id, projectId);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async addSection(request: FastifyRequest<{ Params: { id: string }; Body: { title: string; content: string; imageUrl?: string; order: number } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const projectId = request.project?.id as string;
            const result = await this.articleService.addSection(request.params.id, projectId, user, request.body);
            if (!result.success) return reply.status(result.status || 400).send(result);
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async updateSection(request: FastifyRequest<{ Params: { id: string; sectionId: string }; Body: Partial<{ title: string; content: string; imageUrl: string; order: number }> }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const projectId = request.project?.id as string;
            const result = await this.articleService.updateSection(request.params.sectionId, projectId, user, request.body);
            if (!result.success) return reply.status(result.status || 400).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async deleteSection(request: FastifyRequest<{ Params: { id: string; sectionId: string } }>, reply: FastifyReply) {
        try {
            const result = await this.articleService.deleteSection(request.params.sectionId);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}