import { FastifyInstance } from 'fastify';
import { PaymentController } from './payment.controller.js';
import { PaymentService } from './payment.service.js';

export async function paymentRoutes(fastify: FastifyInstance) {
  const paymentService = new PaymentService();
  const controller = new PaymentController(paymentService);

  // ── وب‌هوک ترب‌پی (عمومی، بدون احراز هویت، بدون rate limit) ──
  fastify.post(
    '/payment/torobpay/callback',
    {
      config: {
        rateLimit: false,  // ✅ وب‌هوک نباید rate limit بشه
      },
      schema: {
        tags: ['Payment'],
        summary: 'TorobPay payment callback webhook',
        description: 'دریافت نتیجه پرداخت از ترب‌پی (application/x-www-form-urlencoded)',
      },
    },
    controller.torobpayCallback.bind(controller) as any
  );

  // ── وب‌هوک زرین‌پال (عمومی، بدون احراز هویت، بدون rate limit) ──
  fastify.get(
    '/payment/zarinpal/callback',
    {
      config: {
        rateLimit: false,  // ✅ وب‌هوک نباید rate limit بشه
      },
      schema: {
        tags: ['Payment'],
        summary: 'ZarinPal payment callback',
        description: 'دریافت نتیجه پرداخت از زرین‌پال (query params)',
      },
    },
    controller.zarinpalCallback.bind(controller) as any
  );

  // ── بررسی وضعیت پرداخت ──
  fastify.get(
    '/payment/status',
    {
      schema: {
        tags: ['Payment'],
        summary: 'Check payment status',
        description: 'بررسی وضعیت پرداخت با orderId یا authority یا paymentToken',
      },
    },
    controller.status.bind(controller) as any
  );

  // ── بررسی صلاحیت ترب‌پی ──
  fastify.get(
    '/payment/torobpay/eligible',
    {
      schema: {
        tags: ['Payment'],
        summary: 'Check TorobPay eligibility',
        description: 'بررسی امکان استفاده از پرداخت اقساطی ترب‌پی (حداقل ۲۰۰,۰۰۰ ریال)',
      },
    },
    controller.checkTorobpayEligibility.bind(controller) as any
  );
}