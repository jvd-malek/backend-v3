import { FastifyRequest, FastifyReply } from 'fastify';

export async function isAdmin(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const user = request.user as { id: string; role: string } | undefined;
  if (!user || user.role !== 'admin') {
    reply.status(403).send({
      success: false,
      error: 'Forbidden',
      message: 'Admin access required',
    });
  }
}
