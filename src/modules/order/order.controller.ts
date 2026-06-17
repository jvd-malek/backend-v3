import { FastifyRequest, FastifyReply } from 'fastify';
import { OrderService } from './order.service';

export class OrderController {
    constructor(private orderService: OrderService) {}

    async list(request: FastifyRequest<{ Querystring: { page?: string; limit?: string; status?: string } }>, reply: FastifyReply) {
        try {
            const page = parseInt(request.query.page || '1', 10);
            const limit = parseInt(request.query.limit || '10', 10);
            const result = await this.orderService.list(page, limit, request.query.status);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async myOrders(request: FastifyRequest<{ Querystring: { page?: string; limit?: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const page = parseInt(request.query.page || '1', 10);
            const limit = parseInt(request.query.limit || '10', 10);
            const result = await this.orderService.myOrders(user.id, page, limit);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const result = await this.orderService.getById(request.params.id, user);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async create(request: FastifyRequest<{ Body: { items: Array<{ targetType: string; targetId: string; quantity: number }>; paymentMethod: string; couponCode?: string; address?: string; notes?: string; mobile?: string } }>, reply: FastifyReply) {
        try {
            const user = request.user;
            const result = await this.orderService.create(user.id, request.body);
            if (!result.success) return reply.status(400).send(result);
            return reply.status(201).send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }

    async verify(request: FastifyRequest<{ Querystring: { Authority: string; Status: string } }>, reply: FastifyReply) {
        try {
            const { Authority, Status } = request.query;

            if (Status !== 'OK') {
                return reply.redirect(`${process.env.FRONTEND_URL}/payment/failed`);
            }

            const result = await this.orderService.verify(Authority);

            if (!result.success) {
                return reply.redirect(`${process.env.FRONTEND_URL}/payment/failed`);
            }

            return reply.redirect(`${process.env.FRONTEND_URL}/payment/success?refId=${result.data?.refId}`);
        } catch (error) {
            request.log.error(error);
            return reply.redirect(`${process.env.FRONTEND_URL}/payment/failed`);
        }
    }

    async updateStatus(request: FastifyRequest<{ Params: { id: string }; Body: { status: string } }>, reply: FastifyReply) {
        try {
            const result = await this.orderService.updateStatus(request.params.id, request.body.status);
            if (!result.success) return reply.status(404).send(result);
            return reply.send(result);
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({ success: false, error: 'Internal server error' });
        }
    }
}