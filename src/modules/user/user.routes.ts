import { Type, type Static } from '@sinclair/typebox';
import { FastifyInstance } from 'fastify';
import { UserController } from './user.controller.js';
import { UserService } from './user.service.js';
import { verifyJWT } from '../../middlewares/auth.js';
import { isAdmin } from '../../middlewares/isAdmin.js';

export async function userRoutes(fastify: FastifyInstance) {
  const params = Type.Object({ id: Type.String({ format: 'uuid' }) });
  const userService = new UserService();
  const controller = new UserController(userService);

  // GET /users — admin only
  fastify.get(
    '/',
    { preHandler: [verifyJWT, isAdmin] as any, schema: { tags: ['Users'], querystring: Type.Object({
      status: Type.Optional(Type.String({ enum: ['active','suspended'] })),
      role: Type.Optional(Type.String({ enum: ['admin','user'] })),
      search: Type.Optional(Type.String({ maxLength: 255 })),
      page: Type.Optional(Type.String({ pattern: '^[1-9][0-9]{0,6}$' })),
      limit: Type.Optional(Type.String({ pattern: '^([1-9][0-9]?|100)$' })),
    }) } },
    controller.listUsers.bind(controller) as any
  );

  // GET /users/:id — admin only
  fastify.get(
    '/:id',
    { preHandler: [verifyJWT, isAdmin] as any, schema: { tags: ['Users'], params } },
    controller.getUserById.bind(controller) as any
  );

  // PATCH /users/:id — own profile or admin
  fastify.patch(
    '/:id',
    { preHandler: [verifyJWT] as any, schema: { tags: ['Users'], params } },
    controller.updateUser.bind(controller) as any
  );

  type Params = Static<typeof params>;
  const preHandler = [verifyJWT, isAdmin];
  const role = Type.Object({ role: Type.Union([Type.Literal('user'), Type.Literal('admin')]) });
  const status = Type.Object({ status: Type.Union([Type.Literal('active'), Type.Literal('suspended')]) });
  async function change(actor: string, id: string, values: Parameters<UserService['change']>[1]) {
    if (actor === id) throw Object.assign(new Error('Self management'), { statusCode: 403 });
    const result = await userService.change(id, values);
    if (!result.success) throw Object.assign(new Error('Missing user'), { statusCode: 404 });
    return result;
  }
  fastify.patch<{ Params: Params; Body: Static<typeof role> }>('/:id/role',
    { preHandler, schema: { params, body: role } },
    req => change(req.user.id, req.params.id, { role: req.body.role }));
  fastify.patch<{ Params: Params; Body: Static<typeof status> }>('/:id/status',
    { preHandler, schema: { params, body: status } },
    req => change(req.user.id, req.params.id, { status: req.body.status }));
  fastify.delete<{ Params: Params }>('/:id', { preHandler, schema: { params } },
    req => change(req.user.id, req.params.id, { deletedAt: new Date() }));

  const link = Type.String({ maxLength: 500 });
  const profile = Type.Partial(Type.Object({
    resume: Type.String(), instagram: link, telegram: link, website: link,
    specialties: Type.Array(Type.String()), isPublished: Type.Boolean(),
    displayOrder: Type.Integer({ minimum: 0, maximum: 2147483647 }),
  }), { additionalProperties: false, minProperties: 1 });
  fastify.patch<{ Params: Params; Body: Static<typeof profile> }>('/instructors/:id/profile',
    { preHandler, schema: { params, body: profile } },
    async (req, reply) => {
      const result = await userService.updateInstructorProfile(req.params.id, req.body);
      return reply.code(result.success ? 200 : 404).send(result);
    });
}
