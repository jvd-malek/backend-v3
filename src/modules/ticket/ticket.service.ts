import { db } from '../../db/index.js';
import { tickets, ticketMessages, users } from '../../db/schema/index.js';
import { eq, and, desc, type SQL, sql } from 'drizzle-orm';
import type { FastifyJWT } from '@fastify/jwt';
import { sendNotification, NotificationTemplates } from '../../utils/notification.js';

export class TicketService {

    // ── Helpers for notifications ──
    private async notifyTicketCreated(ticket: any, projectId: string) {
        // ── به کاربر ──
        await sendNotification({
            userId: ticket.userId,
            projectId,
            ...NotificationTemplates.ticketCreated(ticket.id),
            targetType: 'ticket',
            targetId: ticket.id,
        });

        // ── به ادمین‌ها ──
        const admins = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.role, 'admin'));

        for (const admin of admins) {
            await sendNotification({
                userId: admin.id,
                projectId,
                title: '🎫 تیکت جدید',
                body: `یک تیکت جدید با موضوع "${ticket.subject}" ثبت شده است.`,
                type: 'ticket',
                targetType: 'ticket',
                targetId: ticket.id,
            });
        }
    }

    private async notifyTicketReplied(ticket: any, message: any, projectId: string, isAdmin: boolean) {
        if (isAdmin) {
            // ادمین به تیکت پاسخ داده → به کاربر
            await sendNotification({
                userId: ticket.userId,
                projectId,
                ...NotificationTemplates.ticketReplied(ticket.id),
                targetType: 'ticket',
                targetId: ticket.id,
            });
        } else {
            // کاربر به تیکت پاسخ داده → به ادمین‌ها
            const admins = await db
                .select({ id: users.id })
                .from(users)
                .where(eq(users.role, 'admin'));

            for (const admin of admins) {
                await sendNotification({
                    userId: admin.id,
                    projectId,
                    title: '💬 پاسخ جدید به تیکت',
                    body: `پاسخ جدیدی به تیکت "${ticket.subject}" ارسال شده است.`,
                    type: 'ticket',
                    targetType: 'ticket',
                    targetId: ticket.id,
                });
            }
        }
    }

    private async notifyTicketStatusChanged(ticket: any, status: string, projectId: string) {
        if (status === 'closed') {
            await sendNotification({
                userId: ticket.userId,
                projectId,
                ...NotificationTemplates.ticketClosed(ticket.id),
                targetType: 'ticket',
                targetId: ticket.id,
            });
        } else {
            await sendNotification({
                userId: ticket.userId,
                projectId,
                ...NotificationTemplates.ticketStatusChanged(ticket.id, status),
                targetType: 'ticket',
                targetId: ticket.id,
            });
        }
    }

    async list(
        projectId: string,
        user: FastifyJWT['user'],
        page: number,
        limit: number,
        status?: string,
        userId?: string
    ) {
        const offset = (page - 1) * limit;

        const conditions: SQL[] = [eq(tickets.projectId, projectId)];

        // ── اگه ادمین نیست، فقط تیکت‌های خودش ──
        if (user.role !== 'admin') {
            conditions.push(eq(tickets.userId, user.id));
        } else if (userId) {
            // ── ادمین می‌تونه بر اساس کاربر خاص فیلتر کنه ──
            conditions.push(eq(tickets.userId, userId));
        }

        if (status) conditions.push(eq(tickets.status, status as any));

        const where = and(...conditions);

        const [data, countResult] = await Promise.all([
            db
                .select({
                    id: tickets.id,
                    subject: tickets.subject,
                    status: tickets.status,
                    priority: tickets.priority,
                    createdAt: tickets.createdAt,
                    updatedAt: tickets.updatedAt,
                    user: { id: users.id, name: users.name },
                })
                .from(tickets)
                .leftJoin(users, eq(tickets.userId, users.id))
                .where(where)
                .orderBy(desc(tickets.createdAt))
                .limit(limit)
                .offset(offset),
            db.select({ count: sql<number>`count(*)` }).from(tickets).where(where),
        ]);

        const total = Number(countResult[0]?.count || 0);

        return {
            success: true,
            data,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async create(projectId: string, userId: string, body: { subject: string; priority?: 'low' | 'medium' | 'high'; message: string }) {
        const [ticket] = await db
            .insert(tickets)
            .values({
                userId,
                projectId,
                subject: body.subject,
                priority: body.priority || 'medium',
            })
            .returning();

        const [message] = await db
            .insert(ticketMessages)
            .values({
                ticketId: ticket.id,
                userId,
                content: body.message,
            })
            .returning();

        // ── نوتیف ──
        await this.notifyTicketCreated(ticket, projectId);

        return { success: true, data: { ...ticket, messages: [message] } };
    }

    async getById(id: string, projectId: string, user: FastifyJWT['user']) {
        const [ticket] = await db
            .select({
                id: tickets.id,
                projectId: tickets.projectId,
                userId: tickets.userId,
                subject: tickets.subject,
                status: tickets.status,
                priority: tickets.priority,
                createdAt: tickets.createdAt,
                updatedAt: tickets.updatedAt,
                user: {
                    id: users.id,
                    name: users.name,
                    role: users.role,
                },
            })
            .from(tickets)
            .leftJoin(users, eq(tickets.userId, users.id))
            .where(and(eq(tickets.id, id), eq(tickets.projectId, projectId)))
            .limit(1);

        if (!ticket) return { success: false, error: 'Ticket not found' };
        if (ticket.userId !== user.id && user.role !== 'admin') {
            return { success: false, error: 'Forbidden', status: 403 };
        }

        const messages = await db
            .select({
                id: ticketMessages.id,
                content: ticketMessages.content,
                attachmentUrl: ticketMessages.attachmentUrl,
                createdAt: ticketMessages.createdAt,
                user: { id: users.id, name: users.name, role: users.role },
            })
            .from(ticketMessages)
            .leftJoin(users, eq(ticketMessages.userId, users.id))
            .where(eq(ticketMessages.ticketId, id))
            .orderBy(ticketMessages.createdAt);

        return { success: true, data: { ...ticket, messages } };
    }

    async updateStatus(id: string, projectId: string, status: 'open' | 'in_progress' | 'closed') {
        const [ticket] = await db.select().from(tickets).where(and(eq(tickets.id, id), eq(tickets.projectId, projectId))).limit(1);
        if (!ticket) return { success: false, error: 'Ticket not found' };

        const [updated] = await db
            .update(tickets)
            .set({ status, updatedAt: new Date() })
            .where(and(eq(tickets.id, id), eq(tickets.projectId, projectId)))
            .returning();

        // ── نوتیف ──
        await this.notifyTicketStatusChanged(ticket, status, projectId);

        return { success: true, data: updated };
    }

    async addMessage(id: string, projectId: string, user: FastifyJWT['user'], body: { content: string; attachmentUrl?: string }) {
        const [ticket] = await db.select().from(tickets).where(and(eq(tickets.id, id), eq(tickets.projectId, projectId))).limit(1);
        if (!ticket) return { success: false, error: 'Ticket not found', status: 404 };
        if (ticket.userId !== user.id && user.role !== 'admin') {
            return { success: false, error: 'Forbidden', status: 403 };
        }
        if (ticket.status === 'closed') {
            return { success: false, error: 'Ticket is closed', status: 400 };
        }

        const [message] = await db
            .insert(ticketMessages)
            .values({ ticketId: id, userId: user.id, content: body.content, attachmentUrl: body.attachmentUrl || null })
            .returning();

        await db.update(tickets).set({ updatedAt: new Date() }).where(eq(tickets.id, id));

        // ── نوتیف ──
        const isAdmin = user.role === 'admin';
        await this.notifyTicketReplied(ticket, message, projectId, isAdmin);

        return { success: true, data: message };
    }
}