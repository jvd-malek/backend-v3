import { digits, normalizeEmail } from '../../shared/identity.js';
import { db } from '../../db/index.js';
import { users, instructorProfiles } from '../../db/schema/index.js';
import { eq, isNull, and, sql, or, ilike } from 'drizzle-orm';

export class UserService {
    async listUsers(query: { status?: string; role?: string; page: number; limit: number; search?: string; }) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const offset = (page - 1) * limit;

        const conditions: ReturnType<typeof or>[] = [isNull(users.deletedAt)];
        if (query.status === 'active' || query.status === 'suspended') conditions.push(eq(users.status, query.status));
        if (query.role === 'admin' || query.role === 'user') conditions.push(eq(users.role, query.role));
        if (query.search && query.search.trim()) {
            const term = `%${query.search.trim()}%`;
            conditions.push(
                or(
                    ilike(users.name, term),
                    ilike(users.phone, digits(term)),
                    ilike(users.email, term)
                )
            );
        }
        const where = conditions.length > 0 ? and(...conditions) : undefined;

        const [data, countResult] = await Promise.all([
            db.select({
                id: users.id,
                name: users.name, firstName: users.firstName, lastName: users.lastName, status: users.status,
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
                .orderBy(users.createdAt, users.id),
            db.select({ count: sql<number>`count(*)` }).from(users).where(where),
        ]);

        const total = Number(countResult[0]?.count || 0);
        return { success: true, data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
    }

    async getUserById(id: string) {
        const [row] = await db.select({ user: users, profile: instructorProfiles })
            .from(users).leftJoin(instructorProfiles, eq(instructorProfiles.userId, users.id))
            .where(and(eq(users.id, id), isNull(users.deletedAt))).limit(1);
        if (!row) return { success: false, error: 'User not found' };
        return { success: true, data: {
            ...row.user, password: undefined, instructorProfile: row.profile || undefined,
        } };
    }

    async updateUser(id: string, data: Partial<Pick<typeof users.$inferInsert,
        'firstName' | 'lastName' | 'email' | 'bio' | 'avatar' | 'isEmailSubscribed' | 'pushToken'>>) {
        const { firstName, lastName, email, bio, avatar, isEmailSubscribed, pushToken } = data;
        return this.change(id, {
            firstName: firstName === undefined ? undefined : firstName?.trim() || null,
            lastName: lastName === undefined ? undefined : lastName?.trim() || null,
            email: email === undefined ? undefined : email ? normalizeEmail(email) : null,
            bio, avatar, isEmailSubscribed, pushToken,
        });
    }

    async change(id: string, values: Partial<typeof users.$inferInsert>) {
        const [updated] = await db.update(users).set({ ...values, updatedAt: new Date() })
            .where(and(eq(users.id, id), isNull(users.deletedAt))).returning()
            .catch((error: unknown) => {
                if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
                    throw Object.assign(new Error('Duplicate account field'), { statusCode: 409 });
                }
                throw error;
            });
        if (!updated) return { success: false, error: 'User not found' };
        return { success: true, data: { ...updated, password: undefined } };
    }

    async updateInstructorProfile(userId: string, data: Partial<Omit<typeof instructorProfiles.$inferInsert,
        'id' | 'userId' | 'createdAt' | 'updatedAt'>>) {
        const [account] = await db.select({ id: users.id }).from(users)
            .where(and(eq(users.id, userId), isNull(users.deletedAt)));
        if (!account) return { success: false, error: 'User not found' };
        const [profile] = await db.insert(instructorProfiles).values({ ...data, userId })
            .onConflictDoUpdate({ target: instructorProfiles.userId, set: { ...data, updatedAt: new Date() } })
            .returning();
        return { success: true, data: profile };
    }
}
