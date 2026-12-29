import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import formbody from '@fastify/formbody';

// Routes
import { authRoutes } from './modules/auth/auth.routes';
import { userRoutes } from './modules/user/user.routes';
import { categoryRoutes } from './modules/category/category.routes';
import { courseRoutes } from './modules/course/course.routes';
import { sessionRoutes } from './modules/session/session.routes';
import { enrollmentRoutes } from './modules/enrollment/enrollment.routes';
import { searchRoutes } from './modules/search/search.routes';
import { articleRoutes } from './modules/article/article.routes';
import { productRoutes } from './modules/product/product.routes';
import { cartRoutes } from './modules/cart/cart.routes';
import { adminRoutes } from './modules/admin/admin.routes';
import { notificationRoutes } from './modules/notification/notification.routes';
import { commentRoutes } from './modules/comment/comment.routes';
import { couponRoutes } from './modules/coupon/coupon.routes';
import { faqRoutes } from './modules/faq/faq.routes';
import { ratingRoutes } from './modules/rating/rating.routes';
import { subscriptionRoutes } from './modules/subscription/subscription.routes';
import { ticketRoutes } from './modules/ticket/ticket.routes';
import { wishlistRoutes } from './modules/wishlist/wishlist.routes';
import { workshopRoutes } from './modules/workshop/workshop.routes';
import { bannerRoutes } from './modules/banner/banner.routes';
import { styleRoutes } from './modules/style/style.routes';
import { instructorRoutes } from './modules/instructor/instructor.routes';
import { assessmentRoutes } from './modules/assessment/assessment.routes';
import { paymentRoutes } from './modules/payment/payment.routes';
import { orderRoutes } from './modules/order/order.routes';

// ── Cron Jobs ──
import './cron/subscription.cron';
import './cron/notification.cron';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function buildApp() {
  const app = Fastify({
    logger: {
      transport: {
        target: 'pino-pretty',
        options: { colorize: true },
      },
    },
  });

  await app.register(formbody);

  // ── Security ──
  await app.register(helmet, { contentSecurityPolicy: false });

  await app.register(cors, {
    origin: true,
    credentials: true,
  });

  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
  });

  // ── COOKIE ──
  await app.register(cookie, {
    secret: process.env.COOKIE_SECRET || 'some-secret-key',
    parseOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict'
    }
  });

  // ── JWT ──
  await app.register(jwt, {
    secret: process.env.JWT_SECRET || 'your-super-secret-jwt-key',
    sign: { expiresIn: process.env.JWT_EXPIRES_IN || '60d' },
    cookie: {
      cookieName: 'token',  // ← اسم کوکی رو عوض کن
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

  // ── Multipart ──
  await app.register(multipart, {
    limits: {
      fileSize: 5 * 1024 * 1024, // 5 MB
      files: 1,
    },
  });

  // ── Static files ──
  const uploadsPath = path.resolve(process.env.UPLOADS_PATH || './uploads');
  await app.register(fastifyStatic, {
    root: uploadsPath,
    prefix: '/uploads/',
    decorateReply: false,
    setHeaders: (res) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  });

  // ── Swagger ──
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Rang Negar API',
        description: 'REST API for Rang Negar educational platform',
        version: '1.0.0',
      },
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
    },
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
  });

  // ── API Routes ──
  await app.register(
    async (api) => {
      await api.register(authRoutes, { prefix: '/auth' });
      await api.register(userRoutes, { prefix: '/users' });
      await api.register(categoryRoutes, { prefix: '/categories' });
      await api.register(courseRoutes, { prefix: '/courses' });
      await api.register(sessionRoutes, { prefix: '' }); // sessions have nested paths
      await api.register(enrollmentRoutes, { prefix: '/enrollments' });
      await api.register(searchRoutes, { prefix: '/search' });
      await api.register(articleRoutes, { prefix: '/articles' });
      await api.register(productRoutes, { prefix: '/products' });
      await api.register(cartRoutes, { prefix: '/cart' });
      await api.register(adminRoutes, { prefix: '/admin' });
      await api.register(notificationRoutes, { prefix: '/notifications' });
      await api.register(commentRoutes, { prefix: '/comments' });
      await api.register(couponRoutes, { prefix: '/coupons' });
      await api.register(faqRoutes, { prefix: '/faqs' });
      await api.register(ratingRoutes, { prefix: '/ratings' });
      await api.register(subscriptionRoutes, { prefix: '/subscriptions' });
      await api.register(ticketRoutes, { prefix: '/tickets' });
      await api.register(wishlistRoutes, { prefix: '/wishlist' });
      await api.register(workshopRoutes, { prefix: '/workshops' });
      await api.register(bannerRoutes, { prefix: '/banners' });
      await api.register(styleRoutes, { prefix: '/styles' });
      await api.register(instructorRoutes, { prefix: '/instructors' });
      await api.register(assessmentRoutes, { prefix: '/assessments' });
      await api.register(paymentRoutes, { prefix: '' });
      await api.register(orderRoutes, { prefix: '/orders' });
    },
    { prefix: '/api' }
  );

  // ── Health check ──
  app.get('/api/health', async () => ({
    success: true,
    message: 'OK',
    timestamp: new Date().toISOString(),
  }));

  return app;
}

// ── Start ──
const start = async () => {
  try {
    const app = await buildApp();
    const port = parseInt(process.env.PORT || '3010', 10);

    await app.listen({ port, host: '0.0.0.0' });
    console.log(`🚀 Server running on http://localhost:${port}`);
    console.log(`📚 API docs at http://localhost:${port}/docs`);
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

start();
