import { db } from '../../db/index';
import { tickets, ticketMessages, users } from '../../db/schema/index';
import { eq, and, desc } from 'drizzle-orm';
import type { FastifyJWT } from '@fastify/jwt';

export class TicketService {
    async list(user: FastifyJWT['user'], page: number, limit: number, status?: string) {
        const offset = (page - 1) * limit;

        const conditions = [];
        if (user.role !== 'admin') conditions.push(eq(tickets.userId, user.id));
        if (status) conditions.push(eq(tickets.status, status as any));
        const where = conditions.length ? and(...conditions) : undefined;

        const data = await db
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
            .offset(offset);

        return { success: true, data };
    }

    async create(userId: string, body: { subject: string; priority?: 'low' | 'medium' | 'high'; message: string }) {
        const [ticket] = await db
            .insert(tickets)
            .values({
                userId,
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

        return { success: true, data: { ...ticket, messages: [message] } };
    }

    async getById(id: string, user: FastifyJWT['user']) {
        const [ticket] = await db.select().from(tickets).where(eq(tickets.id, id)).limit(1);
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

    async updateStatus(id: string, status: 'open' | 'in_progress' | 'closed') {
        const [updated] = await db
            .update(tickets)
            .set({ status, updatedAt: new Date() })
            .where(eq(tickets.id, id))
            .returning();
        if (!updated) return { success: false, error: 'Ticket not found' };
        return { success: true, data: updated };
    }

    async addMessage(id: string, user: FastifyJWT['user'], body: { content: string; attachmentUrl?: string }) {
        const [ticket] = await db.select().from(tickets).where(eq(tickets.id, id)).limit(1);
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

        return { success: true, data: message };
    }
}