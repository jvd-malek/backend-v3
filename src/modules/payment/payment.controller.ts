import { FastifyRequest, FastifyReply } from 'fastify';
import { PaymentService } from './payment.service.js';
import { OrderService } from '../order/order.service.js';
import { db } from '../../db/index.js';
import { orders } from '../../db/schema/index.js';
import { and, eq } from 'drizzle-orm';

export class PaymentController {
    private orderService = new OrderService();
    constructor(private paymentService: PaymentService) { }

    // ── وب‌هوک ترب‌پی ──
    async torobpayCallback(
        request: FastifyRequest<{
            Body: {
                transactionId: string;
                state: 'OK' | 'FAILED';
                amount: string;
            };
        }>,
        reply: FastifyReply
    ) {
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

        try {
            const { transactionId, state, amount } = request.body;

            request.log.info('TorobPay Callback');

            // ── اعتبارسنجی ورودی ──
            if (!transactionId) {
                request.log.error('TorobPay callback');
                return reply.redirect(
                    `${frontendUrl}/checkout/verify?success=false&source=torobpay&reason=missing_transaction_id`
                );
            }

            // ── ۱. پرداخت ناموفق ──
            if (state !== 'OK') {
                request.log.info('TorobPay payment failed');
                return reply.redirect(
                    `${frontendUrl}/checkout/verify?success=false&source=torobpay`
                );
            }

            // ── ۲. تایید و تکمیل سفارش ──
            const result = await this.orderService.verifyAndFulfill('torobpay', {
                transactionId,
            });

            if (!result.success) {
                request.log.error('TorobPay verify failed');
                return reply.redirect(
                    `${frontendUrl}/checkout/verify?success=false&source=torobpay`
                );
            }

            // ── ۳. ریدایرکت به صفحه موفقیت ──
            request.log.info('TorobPay payment verified');
            return reply.redirect(
                `${frontendUrl}/checkout/verify?success=true&refId=${result.data!.refId}&orderId=${result.data!.orderId}`
            );

        } catch (error) {
            request.log.error('TorobPay callback error');
            return reply.redirect(
                `${frontendUrl}/checkout/verify?success=false&source=torobpay`
            );
        }
    }

    // ── وب‌هوک زرین‌پال ──
    async zarinpalCallback(
        request: FastifyRequest<{
            Querystring: {
                Authority: string;
                Status: string;
            };
        }>,
        reply: FastifyReply
    ) {
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

        try {
            const { Authority, Status } = request.query;

            request.log.info('ZarinPal Callback');

            // ── اعتبارسنجی ورودی ──
            if (!Authority) {
                request.log.error('ZarinPal callback');
                return reply.redirect(
                    `${frontendUrl}/checkout/verify?success=false&source=zarinpal&reason=missing_authority`
                );
            }

            // ── ۱. پرداخت ناموفق ──
            if (Status !== 'OK') {
                request.log.info('ZarinPal payment failed');
                return reply.redirect(
                    `${frontendUrl}/checkout/verify?success=false&source=zarinpal`
                );
            }

            // ── ۲. تایید و تکمیل سفارش ──
            const result = await this.orderService.verifyAndFulfill('zarinpal', {
                authority: Authority,
            });

            if (!result.success) {
                request.log.error('ZarinPal verify failed');
                return reply.redirect(
                    `${frontendUrl}/checkout/verify?success=false&source=zarinpal`
                );
            }

            // ── ۳. ریدایرکت به صفحه موفقیت ──
            request.log.info('ZarinPal payment verified');
            return reply.redirect(
                `${frontendUrl}/checkout/verify?success=true&refId=${result.data!.refId}&orderId=${result.data!.orderId}`
            );

        } catch (error) {
            request.log.error('ZarinPal callback error');
            return reply.redirect(
                `${frontendUrl}/checkout/verify?success=false&source=zarinpal`
            );
        }
    }

    // ── بررسی وضعیت پرداخت ──
    async status(
        request: FastifyRequest<{
            Querystring: {
                orderId?: string;
                authority?: string;
                paymentToken?: string;
            };
        }>,
        reply: FastifyReply
    ) {
          const { orderId, authority, paymentToken } = request.query;

          if (!orderId && !authority && !paymentToken) {
              return reply.status(400).send({
                  success: false,
                  error: 'orderId, authority, or paymentToken required',
              });
          }

          const conditions: any[] = [];

          if (orderId) {
              conditions.push(eq(orders.id, orderId));
          }
          if (authority) {
              conditions.push(eq(orders.authority, authority));
          }
          if (paymentToken) {
              conditions.push(eq(orders.torobpayPaymentToken, paymentToken));
          }

          const where = and(...conditions);

          const [order] = await db
              .select({
                  id: orders.id,
                  status: orders.status,
                  paymentStatus: orders.paymentStatus,
                  paymentMethod: orders.paymentMethod,
                  refId: orders.refId,
                  finalPrice: orders.finalPrice,
                  createdAt: orders.createdAt,
              })
              .from(orders)
              .where(where)
              .limit(1);

          if (!order) {
              return reply.status(404).send({
                  success: false,
                  error: 'Order not found',
              });
          }

          return reply.send({
              success: true,
              data: order,
          });

    }

    // ── بررسی صلاحیت ترب‌پی ──
    async checkTorobpayEligibility(
        request: FastifyRequest<{
            Querystring: { amount: string };
        }>,
        reply: FastifyReply
    ) {
          const amount = parseInt(request.query.amount, 10);
          if (isNaN(amount) || amount <= 0) {
              return reply.status(400).send({
                  success: false,
                  error: 'Invalid amount',
              });
          }

          // حداقل ۲۰۰,۰۰۰ ریال طبق داکیومنت ترب‌پی
          if (amount < 200000) {
              return reply.send({
                  success: true,
                  data: {
                      successful: true,
                      response: {
                          eligible: false,
                          title_message: 'پرداخت اقساطی با ترب‌پی',
                          description: 'مبلغ قابل پرداخت با ترب‌پی حداقل ۲۰۰,۰۰۰ ریال است',
                      },
                  },
              });
          }

          const result = await this.paymentService.checkEligibility('torobpay', amount);
          return reply.send({
              success: true,
              data: result,
          });

    }
}