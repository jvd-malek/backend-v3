import { FastifyInstance } from 'fastify';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';

export async function searchRoutes(fastify: FastifyInstance) {
  const searchService = new SearchService();
  const controller = new SearchController(searchService);

  fastify.get('/', { schema: { tags: ['Search'] } }, controller.search.bind(controller) as any);
}
