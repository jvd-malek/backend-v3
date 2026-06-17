import { FastifyRequest, FastifyReply } from 'fastify';
import { SearchQuery, SearchService } from './search.service';

export class SearchController {
  constructor(private searchService: SearchService) {}

  async search(
    request: FastifyRequest<{
      Querystring: { q?: string; type?: string; page?: string; limit?: string };
    }>,
    reply: FastifyReply
  ) {
    try {
      const page = parseInt(request.query.page || '1', 10);
      const limit = parseInt(request.query.limit || '10', 10);
      const result = await this.searchService.search({
        q: request.query.q || '',
        type: (request.query.type as SearchQuery['type']) || 'all',
        page,
        limit,
      });
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }
}
