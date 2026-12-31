import { FastifyRequest, FastifyReply } from 'fastify';
import { SearchQuery, SearchService } from './search.service.js';

export class SearchController {
  constructor(private searchService: SearchService) {}

  async search(
    request: FastifyRequest<{
      Querystring: {
        q?: string;
        type?: string;
        sort?: string;
        page?: string;
        limit?: string;
      };
    }>,
    reply: FastifyReply
  ) {
    const page = parseInt(request.query.page || '1', 10);
    const limit = parseInt(request.query.limit || '10', 10);
    const result = await this.searchService.search({
      q: request.query.q || '',
      sort: request.query.sort,
      type: (request.query.type as SearchQuery['type']) || 'all',
      page,
      limit,
    });
    return reply.send(result);
  }

  async suggest(
    request: FastifyRequest<{
      Querystring: { q?: string; limit?: string };
    }>,
    reply: FastifyReply
  ) {
    const limit = parseInt(request.query.limit || '5', 10);
    const result = await this.searchService.suggest({
      q: request.query.q || '',
      type: 'all',
      page: 1,
      limit,
    });
    return reply.send(result);
  }
}