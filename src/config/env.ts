import 'dotenv/config';
import path from 'node:path';

function required(name: string) {
  const value = process.env[name];
  if (!value?.trim()) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export function readConfig() {
  const port = Number(process.env.PORT || '3010');
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error('Invalid PORT');
  }
  return {
    port,
    host: process.env.HOST || '0.0.0.0',
    production: process.env.NODE_ENV === 'production',
    uploadsPath: path.resolve(process.env.UPLOADS_PATH || './uploads'),
    cookieSecret: required('COOKIE_SECRET'),
    jwtSecret: required('JWT_SECRET'),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '60d',
  };
}

export type AppConfig = ReturnType<typeof readConfig>;
