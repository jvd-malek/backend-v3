import { FastifyRequest, FastifyReply } from 'fastify';
import { SessionService } from './session.service.js';

export class SessionController {
    constructor(private sessionService: SessionService) { }

    // ── دریافت جلسات یک دوره ──
    async getByCourse(
        request: FastifyRequest<{ Params: { courseId: string } }>,
        reply: FastifyReply
    ) {
        let userId: string | undefined;
        try {
            await request.jwtVerify();
            userId = request.user?.id;
        } catch {
            // not logged in
        }

        const result = await this.sessionService.getByCourse(
            request.params.courseId,
            userId
        );
        return reply.send(result);
    }

    // ── دریافت یک جلسه با دسترسی ──
    async getByIdWithAccess(
        request: FastifyRequest<{
            Params: { courseSlug: string; sessionId: string };
        }>,
        reply: FastifyReply
    ) {
        let userId: string | undefined;
        try {
            await request.jwtVerify();
            userId = request.user?.id;
        } catch {
            // not logged in
        }

        const projectId = request.project?.id as string;

        const result = await this.sessionService.getByIdWithAccess(
            request.params.sessionId,
            request.params.courseSlug,
            projectId,
            userId
        );

        if (!result.success) {
            return reply.status(403).send(result);
        }

        return reply.send(result);
    }

    // ── ایجاد جلسه ──
    async create(
        request: FastifyRequest<{
            Params: { courseId: string };
            Body: {
                title: string;
                description?: string;
                contentType: 'video' | 'text';
                videoUrl?: string;
                duration?: number;
                sessionOrder: number;
                isFree?: boolean;
                chapterId?: string;
            };
        }>,
        reply: FastifyReply
    ) {
        const user = request.user;
        const isAuthorized = await this.sessionService.isOwnerOrAdmin(
            request.params.courseId,
            user.id,
            user.role
        );

        if (!isAuthorized) {
            return reply.status(403).send({ success: false, error: 'Forbidden' });
        }

        const result = await this.sessionService.create(
            request.params.courseId,
            request.body
        );
        return reply.status(201).send(result);
    }

    // ── بروزرسانی جلسه ──
    async update(
        request: FastifyRequest<{
            Params: { courseId: string; sessionId: string };
            Body: {
                title?: string;
                description?: string;
                contentType?: 'video' | 'text';
                videoUrl?: string;
                duration?: number;
                sessionOrder?: number;
                isFree?: boolean;
                isPublished?: boolean;
                chapterId?: string | null;
            };
        }>,
        reply: FastifyReply
    ) {
        const user = request.user;
        const isAuthorized = await this.sessionService.isOwnerOrAdmin(
            request.params.sessionId,
            user.id,
            user.role
        );

        if (!isAuthorized) {
            return reply.status(403).send({ success: false, error: 'Forbidden' });
        }

        const result = await this.sessionService.update(
            request.params.sessionId,
            request.body
        );

        if (!result.success) {
            return reply.status(404).send(result);
        }

        return reply.send(result);
    }

    // ── حذف جلسه ──
    async remove(
        request: FastifyRequest<{ Params: { courseId: string; sessionId: string } }>,
        reply: FastifyReply
    ) {
        const result = await this.sessionService.remove(request.params.sessionId);

        if (!result.success) {
            return reply.status(404).send(result);
        }

        return reply.send(result);
    }
}