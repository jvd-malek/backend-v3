import { FastifyInstance } from 'fastify';
import { SearchController } from './search.controller.js';
import { SearchService } from './search.service.js';
import { resolveProject } from '../../middlewares/resolveProject.js';

export async function searchRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);
  const searchService = new SearchService();
  const controller = new SearchController(searchService);

  fastify.get('/', { schema: { tags: ['Search'] } }, controller.search.bind(controller) as any);
  fastify.get('/suggest', { schema: { tags: ['Search'] } }, controller.suggest.bind(controller) as any);
}
