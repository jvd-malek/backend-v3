import { FastifyRequest, FastifyReply } from 'fastify';
import { CartService } from './cart.service';

export class CartController {
  constructor(private cartService: CartService) {}

  async getCart(request: FastifyRequest, reply: FastifyReply) {
    try {
      const user = request.user;
      const result = await this.cartService.getCart(user.id);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async addItem(request: FastifyRequest<{ Body: { targetType: string; targetId: string; quantity?: number } }>, reply: FastifyReply) {
    try {
      const user = request.user;
      const result = await this.cartService.addItem(user.id, request.body.targetType, request.body.targetId, request.body.quantity || 1);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async mergeItems(request: FastifyRequest<{ Body: { items: Array<{ targetType: string; targetId: string; quantity: number }> } }>, reply: FastifyReply) {
    try {
      const user = request.user;
      const result = await this.cartService.mergeItems(user.id, request.body.items);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async removeItem(request: FastifyRequest<{ Params: { itemId: string } }>, reply: FastifyReply) {
    try {
      const user = request.user;
      const result = await this.cartService.removeItem(user.id, request.params.itemId);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async clearCart(request: FastifyRequest, reply: FastifyReply) {
    try {
      const user = request.user;
      const result = await this.cartService.clearCart(user.id);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }
}
