import { FastifyRequest, FastifyReply } from 'fastify';
import { AuthService } from './auth.service.js';

export class AuthController {
  constructor(private authService: AuthService) { }

  async sendOtp(
    request: FastifyRequest<{ Body: { phone: string } }>,
    reply: FastifyReply
  ) {
    const result = await this.authService.sendOtp(request.body.phone);
    return reply.send(result);
  }

  async verifyOtp(
    request: FastifyRequest<{ Body: { phone: string; code: string } }>,
    reply: FastifyReply
  ) {
    const result = await this.authService.verifyOtp(
      request.body.phone,
      request.body.code,
      reply
    );
    if (!result.success) {
      return reply.status(400).send(result);
    }
    return reply.send(result);
  }

  async login(
    request: FastifyRequest<{ Body: { phone: string; password: string } }>,
    reply: FastifyReply
  ) {
    const result = await this.authService.login(
      request.body.phone,
      request.body.password,
      reply
    );
    if (!result.success) {
      return reply.status(401).send(result);
    }
    return reply.send(result);
  }

  async logout(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.authService.logout(reply);
    return reply.send(result);
  }

  async getMe(request: FastifyRequest, reply: FastifyReply) {
    const user = request.user;

    const result = await this.authService.getMe(user.id);

    if (!result.success) {
      return reply.status(404).send(result);
    }
    return reply.send(result);
  }
}
