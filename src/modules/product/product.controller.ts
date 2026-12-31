import { FastifyRequest, FastifyReply } from 'fastify';
import { ProductService, VariantInput, VariantOptionInput } from './product.service.js';
import { parseMultipartForm } from '../../utils/upload.js';

export class ProductController {
  constructor(private productService: ProductService) { }

  async list(
    request: FastifyRequest<{
      Querystring: {
        page?: string;
        limit?: string;
        sort?: string;
        category?: string;
        condition?: string;
        status?: string;
        search?: string;
        minPrice?: string;
        maxPrice?: string;
        hasDiscount?: string;
        inStock?: string;
        minRating?: string;
      };
    }>,
    reply: FastifyReply
  ) {
    const page = parseInt(request.query.page || '1', 10);
    const limit = parseInt(request.query.limit || '10', 10);
    const result = await this.productService.list({
      page,
      limit,
      sort: request.query.sort,
      category: request.query.category,
      condition: request.query.condition,
      status: request.query.status,
      search: request.query.search,
      minPrice: request.query.minPrice ? Number(request.query.minPrice) : undefined,
      maxPrice: request.query.maxPrice ? Number(request.query.maxPrice) : undefined,
      hasDiscount: request.query.hasDiscount === 'true',
      inStock: request.query.inStock === 'true',
      minRating: request.query.minRating ? Number(request.query.minRating) : undefined,
    }, request.user?.role === 'admin');

    return reply.send(result);
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const result = await this.productService.getById(request.params.id, request.user?.role === 'admin');
    if (!result.success) return reply.status(404).send(result);
    return reply.send(result);
  }

  async getBySlug(
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) {
    const result = await this.productService.getBySlug(request.params.slug, request.user?.role === 'admin');
    if (!result.success) return reply.status(404).send(result);
    return reply.send(result);
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const { upload, fields } = await parseMultipartForm(request, 'thumbnails');

    let variants: VariantInput[] = [];
    if (fields.variants) {
      try {
        variants = typeof fields.variants === 'string'
          ? JSON.parse(fields.variants)
          : fields.variants;
      } catch {
        return reply.status(400).send({ success: false, error: 'Invalid variants JSON' });
      }
    }
    const result = await this.productService.create({
      title: fields.title,
      slug: fields.slug,
      description: fields.description,
      price: fields.price ? Number(fields.price) : undefined,
      weightGrams: fields.weightGrams ? Number(fields.weightGrams) : undefined,
      stock: fields.stock ? Number(fields.stock) : undefined,
      showStock: fields.showStock ? Number(fields.showStock) : undefined,
      categoryId: fields.categoryId,
      condition: fields.condition as any || 'new',
      status: fields.status as any || 'active',
      discountPercent: fields.discountPercent ? Number(fields.discountPercent) : undefined,
      discountExpiresAt: fields.discountExpiresAt ? new Date(fields.discountExpiresAt) : undefined,
      thumbnail: upload?.filepath || undefined,
      videoUrl: fields.videoUrl || undefined,
      videoTitle: fields.videoTitle || undefined,
      videoDescription: fields.videoDescription || undefined,
    }, variants);

    if (!result.success) return reply.status(400).send(result);
    return reply.status(201).send(result);
  }

  async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const contentType = request.headers['content-type'] || '';
    let updateData: Record<string, any>;

    if (contentType.includes('multipart')) {
      const { upload, fields } = await parseMultipartForm(request, 'thumbnails');
      updateData = { ...fields };
      if (upload) updateData.thumbnail = upload.filepath;
      if (fields.videoUrl !== undefined) updateData.videoUrl = fields.videoUrl || null;
      if (fields.videoTitle !== undefined) updateData.videoTitle = fields.videoTitle || null;
      if (fields.videoDescription !== undefined) updateData.videoDescription = fields.videoDescription || null;
    } else {
      updateData = request.body as Record<string, any>;
    }
    const result = await this.productService.update(request.params.id, updateData);
    if (!result.success) return reply.status(404).send(result);
    return reply.send(result);
  }

  async remove(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const result = await this.productService.remove(request.params.id);
    if (!result.success) return reply.status(404).send(result);
    return reply.send(result);
  }

  async addImage(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {

    // ── آپلود فایل (مثل create) ──
    const { upload, fields } = await parseMultipartForm(request, 'products');

    if (!upload) {
      return reply.status(400).send({
        success: false,
        error: 'No file uploaded',
      });
    }
    const result = await this.productService.addImage(request.params.id, {
      imageUrl: upload.filepath,
      order: Number(fields.order) || 0,
    });

    if (!result.success) {
      return reply.status(404).send(result);
    }

    return reply.status(201).send(result);
  }

  async removeImage(request: FastifyRequest<{ Params: { id: string; imageId: string } }>, reply: FastifyReply) {
    const result = await this.productService.removeImage(request.params.imageId);
    if (!result.success) return reply.status(404).send(result);
    return reply.send(result);
  }

  async addFeature(request: FastifyRequest<{ Params: { id: string }; Body: { key: string; value: string; order: number } }>, reply: FastifyReply) {
    const result = await this.productService.addFeature(request.params.id, request.body);
    return reply.status(201).send(result);
  }

  async updateFeature(request: FastifyRequest<{ Params: { id: string; featureId: string }; Body: Partial<{ key: string; value: string; order: number }> }>, reply: FastifyReply) {
    const result = await this.productService.updateFeature(request.params.featureId, request.body);
    if (!result.success) return reply.status(404).send(result);
    return reply.send(result);
  }

  async removeFeature(request: FastifyRequest<{ Params: { id: string; featureId: string } }>, reply: FastifyReply) {
    const result = await this.productService.removeFeature(request.params.featureId);
    if (!result.success) return reply.status(404).send(result);
    return reply.send(result);
  }

  async getVariants(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    const result = await this.productService.getVariants(request.params.id, request.user?.role === 'admin');
    return reply.send(result);
  }

  async createVariant(
    request: FastifyRequest<{ Params: { id: string }; Body: VariantInput }>,
    reply: FastifyReply
  ) {
    const result = await this.productService.createVariant(
      request.params.id,
      request.body
    );
    if (!result.success) return reply.status(400).send(result);
    return reply.status(201).send(result);
  }

  async updateVariant(
    request: FastifyRequest<{ Params: { variantId: string }; Body: Partial<VariantInput> }>,
    reply: FastifyReply
  ) {
    const result = await this.productService.updateVariant(
      request.params.variantId,
      request.body
    );
    if (!result.success) return reply.status(404).send(result);
    return reply.send(result);
  }

  async removeVariant(
    request: FastifyRequest<{ Params: { variantId: string } }>,
    reply: FastifyReply
  ) {
    const result = await this.productService.removeVariant(request.params.variantId);
    if (!result.success) return reply.status(404).send(result);
    return reply.send(result);
  }

  async createOption(
    request: FastifyRequest<{ Params: { variantId: string }; Body: VariantOptionInput }>,
    reply: FastifyReply
  ) {
    const result = await this.productService.createOption(
      request.params.variantId,
      request.body
    );
    if (!result.success) return reply.status(400).send(result);
    return reply.status(201).send(result);
  }

  async updateOption(
    request: FastifyRequest<{ Params: { optionId: string }; Body: Partial<VariantOptionInput> }>,
    reply: FastifyReply
  ) {
    const result = await this.productService.updateOption(
      request.params.optionId,
      request.body
    );
    if (!result.success) return reply.status(404).send(result);
    return reply.send(result);
  }

  async removeOption(
    request: FastifyRequest<{ Params: { optionId: string } }>,
    reply: FastifyReply
  ) {
    const result = await this.productService.removeOption(request.params.optionId);
    if (!result.success) return reply.status(404).send(result);
    return reply.send(result);
  }
}