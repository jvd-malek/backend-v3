import { FastifyRequest, FastifyReply } from 'fastify';
import { CourseService } from './course.service.js';
import { parseMultipartForm } from '../../utils/upload.js';

export class CourseController {
    constructor(private courseService: CourseService) { }

    async list(
        request: FastifyRequest<{
            Querystring: {
                category?: string;
                level?: string;
                isFree?: string;
                status?: string;
                sort?: string;
                page?: string;
                limit?: string;
                search?: string;
                minPrice?: string;
                maxPrice?: string;
                hasDiscount?: string;
                minRating?: string;
            };
        }>,
        reply: FastifyReply
    ) {
        try {
            const page = parseInt(request.query.page || '1', 10);
            const limit = parseInt(request.query.limit || '10', 10);
            const projectId = request.project?.id as string;

            const result = await this.courseService.list({
                category: request.query.category,
                level: request.query.level,
                isFree: request.query.isFree,
                status: request.query.status,
                sort: request.query.sort,
                page,
                limit,
                search: request.query.search,
                minPrice: request.query.minPrice ? Number(request.query.minPrice) : undefined,
                maxPrice: request.query.maxPrice ? Number(request.query.maxPrice) : undefined,
                hasDiscount: request.query.hasDiscount === 'true',
                minRating: request.query.minRating ? Number(request.query.minRating) : undefined,
                projectId,
            });

            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            let userId: string | undefined;
            try {
                await request.jwtVerify();
                userId = request.user?.id;
            } catch {
                // not logged in, that's ok
            }
            const projectId = request.project?.id as string;
            const result = await this.courseService.getById(request.params.id, projectId, userId);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async getBySlug(request: FastifyRequest<{ Params: { slug: string } }>, reply: FastifyReply) {
        try {
            let userId: string | undefined;
            try {
                await request.jwtVerify();
                userId = request.user?.id;
            } catch {
                // not logged in, that's ok
            }
            const projectId = request.project?.id as string;
            const result = await this.courseService.getBySlug(request.params.slug, projectId, userId);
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
            const { upload, fields } = await parseMultipartForm(request, 'thumbnails');
            const result = await this.courseService.create({
                title: fields.title,
                slug: fields.slug,
                description: fields.description,
                instructorId: fields.instructorId,
                level: fields.level as 'beginner' | 'intermediate' | 'advanced',
                categoryId: fields.categoryId,
                duration: fields.duration,
                price: Number(fields.price) || 0,
                isFree: fields.isFree === 'true',
                accessType: (fields.accessType as 'free' | 'limited_free' | 'purchase') || 'purchase',
                status: (fields.status as 'draft' | 'coming_soon' | 'ongoing' | 'completed') || 'draft',
                thumbnail: upload?.filepath || '',
                isPublished: fields.isPublished === 'true' || fields.isPublished === true || false,
                discountPercent: fields.discountPercent ? Number(fields.discountPercent) : undefined,
                dailyFreeLimit: fields.dailyFreeLimit ? Number(fields.dailyFreeLimit) : undefined,
                projectId,
            });
            return reply.status(201).send(result);
        } catch (error: any) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: error.message || 'Internal server error' });
        }
    }

    async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const projectId = request.project?.id as string;
            const isAuthorized = await this.courseService.isOwnerOrAdmin(request.params.id, user.id, user.role);
            if (!isAuthorized) {
                return reply.status(403).send({ success: false, error: 'Forbidden' });
            }

            const contentType = request.headers['content-type'] || '';
            let updateData: Record<string, any>;

            if (contentType.includes('multipart')) {
                const { upload, fields } = await parseMultipartForm(request, 'thumbnails');
                updateData = { ...fields };
                if (upload) updateData.thumbnail = upload.filepath;
            } else {
                updateData = request.body as Record<string, any>;
            }

            const result = await this.courseService.update(request.params.id, projectId, updateData);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error: any) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: error.message || 'Internal server error' });
        }
    }

    async remove(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const projectId = request.project?.id as string;
            const result = await this.courseService.remove(request.params.id, projectId);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async watchFreeSession(
        request: FastifyRequest<{
            Params: { id: string };
            Body: { sessionId: string };
        }>,
        reply: FastifyReply
    ) {
        try {
            const user = request.user;
            const projectId = request.project?.id as string;

            const courseResult = await this.courseService.getById(
                request.params.id,
                projectId,
                user.id
            );

            if (!courseResult.success) {
                return reply.status(404).send(courseResult);
            }

            const result = await this.courseService.watchFreeSession(
                user.id,
                request.params.id,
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

    // ═══════════════════════════════════════════
    // CHAPTERS
    // ═══════════════════════════════════════════

    async getChapters(
        request: FastifyRequest<{ Params: { courseId: string } }>,
        reply: FastifyReply
    ) {
        try {
            const result = await this.courseService.getChapters(request.params.courseId);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async getChapterById(
        request: FastifyRequest<{ Params: { chapterId: string } }>,
        reply: FastifyReply
    ) {
        try {
            const result = await this.courseService.getChapterById(request.params.chapterId);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async createChapter(
        request: FastifyRequest<{
            Params: { courseId: string };
            Body: {
                title: string;
                description?: string;
                chapterOrder: number;
                isPublished?: boolean;
            };
        }>,
        reply: FastifyReply
    ) {
        try {
            const user = request.user;
            const isAuthorized = await this.courseService.isOwnerOrAdmin(
                request.params.courseId,
                user.id,
                user.role
            );

            if (!isAuthorized) {
                return reply.status(403).send({ success: false, error: 'Forbidden' });
            }

            const result = await this.courseService.createChapter({
                courseId: request.params.courseId,
                ...request.body,
            });

            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async updateChapter(
        request: FastifyRequest<{
            Params: { chapterId: string };
            Body: Partial<{
                title: string;
                description: string;
                chapterOrder: number;
                isPublished: boolean;
            }>;
        }>,
        reply: FastifyReply
    ) {
        try {
            const result = await this.courseService.updateChapter(
                request.params.chapterId,
                request.body
            );
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async removeChapter(
        request: FastifyRequest<{ Params: { chapterId: string } }>,
        reply: FastifyReply
    ) {
        try {
            const result = await this.courseService.removeChapter(request.params.chapterId);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}