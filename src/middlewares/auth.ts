import { FastifyRequest, FastifyReply } from 'fastify';

export async function verifyJWT(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    console.log(request);
    await request.jwtVerify();
  } catch {
    reply.status(401).send({
      success: false,
      error: 'Unauthorized',
      message: 'Invalid or expired token',
    });
  }
}
