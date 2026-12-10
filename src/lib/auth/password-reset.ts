import 'server-only';
import crypto from 'node:crypto';
import { env } from '@/lib/env';

export function createPasswordResetCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashPasswordResetCode(code: string, userId: number): string {
  return crypto.createHmac('sha256', env().SESSION_SECRET).update(`${userId}:${code}`).digest('hex');
}
