import { FastifyRequest, FastifyReply } from 'fastify';
import { CourseService } from './course.service';
import { parseMultipartForm } from '../../utils/upload';

export class CourseController {
    constructor(private courseService: CourseService) {}

    async list(request: FastifyRequest<{ Querystring: { category?: string; level?: string; isFree?: string; status?: string; sort?: string; page?: string; limit?: string } }>, reply: FastifyReply) {
        try {
            const page = parseInt(request.query.page || '1', 10);
            const limit = parseInt(request.query.limit || '10', 10);
            const result = await this.courseService.list({ ...request.query, page, limit });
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
            const result = await this.courseService.getById(request.params.id, userId);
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
            const { upload, fields } = await parseMultipartForm(request, 'thumbnails');
            const result = await this.courseService.create({
                title: fields.title,
                description: fields.description,
                instructorId: user.id,
                level: fields.level as 'beginner' | 'intermediate' | 'advanced',
                categoryId: fields.categoryId,
                duration: fields.duration,
                price: Number(fields.price) || 0,
                isFree: fields.isFree === 'true',
                accessType: (fields.accessType as 'free' | 'subscription' | 'purchase') || 'purchase',
                status: (fields.status as 'draft' | 'coming_soon' | 'ongoing' | 'completed') || 'draft',
                thumbnail: upload?.filepath || '',
                discountPercent: fields.discountPercent ? Number(fields.discountPercent) : undefined,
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

            const result = await this.courseService.update(request.params.id, updateData);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error: any) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: error.message || 'Internal server error' });
        }
    }

    async remove(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const result = await this.courseService.remove(request.params.id);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}