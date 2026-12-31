import { FastifyRequest, FastifyReply } from 'fastify';
import { UserService } from './user.service.js';
import { parseMultipartForm } from '../../utils/upload.js';

export class UserController {
    constructor(private userService: UserService) { }

    async listUsers(request: FastifyRequest<{ Querystring: { status?: string; role?: string; page?: string; limit?: string; search?: string; } }>, reply: FastifyReply) {
        const page = parseInt(request.query.page || '1', 10);
        const limit = parseInt(request.query.limit || '10', 10);
        const result = await this.userService.listUsers({ status: request.query.status, role: request.query.role, page, limit, search: request.query.search, });
        return reply.send(result);
    }

    async getUserById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        const result = await this.userService.getUserById(request.params.id);
        if (!result.success) return reply.status(404).send(result);
        return reply.send(result);
    }

    async updateUser(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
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

        if (!updateData || typeof updateData !== 'object' ||
            ['firstName', 'lastName', 'email', 'bio', 'pushToken', 'avatar'].some(key =>
                updateData[key] != null && (typeof updateData[key] !== 'string' ||
                updateData[key].length > (key === 'avatar' ? 500 : key === 'bio' || key === 'pushToken' ? 10000 : 255))) ||
            (updateData.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(updateData.email.trim()))) {
            return reply.code(400).send({ success: false, error: 'Invalid profile' });
        }
        if (updateData.isEmailSubscribed !== undefined) {
            if (![true, false, 'true', 'false'].includes(updateData.isEmailSubscribed)) return reply.code(400).send({ success: false });
            updateData.isEmailSubscribed = String(updateData.isEmailSubscribed) === 'true';
        }
        const result = await this.userService.updateUser(targetId, updateData);
        return reply.code(result.success ? 200 : 404).send(result);
    }

}
