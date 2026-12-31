import { listQueries } from '../../shared/lists.js';
import { FastifyInstance } from 'fastify';
import { SearchController } from './search.controller.js';
import { SearchService } from './search.service.js';

export async function searchRoutes(fastify: FastifyInstance) {
  const searchService = new SearchService();
  const controller = new SearchController(searchService);

  fastify.get('/', { schema: { querystring: listQueries.search, tags: ['Search'] } }, controller.search.bind(controller) as any);
  fastify.get('/suggest', { schema: { querystring: listQueries.suggest, tags: ['Search'] } }, controller.suggest.bind(controller) as any);
}
