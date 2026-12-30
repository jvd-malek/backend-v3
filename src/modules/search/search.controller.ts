import { FastifyRequest, FastifyReply } from 'fastify';
import { SearchQuery, SearchService } from './search.service.js';

export class SearchController {
  constructor(private searchService: SearchService) {}

  async search(
    request: FastifyRequest<{
      Querystring: {
        q?: string;
        type?: string;
        page?: string;
        limit?: string;
      };
    }>,
    reply: FastifyReply
  ) {
    const page = parseInt(request.query.page || '1', 10);
    const limit = parseInt(request.query.limit || '10', 10);
    const projectId = request.project?.id as string;

    const result = await this.searchService.search({
      q: request.query.q || '',
      type: (request.query.type as SearchQuery['type']) || 'all',
      page,
      limit,
      projectId,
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
    const projectId = request.project?.id as string;
    const result = await this.searchService.suggest({
      q: request.query.q || '',
      type: 'all',
      page: 1,
      limit,
      projectId,
    });
    return reply.send(result);
  }
}