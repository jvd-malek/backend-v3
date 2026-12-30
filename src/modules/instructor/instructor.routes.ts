import { FastifyInstance } from 'fastify';
import { InstructorController } from './instructor.controller.js';
import { InstructorService } from './instructor.service.js';
import { resolveProject } from '../../middlewares/resolveProject.js';

export async function instructorRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);
  const service = new InstructorService();
  const controller = new InstructorController(service);

  // ── Public Routes ──
  fastify.get('/', { schema: { tags: ['Instructors'] } }, controller.list.bind(controller) as any);

  fastify.get('/:id', { schema: { tags: ['Instructors'] } }, controller.getById.bind(controller) as any);

  fastify.get('/:id/profile', { schema: { tags: ['Instructors'] } }, controller.getProfile.bind(controller) as any);

  fastify.get('/:id/full', { schema: { tags: ['Instructors'] } }, controller.getFullContent.bind(controller) as any);

  fastify.get('/:id/courses', { schema: { tags: ['Instructors'] } }, controller.getCourses.bind(controller) as any);

  fastify.get('/:id/workshops', { schema: { tags: ['Instructors'] } }, controller.getWorkshops.bind(controller) as any);

  fastify.get('/:id/articles', { schema: { tags: ['Instructors'] } }, controller.getArticles.bind(controller) as any);
}