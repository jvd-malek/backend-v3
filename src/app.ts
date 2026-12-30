import { readConfig } from './config/env.js';
import Fastify from 'fastify';
import formbody from '@fastify/formbody';
import { registerAuth } from './plugins/auth.js';
import { registerDocs } from './plugins/docs.js';
import { registerUploads } from './plugins/uploads.js';
import { registerSecurity } from './plugins/security.js';
import { registerRoutes } from './routes.js';

export async function buildApp(config = readConfig()) {
  const app = Fastify({
    logger: {
      transport: {
        target: 'pino-pretty',
        options: { colorize: true },
      },
    },
  });

  await app.register(formbody);
  await registerSecurity(app);
  await registerAuth(app, config);
  await registerUploads(app, config);
  await registerDocs(app);
  await registerRoutes(app);
  return app;
}
