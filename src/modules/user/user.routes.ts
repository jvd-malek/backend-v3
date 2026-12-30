import { FastifyInstance } from 'fastify';
import { UserController } from './user.controller.js';
import { UserService } from './user.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';

export async function userRoutes(fastify: FastifyInstance) {
  const userService = new UserService();
  const controller = new UserController(userService);

  // GET /users — admin only
  fastify.get(
    '/',
    { preHandler: [verifyJWT, isAdmin] as any, schema: { tags: ['Users'] } },
    controller.listUsers.bind(controller) as any
  );

  // GET /users/:id — admin only
  fastify.get(
    '/:id',
    { preHandler: [verifyJWT, isAdmin] as any, schema: { tags: ['Users'] } },
    controller.getUserById.bind(controller) as any
  );

  // PATCH /users/:id — own profile or admin
  fastify.patch(
    '/:id',
    { preHandler: [verifyJWT] as any, schema: { tags: ['Users'] } },
    controller.updateUser.bind(controller) as any
  );

  // PATCH /users/:id/role — admin only
  fastify.patch(
    '/:id/role',
    { preHandler: [verifyJWT, isAdmin] as any, schema: { tags: ['Users'] } },
    controller.updateRole.bind(controller) as any
  );

  // PATCH /instructors/:id/profile — own profile or admin
  fastify.patch(
    '/instructors/:id/profile',
    { preHandler: [verifyJWT] as any, schema: { tags: ['Users'] } },
    controller.updateInstructorProfile.bind(controller) as any
  );
}