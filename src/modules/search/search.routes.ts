import { Type } from '@sinclair/typebox';
import { recordClick } from '../../shared/search/log.js';
import { listQueries } from '../../shared/lists.js';
import { FastifyInstance } from 'fastify';
import { SearchController } from './search.controller.js';
import { SearchService } from './search.service.js';

export async function searchRoutes(fastify: FastifyInstance) {
  const uuid = Type.String({ format: 'uuid' });
  fastify.post<{ Params: { id: string }; Body: { productId: string } }>('/:id/click', {
    schema: { params: Type.Object({ id: uuid }), body: Type.Object({ productId: uuid }) },
  }, async (request, reply) => {
    const success = await recordClick(request.params.id, request.body.productId);
    return reply.code(success ? 200 : 404).send({ success });
  });
  const searchService = new SearchService();
  const controller = new SearchController(searchService);

  fastify.get('/', { schema: { querystring: listQueries.search, tags: ['Search'] } }, controller.search.bind(controller) as any);
  fastify.get('/suggest', { schema: { querystring: listQueries.suggest, tags: ['Search'] } }, controller.suggest.bind(controller) as any);
}
