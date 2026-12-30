import { FastifyRequest, FastifyReply } from 'fastify';
import { AuthService } from './auth.service.js';

export class AuthController {
  constructor(private authService: AuthService) { }

  async sendOtp(
    request: FastifyRequest<{ Body: { phone: string } }>,
    reply: FastifyReply
  ) {
    try {
      const result = await this.authService.sendOtp(request.body.phone);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({
        success: false,
        error: 'Internal server error',
      });
    }
  }

  async verifyOtp(
    request: FastifyRequest<{ Body: { phone: string; code: string } }>,
    reply: FastifyReply
  ) {
    try {
      const result = await this.authService.verifyOtp(
        request.body.phone,
        request.body.code,
        reply
      );
      if (!result.success) {
        return reply.status(400).send(result);
      }
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({
        success: false,
        error: 'Internal server error',
      });
    }
  }

  async login(
    request: FastifyRequest<{ Body: { phone: string; password: string } }>,
    reply: FastifyReply
  ) {
    try {
      const result = await this.authService.login(
        request.body.phone,
        request.body.password,
        reply
      );
      if (!result.success) {
        return reply.status(401).send(result);
      }
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({
        success: false,
        error: 'Internal server error',
      });
    }
  }

  async logout(request: FastifyRequest, reply: FastifyReply) {
    try {
      const result = await this.authService.logout(reply);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({
        success: false,
        error: 'Internal server error',
      });
    }
  }

  async getMe(request: FastifyRequest, reply: FastifyReply) {
    try {
      const user = request.user;
      console.log(" ---------- " + user.id + " ---------- ");

      const result = await this.authService.getMe(user.id);
      console.log( result.success ?  result.data?.phone : " ---------- none ---------");

      if (!result.success) {
        return reply.status(404).send(result);
      }
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({
        success: false,
        error: 'Internal server error',
      });
    }
  }
}
