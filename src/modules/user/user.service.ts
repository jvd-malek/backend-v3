import { db } from '../../db/index.js';
import { users, instructorProfiles } from '../../db/schema/index.js';
import { eq, and, sql, or, ilike } from 'drizzle-orm';

export class UserService {
    async listUsers(query: { role?: string; page: number; limit: number; search?: string; }) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const offset = (page - 1) * limit;

        const conditions = [];
        if (query.role) conditions.push(eq(users.role, query.role as any));
        if (query.search && query.search.trim()) {
            const term = `%${query.search.trim()}%`;
            conditions.push(
                or(
                    ilike(users.name, term),
                    ilike(users.phone, term)
                )
            );
        }
        const where = conditions.length > 0 ? and(...conditions) : undefined;

        const [data, countResult] = await Promise.all([
            db.select({
                id: users.id,
                name: users.name,
                phone: users.phone,
                email: users.email,
                role: users.role,
                avatar: users.avatar,
                isEmailSubscribed: users.isEmailSubscribed,
                createdAt: users.createdAt,
            })
                .from(users)
                .where(where)
                .limit(limit)
                .offset(offset)
                .orderBy(users.createdAt),
            db.select({ count: sql<number>`count(*)` }).from(users).where(where),
        ]);

        const total = Number(countResult[0]?.count || 0);
        return { success: true, data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
    }

    async getUserById(id: string) {
        const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
        if (!user) return { success: false, error: 'User not found' };

        let profile = null;
        if (user.role === 'instructor') {
            [profile] = await db
                .select()
                .from(instructorProfiles)
                .where(eq(instructorProfiles.userId, id))
                .limit(1);
        }

        return { success: true, data: { ...user, password: undefined, instructorProfile: profile || undefined } };
    }

    async updateUser(id: string, data: Partial<{
        name: string; email: string; bio: string; province: string;
        city: string; address: string; postalCode: string;
        pushToken: string; isEmailSubscribed: boolean; avatar: string;
    }>) {
        const [updated] = await db
            .update(users)
            .set({ ...data, updatedAt: new Date() })
            .where(eq(users.id, id))
            .returning();

        if (!updated) return { success: false, error: 'User not found' };
        return { success: true, data: { ...updated, password: undefined } };
    }

    async updateRole(id: string, role: 'student' | 'instructor' | 'admin') {
        const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
        if (!user) return { success: false, error: 'User not found' };

        const [updated] = await db
            .update(users)
            .set({ role, updatedAt: new Date() })
            .where(eq(users.id, id))
            .returning();

        if (role === 'instructor') {
            const [existing] = await db
                .select()
                .from(instructorProfiles)
                .where(eq(instructorProfiles.userId, id))
                .limit(1);

            if (!existing) {
                await db.insert(instructorProfiles).values({ userId: id });
            }
        }

        return { success: true, data: { ...updated, password: undefined } };
    }

    async updateInstructorProfile(userId: string, data: Partial<{
        resume: string; instagram: string; telegram: string;
        website: string; specialties: string[];
    }>) {
        const [existing] = await db
            .select()
            .from(instructorProfiles)
            .where(eq(instructorProfiles.userId, userId))
            .limit(1);

        if (!existing) {
            const [created] = await db
                .insert(instructorProfiles)
                .values({ userId, ...data })
                .returning();
            return { success: true, data: created };
        }

        const [updated] = await db
            .update(instructorProfiles)
            .set({ ...data, updatedAt: new Date() })
            .where(eq(instructorProfiles.userId, userId))
            .returning();

        return { success: true, data: updated };
    }
}