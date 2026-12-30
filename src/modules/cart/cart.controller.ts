import { FastifyRequest, FastifyReply } from 'fastify';
import { CartService } from './cart.service.js';

export class CartController {
  constructor(private cartService: CartService) { }

  async getCart(request: FastifyRequest, reply: FastifyReply) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const result = await this.cartService.getCart(user.id, projectId);
      
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async addItem(
    request: FastifyRequest<{
      Body: {
        targetType: string;
        targetId: string;
        quantity?: number;
        variantOptions?: string[];   // 🆕
      };
    }>,
    reply: FastifyReply
  ) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const result = await this.cartService.addItem(
        user.id,
        projectId,
        request.body.targetType,
        request.body.targetId,
        request.body.quantity || 1,
        request.body.variantOptions || []   // 🆕
      );
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async mergeItems(request: FastifyRequest<{ Body: { items: Array<{ targetType: string; targetId: string; quantity: number }> } }>, reply: FastifyReply) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const result = await this.cartService.mergeItems(user.id, projectId, request.body.items);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async removeItem(request: FastifyRequest<{ Params: { itemId: string } }>, reply: FastifyReply) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const result = await this.cartService.removeItem(user.id, projectId, request.params.itemId);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  // 🆕 حذف کل محصول
  async removeProduct(request: FastifyRequest<{ Params: { productId: string } }>, reply: FastifyReply) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const result = await this.cartService.removeProductFromCart(user.id, projectId, request.params.productId);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  // 🆕 آپدیت تعداد
  async updateQuantity(request: FastifyRequest<{
    Params: { itemId: string };
    Body: { quantity: number };
  }>, reply: FastifyReply) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const result = await this.cartService.updateItemQuantity(
        user.id,
        projectId,
        request.params.itemId,
        request.body.quantity
      );
      if (!result.success) return reply.status(400).send(result);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async clearCart(request: FastifyRequest, reply: FastifyReply) {
    try {
      const user = request.user;
      const projectId = request.project?.id as string;
      const result = await this.cartService.clearCart(user.id, projectId);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }
}
