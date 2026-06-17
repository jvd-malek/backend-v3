import { FastifyRequest, FastifyReply } from 'fastify';

export interface OwnerCheckOptions {
  /** Extract the owner user id from request params */
  getOwnerId: (request: FastifyRequest) => string | Promise<string>;
}

/**
 * Middleware factory — checks if the authenticated user is the resource owner or an admin.
 */
export function isOwnerOrAdmin(options: OwnerCheckOptions) {
  return async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> => {
    const user = request.user as { id: string; role: string } | undefined;
    if (!user) {
      reply.status(401).send({
        success: false,
        error: 'Unauthorized',
        message: 'Authentication required',
      });
      return;
    }

    if (user.role === 'admin') return;

    const ownerId = await options.getOwnerId(request);
    if (user.id !== ownerId) {
      reply.status(403).send({
        success: false,
        error: 'Forbidden',
        message: 'You do not have permission to perform this action',
      });
    }
  };
}
