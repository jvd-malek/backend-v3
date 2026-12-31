import { db } from '../db/index.js';
import { users } from '../db/schema/index.js';
import { and, eq, isNull } from 'drizzle-orm';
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
    async trusted(_request, payload) {
      const [account] = await db.select({ role: users.role }).from(users)
        .where(and(eq(users.id, payload.id), isNull(users.deletedAt), eq(users.status, 'active')));
      return !!account && account.role === payload.role;
    },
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
