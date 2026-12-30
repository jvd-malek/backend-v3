import { FastifyRequest, FastifyReply } from 'fastify';
import { db } from '../db/index.js';
import { projects } from '../db/schema/project.js';
import { eq } from 'drizzle-orm';

// ── تعریف تایپ برای request.project ──
declare module 'fastify' {
  interface FastifyRequest {
    project: {
      id: string;
      slug: string;
      name: string;
      frontendUrl: string;
      isActive: boolean;
      createdAt: Date;
    };
  }
}

export async function resolveProject(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const slug = request.headers['x-project-slug'] as string | undefined;
  if (!slug) {
    return reply.code(400).send({
      success: false,
      message: 'X-Project-Slug header is required',
    });
  }

  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.slug, slug))
    .limit(1);

  if (!project || !project.isActive) {
    return reply.code(404).send({
      success: false,
      message: 'Invalid or inactive project',
    });
  }

  request.project = project;
}