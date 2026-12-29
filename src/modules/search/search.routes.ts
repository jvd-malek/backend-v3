import { FastifyInstance } from 'fastify';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';
import { resolveProject } from '../../middlewares/resolveProject';

export async function searchRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', resolveProject);
  const searchService = new SearchService();
  const controller = new SearchController(searchService);

  fastify.get('/', { schema: { tags: ['Search'] } }, controller.search.bind(controller) as any);
  fastify.get('/suggest', { schema: { tags: ['Search'] } }, controller.suggest.bind(controller) as any);
}
