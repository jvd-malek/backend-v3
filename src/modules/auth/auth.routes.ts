import { FastifyInstance } from 'fastify';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { SendOtpBody, VerifyOtpBody, LoginBody, AuthResponse, MeResponse } from './auth.schema.js';
import { verifyJWT } from '../../middlewares/auth.js';

export async function authRoutes(fastify: FastifyInstance) {
  const authService = new AuthService(fastify);
  const controller = new AuthController(authService);

  // POST /auth/send-otp
  fastify.post(
    '/send-otp',
    {
      schema: {
        tags: ['Auth'],
        body: SendOtpBody,
        response: { 200: AuthResponse },
      },
    },
    controller.sendOtp.bind(controller) as any
  );

  // POST /auth/verify-otp
  fastify.post(
    '/verify-otp',
    {
      schema: {
        tags: ['Auth'],
        body: VerifyOtpBody,
        response: { 200: AuthResponse },
      },
    },
    controller.verifyOtp.bind(controller) as any
  );

  // POST /auth/login
  fastify.post(
    '/login',
    {
      schema: {
        tags: ['Auth'],
        body: LoginBody,
        response: { 200: AuthResponse },
      },
    },
    controller.login.bind(controller) as any
  );

  // GET /auth/me
  fastify.get(
    '/me',
    {
      preHandler: [verifyJWT],
      schema: {
        tags: ['Auth'],
        response: { 200: MeResponse },
      },
    },
    controller.getMe.bind(controller) as any
  );

  fastify.post(
    '/logout',
    { preHandler: [verifyJWT], schema: { tags: ['Auth'] } },
    controller.logout.bind(controller) as any
  );
}
