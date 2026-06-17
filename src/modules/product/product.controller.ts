import { FastifyRequest, FastifyReply } from 'fastify';
import { ProductService } from './product.service';
import { parseMultipartForm } from '../../utils/upload';

export class ProductController {
  constructor(private productService: ProductService) { }

  async list(request: FastifyRequest<{ Querystring: { page?: string; limit?: string; sort?: string; category?: string; condition?: string; status?: string } }>, reply: FastifyReply) {
    try {
      const page = parseInt(request.query.page || '1', 10);
      const limit = parseInt(request.query.limit || '10', 10);
      const result = await this.productService.list({
        page,
        limit,
        sort: request.query.sort,
        category: request.query.category,
        condition: request.query.condition,
        status: request.query.status,
      });
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const result = await this.productService.getById(request.params.id);
      if (!result.success) return reply.status(404).send(result);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { upload, fields } = await parseMultipartForm(request, 'thumbnails');
      const result = await this.productService.create({
        title: fields.title,
        slug: fields.slug,
        description: fields.description,
        price: Number(fields.price),
        categoryId: fields.categoryId,
        condition: fields.condition as any || 'new',
        status: fields.status as any || 'active',
        stock: Number(fields.stock) || 0,
        showStock: Number(fields.showStock) || 0,
        discountPercent: fields.discountPercent ? Number(fields.discountPercent) : undefined,
        discountExpiresAt: fields.discountExpiresAt ? new Date(fields.discountExpiresAt) : undefined,
        thumbnail: upload?.filepath || undefined,
      });
      return reply.status(201).send(result);
    } catch (error: any) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: error.message || 'Internal server error' });
    }
  }

  async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const contentType = request.headers['content-type'] || '';
      let updateData: Record<string, any>;

      if (contentType.includes('multipart')) {
        const { upload, fields } = await parseMultipartForm(request, 'thumbnails');
        updateData = { ...fields };
        if (upload) updateData.thumbnail = upload.filepath;
      } else {
        updateData = request.body as Record<string, any>;
      }

      const result = await this.productService.update(request.params.id, updateData);
      if (!result.success) return reply.status(404).send(result);
      return reply.send(result);
    } catch (error: any) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: error.message || 'Internal server error' });
    }
  }

  async remove(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const result = await this.productService.remove(request.params.id);
      if (!result.success) return reply.status(404).send(result);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async addImage(request: FastifyRequest<{ Params: { id: string }; Body: { imageUrl: string; order: number } }>, reply: FastifyReply) {
    try {
      const result = await this.productService.addImage(request.params.id, request.body);
      return reply.status(201).send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async removeImage(request: FastifyRequest<{ Params: { id: string; imageId: string } }>, reply: FastifyReply) {
    try {
      const result = await this.productService.removeImage(request.params.imageId);
      if (!result.success) return reply.status(404).send(result);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async addFeature(request: FastifyRequest<{ Params: { id: string }; Body: { key: string; value: string; order: number } }>, reply: FastifyReply) {
    try {
      const result = await this.productService.addFeature(request.params.id, request.body);
      return reply.status(201).send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async updateFeature(request: FastifyRequest<{ Params: { id: string; featureId: string }; Body: Partial<{ key: string; value: string; order: number }> }>, reply: FastifyReply) {
    try {
      const result = await this.productService.updateFeature(request.params.featureId, request.body);
      if (!result.success) return reply.status(404).send(result);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }

  async removeFeature(request: FastifyRequest<{ Params: { id: string; featureId: string } }>, reply: FastifyReply) {
    try {
      const result = await this.productService.removeFeature(request.params.featureId);
      if (!result.success) return reply.status(404).send(result);
      return reply.send(result);
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ success: false, error: 'Internal server error' });
    }
  }
}