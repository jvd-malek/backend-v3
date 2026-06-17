import { FastifyRequest, FastifyReply } from 'fastify';
import { ArticleService } from './article.service';

export class ArticleController {
    constructor(private articleService: ArticleService) {}

    async list(request: FastifyRequest<{ Querystring: { page?: string; limit?: string; sort?: string; category?: string } }>, reply: FastifyReply) {
        try {
            const page = parseInt(request.query.page || '1', 10);
            const limit = parseInt(request.query.limit || '10', 10);
            const result = await this.articleService.list({ page, limit, sort: request.query.sort, category: request.query.category });
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async getBySlug(request: FastifyRequest<{ Params: { slug: string } }>, reply: FastifyReply) {
        try {
            const result = await this.articleService.getBySlug(request.params.slug);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async create(request: FastifyRequest<{ Body: { title: string; slug: string; description: string; categoryId: string; readTime: number; thumbnail?: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            if (user.role !== 'instructor' && user.role !== 'admin') {
                return reply.status(403).send({ success: false, error: 'Forbidden' });
            }
            const result = await this.articleService.create(user.id, request.body);
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async update(request: FastifyRequest<{ Params: { id: string }; Body: Partial<{ title: string; slug: string; description: string; categoryId: string; readTime: number; thumbnail: string; isPublished: boolean }> }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const result = await this.articleService.update(request.params.id, user, request.body);
            if (!result.success) return reply.status(result.status || 400).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async remove(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const result = await this.articleService.remove(request.params.id);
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
            const result = await this.articleService.addSection(request.params.id, user, request.body);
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
            const result = await this.articleService.updateSection(request.params.sectionId, user, request.body);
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