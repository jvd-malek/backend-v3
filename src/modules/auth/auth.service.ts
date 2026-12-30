import { db } from '../../db/index.js';
import { users, otps, instructorProfiles } from '../../db/schema/index.js';
import { eq, and, gt, gte, sql } from 'drizzle-orm';
import { generateOTP, getOTPExpiry, sendSMS } from '../../utils/otp.js';
import { comparePassword } from '../../utils/hash.js';
import { FastifyInstance, FastifyReply } from 'fastify';

export class AuthService {
  constructor(private fastify: FastifyInstance) { }

  async sendOtp(phone: string) {
    // Clean old OTPs for this phone
    await db
      .delete(otps)
      .where(
        and(
          eq(otps.phone, phone),
          sql`${otps.createdAt} < NOW() - INTERVAL '24 hours'`
        )
      );

    // Check rate limit: max 3 attempts per 10 minutes
    const recentOtps = await db
      .select({ count: sql<number>`count(*)` })
      .from(otps)
      .where(
        and(
          eq(otps.phone, phone),
          gte(otps.createdAt, sql`NOW() - INTERVAL '10 minutes'`)
        )
      );

    if (Number(recentOtps[0]?.count || 0) >= 3) {
      return {
        success: false,
        error: 'Too many requests. Please try again later.',
      };
    }

    const code = generateOTP();
    const expiresAt = getOTPExpiry();

    await db.insert(otps).values({ phone, code, expiresAt });
    if (process.env.NODE_ENV === 'development') console.log(code);

    // Placeholder SMS
    // await sendSMS(phone, code, "جواد");

    return { success: true, message: 'Verification code sent' };
  }

  async verifyOtp(phone: string, code: string, reply: FastifyReply) {
    const existingOtp = await db
      .select()
      .from(otps)
      .where(
        and(
          eq(otps.phone, phone),
          eq(otps.code, code),
          eq(otps.isUsed, false),
          gt(otps.expiresAt, new Date())
        )
      )
      .limit(1);

    if (!existingOtp.length) {
      // Increment attempts on any matching phone OTP (for rate tracking)
      await db
        .update(otps)
        .set({ attempts: sql`${otps.attempts} + 1` })
        .where(and(eq(otps.phone, phone), eq(otps.isUsed, false)));

      return {
        success: false,
        error: 'Invalid or expired verification code',
      };
    }

    // Mark OTP as used
    await db
      .update(otps)
      .set({ isUsed: true })
      .where(eq(otps.id, existingOtp[0].id));

    // Find or create user
    let user = await db
      .select()
      .from(users)
      .where(eq(users.phone, phone))
      .limit(1);

    let isNewUser = false;
    if (!user.length) {
      isNewUser = true;
      const [newUser] = await db
        .insert(users)
        .values({
          phone,
          name: phone,
          role: 'student',
        })
        .returning();
      user = [newUser];
    }

    const token = this.fastify.jwt.sign({
      id: user[0].id,
      phone: user[0].phone,
      role: user[0].role,
    });

    reply.setCookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60, // 7 روز
      path: '/',
    });

    return {
      success: true,
      data: {
        token,
        user: {
          id: user[0].id,
          name: user[0].name,
          phone: user[0].phone,
          role: user[0].role,
          email: user[0].email || undefined,
          avatar: user[0].avatar || undefined,
        },
      },
      message: isNewUser ? 'Registration successful' : 'Login successful',
    };
  }

  async login(phone: string, password: string, reply: FastifyReply) {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.phone, phone))
      .limit(1);

    if (!user || !user.password) {
      return {
        success: false,
        error: 'Invalid credentials',
      };
    }

    if (user.role === 'student') {
      return {
        success: false,
        error: 'This login method is for instructors and admins only',
      };
    }

    const valid = await comparePassword(password, user.password);
    if (!valid) {
      return {
        success: false,
        error: 'Invalid credentials',
      };
    }

    const token = this.fastify.jwt.sign({
      id: user.id,
      phone: user.phone,
      role: user.role,
    });

    reply.setCookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60, // 7 روز
      path: '/',
    });

    return {
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          role: user.role,
          email: user.email || undefined,
          avatar: user.avatar || undefined,
        },
      },
    };
  }

  async logout(reply: FastifyReply) {
    reply.clearCookie('token', { path: '/' });
    return { success: true, message: 'Logged out successfully' };
  }

  async getMe(userId: string) {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      return { success: false, error: 'User not found' };
    }

    let profile = null;
    if (user.role === 'instructor') {
      [profile] = await db
        .select()
        .from(instructorProfiles)
        .where(eq(instructorProfiles.userId, userId))
        .limit(1);
    }

    return {
      success: true,
      data: {
        ...user,
        password: undefined,
        instructorProfile: profile || undefined,
      },
    };
  }
}
