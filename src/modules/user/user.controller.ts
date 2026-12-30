import { FastifyRequest, FastifyReply } from 'fastify';
import { UserService } from './user.service.js';
import { parseMultipartForm } from '../../utils/upload.js';

export class UserController {
    constructor(private userService: UserService) { }

    async listUsers(request: FastifyRequest<{ Querystring: { role?: string; page?: string; limit?: string; search?: string; } }>, reply: FastifyReply) {
        try {
            const page = parseInt(request.query.page || '1', 10);
            const limit = parseInt(request.query.limit || '10', 10);
            const result = await this.userService.listUsers({ role: request.query.role, page, limit, search: request.query.search, });
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async getUserById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const result = await this.userService.getUserById(request.params.id);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async updateUser(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const targetId = request.params.id;

            if (user.role !== 'admin' && user.id !== targetId) {
                return reply.status(403).send({ success: false, error: 'Forbidden' });
            }

            const contentType = request.headers['content-type'] || '';
            let updateData: Record<string, any>;

            if (contentType.includes('multipart')) {
                const { upload, fields } = await parseMultipartForm(request, 'avatars');
                updateData = { ...fields };
                if (upload) updateData.avatar = upload.filepath;
            } else {
                updateData = request.body as Record<string, any>;
            }

            const result = await this.userService.updateUser(targetId, updateData);
            return reply.send(result);
        } catch (error: any) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: error.message || 'Internal server error' });
        }
    }

    async updateRole(request: FastifyRequest<{ Params: { id: string }; Body: { role: 'student' | 'instructor' | 'admin' } }>, reply: FastifyReply) {
        try {
            const result = await this.userService.updateRole(request.params.id, request.body.role);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async updateInstructorProfile(request: FastifyRequest<{ Params: { id: string }; Body: { resume?: string; instagram?: string; telegram?: string; website?: string; specialties?: string[] } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const targetId = request.params.id;

            if (user.role !== 'admin' && user.id !== targetId) {
                return reply.status(403).send({ success: false, error: 'Forbidden' });
            }

            const result = await this.userService.updateInstructorProfile(targetId, request.body);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}