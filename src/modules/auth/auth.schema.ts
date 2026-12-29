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
      bio: Type.Optional(Type.Union([Type.String(), Type.Null()])),
      address: Type.Optional(Type.Union([Type.String(), Type.Null()])),
      postalCode: Type.Optional(Type.Union([Type.String(), Type.Null()])),
      city: Type.Optional(Type.Union([Type.String(), Type.Null()])),
      province: Type.Optional(Type.Union([Type.String(), Type.Null()])),
      pushToken: Type.Optional(Type.Union([Type.String(), Type.Null()])),
      isEmailSubscribed: Type.Optional(Type.Boolean()),
      totalPurchase: Type.Optional(Type.Union([Type.Number(), Type.Null()])),
      createdAt: Type.Optional(Type.Any()),
      updatedAt: Type.Optional(Type.Any()),
      instructorProfile: Type.Optional(Type.Any()),
    })
  ),
  message: Type.Optional(Type.String()),
  error: Type.Optional(Type.String()),
});