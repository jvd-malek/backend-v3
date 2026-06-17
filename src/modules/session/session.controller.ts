import { FastifyRequest, FastifyReply } from 'fastify';
import { SessionService } from './session.service';
import { CourseService } from '../course/course.service';

interface CreateSessionBody {
    title: string;
    description?: string;
    contentType: 'video' | 'text';
    videoUrl?: string;
    imageUrl?: string;
    textContent?: string;
    duration?: number;
    order: number;
    isFree?: boolean;
}

interface UpdateSessionBody {
    title?: string;
    description?: string;
    contentType?: 'video' | 'text';
    videoUrl?: string;
    imageUrl?: string;
    textContent?: string;
    duration?: number;
    order?: number;
    isFree?: boolean;
    isPublished?: boolean;
}

export class SessionController {
    constructor(private sessionService: SessionService) {}

    async getByCourse(request: FastifyRequest<{ Params: { courseId: string } }>, reply: FastifyReply) {
        try {
            let userId: string | undefined;
            try {
                await request.jwtVerify();
                userId = request.user?.id;
            } catch {
                // not logged in
            }
            const result = await this.sessionService.getByCourse(request.params.courseId, userId);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async create(request: FastifyRequest<{ Params: { courseId: string }; Body: CreateSessionBody }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const courseService = new CourseService();
            const authorized = await courseService.isOwnerOrAdmin(request.params.courseId, user.id, user.role);
            if (!authorized) {
                return reply.status(403).send({ success: false, error: 'Forbidden' });
            }

            const result = await this.sessionService.create(request.params.courseId, request.body);
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async update(request: FastifyRequest<{ Params: { courseId: string; id: string }; Body: UpdateSessionBody }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const authorized = await this.sessionService.isOwnerOrAdmin(request.params.id, user.id, user.role);
            if (!authorized) {
                return reply.status(403).send({ success: false, error: 'Forbidden' });
            }

            const result = await this.sessionService.update(request.params.id, request.body);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async remove(request: FastifyRequest<{ Params: { courseId: string; id: string } }>, reply: FastifyReply) {
        try {
            const result = await this.sessionService.remove(request.params.id);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}