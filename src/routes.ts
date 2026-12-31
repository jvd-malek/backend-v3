import { validateList } from './shared/lists.js';
import { addressRoutes } from './modules/user/address.js';
import type { FastifyInstance } from 'fastify';
import { authRoutes } from './modules/auth/auth.routes.js';
import { userRoutes } from './modules/user/user.routes.js';
import { categoryRoutes } from './modules/category/category.routes.js';
import { courseRoutes } from './modules/course/course.routes.js';
import { sessionRoutes } from './modules/session/session.routes.js';
import { enrollmentRoutes } from './modules/enrollment/enrollment.routes.js';
import { searchRoutes } from './modules/search/search.routes.js';
import { articleRoutes } from './modules/article/article.routes.js';
import { productRoutes } from './modules/product/product.routes.js';
import { cartRoutes } from './modules/cart/cart.routes.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { notificationRoutes } from './modules/notification/notification.routes.js';
import { commentRoutes } from './modules/comment/comment.routes.js';
import { couponRoutes } from './modules/coupon/coupon.routes.js';
import { faqRoutes } from './modules/faq/faq.routes.js';
import { ratingRoutes } from './modules/rating/rating.routes.js';
import { subscriptionRoutes } from './modules/subscription/subscription.routes.js';
import { ticketRoutes } from './modules/ticket/ticket.routes.js';
import { wishlistRoutes } from './modules/wishlist/wishlist.routes.js';
import { workshopRoutes } from './modules/workshop/workshop.routes.js';
import { bannerRoutes } from './modules/banner/banner.routes.js';
import { styleRoutes } from './modules/style/style.routes.js';
import { instructorRoutes } from './modules/instructor/instructor.routes.js';
import { assessmentRoutes } from './modules/assessment/assessment.routes.js';
import { paymentRoutes } from './modules/payment/payment.routes.js';
import { orderRoutes } from './modules/order/order.routes.js';

export async function registerRoutes(app: FastifyInstance) {
  // ── API Routes ──
  await app.register(
    async (api) => {
      api.addHook('preHandler', validateList);
      await api.register(authRoutes, { prefix: '/auth' });
      await api.register(addressRoutes);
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
}
