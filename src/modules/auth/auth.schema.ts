import { Type, type TSchema } from '@sinclair/typebox';

export const SendOtpBody = Type.Object({
  phone: Type.String({
    minLength: 10,
    maxLength: 20,
    description: 'Phone number',
    examples: ['09123456789'],
  }),
});

export const VerifyOtpBody = Type.Object({
  phone: Type.String({ minLength: 10, maxLength: 20 }),
  code: Type.String({ minLength: 6, maxLength: 6 }),
});

export const LoginBody = Type.Object({
  phone: Type.String({ minLength: 10, maxLength: 20 }),
  password: Type.String({ minLength: 6 }),
});

export const AuthResponse = Type.Object({
  success: Type.Boolean(),
  data: Type.Optional(
    Type.Object({
      token: Type.String(),
      user: Type.Object({
        id: Type.String(),
        name: Type.String(),
        phone: Type.String(),
        role: Type.String(),
        email: Type.Optional(Type.String()),
        avatar: Type.Optional(Type.String()),
      }),
    })
  ),
  message: Type.Optional(Type.String()),
  error: Type.Optional(Type.String()),
});

export const MeResponse = Type.Object({
  success: Type.Boolean(),
  data: Type.Optional(
    Type.Object({
      id: Type.String(),
      name: Type.String(),
      phone: Type.String(),
      role: Type.String(),
      email: Type.Optional(Type.String()),
      avatar: Type.Optional(Type.String()),
      instructorProfile: Type.Optional(Type.Any()),
    })
  ),
  message: Type.Optional(Type.String()),
  error: Type.Optional(Type.String()),
});