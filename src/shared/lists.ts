import { bannerTypeEnum, bannerPositionEnum } from '../db/schema/banner.js';
import { assessmentStatusEnum } from '../db/schema/assessment.js';
import { commentTargetTypeEnum } from '../db/schema/comment.js';
import { ticketStatusEnum } from '../db/schema/ticket.js';
import { Type } from '@sinclair/typebox';
import type { FastifyRequest } from 'fastify';
import { productConditionEnum, productStatusEnum } from '../db/schema/product.js';
import { courseLevelEnum, courseStatusEnum } from '../db/schema/course.js';
import { workshopStatusEnum } from '../db/schema/workshop.js';

const page = '^[1-9][0-9]{0,6}$';
const limit = '^([1-9][0-9]?|100)$';
const optional = (pattern: string) => Type.Optional(Type.String({ pattern }));
const choice = (values: string[]) => Type.Optional(Type.String({ enum: values }));
const id = Type.Optional(Type.String({ format: 'uuid' }));
const flag = choice(['true', 'false']);
const count = optional('^[0-9]{1,9}$');
const price = optional('^[0-9]{1,15}$');
const text = Type.Optional(Type.String({ maxLength: 255 }));
const paging = { page: optional(page), limit: optional(limit) };
const common = { ...paging, category: id, search: text, minRating: optional('^([0-4]([.][0-9]+)?|5([.]0+)?)$') };
const priced = { ...common, minPrice: price, maxPrice: price, hasDiscount: flag };
const sorts = ['newest','oldest','rating','price_asc','price_desc'];
const date = Type.Optional(Type.Union([Type.String({ format: 'date' }), Type.String({ format: 'date-time' })]));

export const listQueries = {
  ticket: Type.Object({ ...paging, status: choice(ticketStatusEnum.enumValues), userId: id }),
  assessment: Type.Object({ ...paging, status: choice(assessmentStatusEnum.enumValues) }),
  instructor: Type.Object({ ...paging, search: text }),
  coupon: Type.Object({ ...paging, code: text, isActive: flag }),
  comment: Type.Object({ ...paging, targetId: Type.String({ format: 'uuid' }),
    targetType: Type.String({ enum: commentTargetTypeEnum.enumValues }) }),
  adminComment: Type.Object({ ...paging, targetType: choice(commentTargetTypeEnum.enumValues), isApproved: flag }),
  banner: Type.Object({ ...paging, position: choice(bannerPositionEnum.enumValues),
    type: choice(bannerTypeEnum.enumValues), isActive: flag }),
  suggest: Type.Object({ limit: paging.limit, q: text }),
  product: Type.Object({ ...priced, inStock: flag, condition: choice(productConditionEnum.enumValues),
    status: choice(productStatusEnum.enumValues), sort: choice([...sorts,'stock_asc','stock_desc','discount_desc']) }),
  article: Type.Object({ ...common, authorId: id, minViews: count, maxViews: count, minReadTime: count,
    maxReadTime: count, sort: choice(['newest','oldest','popular','rating','read_time_asc','read_time_desc']) }),
  course: Type.Object({ ...priced, isFree: flag, level: choice(courseLevelEnum.enumValues),
    status: choice(courseStatusEnum.enumValues), sort: choice([...sorts,'popular']) }),
  workshop: Type.Object({ ...priced, instructorId: id, fromDate: date, toDate: date, hasCapacity: flag,
    status: choice(workshopStatusEnum.enumValues), sort: choice([...sorts,'capacity_asc','capacity_desc']) }),
  search: Type.Object({ ...paging, q: text, sort: choice([...sorts,'popular','stock_asc','stock_desc','discount_desc','read_time_asc','read_time_desc','capacity_asc','capacity_desc']), type: choice(['all','products','articles','courses','workshops']) }),
};

const pagePattern = new RegExp(page);
const limitPattern = new RegExp(limit);
export async function validateList(request: FastifyRequest) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return;
  const q = request.query as Record<string, string | undefined>;
  const invalid = () => { throw Object.assign(new Error('Invalid list parameters'), { statusCode: 400 }); };
  for (const [value, pattern] of [[q.page, pagePattern], [q.limit, limitPattern]] as const) {
    if (value !== undefined && (typeof value !== 'string' || !pattern.test(value))) invalid();
  }
  for (const key of ['Price','Views','ReadTime']) {
    if (Number(q['min'+key]) > Number(q['max'+key])) invalid();
  }
  if (q.fromDate && q.toDate && Date.parse(q.fromDate) > Date.parse(q.toDate)) invalid();
}
