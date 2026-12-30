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

            console.log('📥 TorobPay Callback:', { transactionId, state, amount });

            // ── اعتبارسنجی ورودی ──
            if (!transactionId) {
                console.error('❌ TorobPay callback: missing transactionId');
                return reply.redirect(
                    `${frontendUrl}/checkout/verify?success=false&source=torobpay&reason=missing_transaction_id`
                );
            }

            // ── ۱. پرداخت ناموفق ──
            if (state !== 'OK') {
                console.log('❌ TorobPay payment failed: state =', state);
                return reply.redirect(
                    `${frontendUrl}/checkout/verify?success=false&source=torobpay`
                );
            }

            // ── ۲. تایید و تکمیل سفارش ──
            const result = await this.orderService.verifyAndFulfill('torobpay', {
                transactionId,
            });

            if (!result.success) {
                console.error('❌ TorobPay verify failed:', result.error);
                return reply.redirect(
                    `${frontendUrl}/checkout/verify?success=false&source=torobpay`
                );
            }

            // ── ۳. ریدایرکت به صفحه موفقیت ──
            console.log('✅ TorobPay payment verified:', result.data);
            return reply.redirect(
                `${frontendUrl}/checkout/verify?success=true&refId=${result.data!.refId}&orderId=${result.data!.orderId}`
            );

        } catch (error) {
            console.error('❌ TorobPay callback error:', error);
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

            console.log('📥 ZarinPal Callback:', { Authority, Status });

            // ── اعتبارسنجی ورودی ──
            if (!Authority) {
                console.error('❌ ZarinPal callback: missing Authority');
                return reply.redirect(
                    `${frontendUrl}/checkout/verify?success=false&source=zarinpal&reason=missing_authority`
                );
            }

            // ── ۱. پرداخت ناموفق ──
            if (Status !== 'OK') {
                console.log('❌ ZarinPal payment failed: Status =', Status);
                return reply.redirect(
                    `${frontendUrl}/checkout/verify?success=false&source=zarinpal`
                );
            }

            // ── ۲. تایید و تکمیل سفارش ──
            const result = await this.orderService.verifyAndFulfill('zarinpal', {
                authority: Authority,
            });

            if (!result.success) {
                console.error('❌ ZarinPal verify failed:', result.error);
                return reply.redirect(
                    `${frontendUrl}/checkout/verify?success=false&source=zarinpal`
                );
            }

            // ── ۳. ریدایرکت به صفحه موفقیت ──
            console.log('✅ ZarinPal payment verified:', result.data);
            return reply.redirect(
                `${frontendUrl}/checkout/verify?success=true&refId=${result.data!.refId}&orderId=${result.data!.orderId}`
            );

        } catch (error) {
            console.error('❌ ZarinPal callback error:', error);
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
        try {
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

        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({
                success: false,
                error: 'Internal server error',
            });
        }
    }

    // ── بررسی صلاحیت ترب‌پی ──
    async checkTorobpayEligibility(
        request: FastifyRequest<{
            Querystring: { amount: string };
        }>,
        reply: FastifyReply
    ) {
        try {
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

        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({
                success: false,
                error: 'Internal server error',
            });
        }
    }
}