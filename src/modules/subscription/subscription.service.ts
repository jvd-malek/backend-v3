import { db } from '../../db/index';
import { subscriptions } from '../../db/schema/index';
import { eq } from 'drizzle-orm';

interface CreateSubscriptionData {
    name: string;
    description?: string;
    price: number;
    durationDays: number;
    discountPercent?: number;
}

export class SubscriptionService {
    async list() {
        const data = await db
            .select()
            .from(subscriptions)
            .where(eq(subscriptions.isActive, true))
            .orderBy(subscriptions.price);
        return { success: true, data };
    }

    async create(body: CreateSubscriptionData) {
        const [created] = await db.insert(subscriptions).values(body).returning();
        return { success: true, data: created };
    }

    async update(id: string, body: Partial<CreateSubscriptionData & { isActive: boolean }>) {
        const [updated] = await db
            .update(subscriptions)
            .set({ ...body, updatedAt: new Date() })
            .where(eq(subscriptions.id, id))
            .returning();
        if (!updated) return { success: false, error: 'Subscription plan not found' };
        return { success: true, data: updated };
    }

    async remove(id: string) {
        const [deleted] = await db.delete(subscriptions).where(eq(subscriptions.id, id)).returning();
        if (!deleted) return { success: false, error: 'Subscription plan not found' };
        return { success: true, message: 'Subscription plan deleted' };
    }
}