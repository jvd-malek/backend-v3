import type { FastifyInstance, FastifyError } from 'fastify';

const messages: Record<number, string> = {
  400: 'Bad request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not found',
  409: 'Conflict', 413: 'Payload too large', 415: 'Unsupported media type',
  429: 'Too many requests',
};

export function registerErrors(app: FastifyInstance) {
  app.setNotFoundHandler((request, reply) => reply.code(404).send({
    success: false, error: messages[404], code: 'NOT_FOUND', requestId: request.id,
  }));

  app.setErrorHandler((cause, request, reply) => {
    const error = (cause instanceof Error ? cause : new Error()) as FastifyError;
    const status = error.statusCode;
    const statusCode = status && Number.isInteger(status) && status >= 400 && status < 600
      ? status : 500;
    const serverError = statusCode >= 500;
    const validation = error.validation?.[0];
    const code = serverError ? 'INTERNAL_ERROR' : validation ? 'VALIDATION_ERROR' : 'HTTP_' + statusCode;
    if (serverError) {
      // Keep raw exception messages, SQL and payment credentials out of logs.
      request.log.error({
        statusCode, route: request.routeOptions.url, method: request.method,
        type: error.name, location: error.stack?.split('\n').find(line => line.startsWith('    at ')),
      }, 'Request failed');
    }
    return reply.code(statusCode).send({
      success: false, code, requestId: request.id,
      error: serverError ? 'Internal server error' : validation ? 'Invalid input' : messages[statusCode] ?? 'Request failed',
      ...(validation && !serverError && {
        field: error.validationContext + validation.instancePath,
        rule: validation.keyword,
      }),
    });
  });
}
