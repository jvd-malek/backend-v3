import type { FastifyServerOptions } from 'fastify';

export function loggerOptions(production: boolean): FastifyServerOptions['logger'] {
  return {
    level: 'info',
    redact: {
      paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]',
        'password', 'token', 'otp', 'body', 'req.body', 'req.query'],
      remove: true,
    },
    serializers: {
      req: req => ({ method: req.method, url: req.url?.split('?')[0] }),
    },
    ...(!production && {
      transport: { target: 'pino-pretty', options: { colorize: true } },
    }),
  };
}
