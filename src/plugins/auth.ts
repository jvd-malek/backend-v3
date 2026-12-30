import type { FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import type { AppConfig } from '../config/env.js';

export async function registerAuth(app: FastifyInstance, config: AppConfig) {
  // ── COOKIE ──
  await app.register(cookie, {
    secret: config.cookieSecret,
    parseOptions: {
      httpOnly: true,
      secure: config.production,
      sameSite: 'strict'
    }
  });

  // ── JWT ──
  await app.register(jwt, {
    secret: config.jwtSecret,
    sign: { expiresIn: config.jwtExpiresIn },
    cookie: {
      cookieName: 'token',
      signed: false,
    },
    verify: {
      extractToken: (request) => {
        // اول هدر رو چک کن، بعد کوکی
        const authHeader = request.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
          return authHeader.substring(7);
        }
        return request.cookies?.token;
      }
    }
  });
}
