import 'server-only';
import crypto from 'node:crypto';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { Op } from 'sequelize';
import { getModels } from '@/lib/db/models';
import { getClientIp } from '@/lib/security/rate-limit';
import {
  SESSION_COOKIE, SESSION_MAX_AGE_SEC, signSessionToken, verifySessionToken, type Role,
} from './token';

export type AuthUser = { id: number; name: string; email: string; role: Role };

const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');

const cookieOptions = {
  httpOnly: true, // not readable from JavaScript => XSS cannot steal it
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const, // blocks cross-site POSTs (CSRF) but allows normal link navigation
  path: '/',
};

/** Creates a DB-backed session and sets the signed cookie. Call from Server Actions / Route Handlers only. */
export async function createSession(user: { id: number; role: Role }): Promise<void> {
  const { Session } = getModels();
  const sid = crypto.randomBytes(32).toString('base64url');
  const h = await headers();
  await Session.create({
    id: sha256(sid),
    userId: user.id,
    ip: getClientIp(h).slice(0, 45),
    userAgent: (h.get('user-agent') ?? '').slice(0, 255),
    expiresAt: new Date(Date.now() + SESSION_MAX_AGE_SEC * 1000),
  });
  const token = await signSessionToken({ sid, uid: user.id, role: user.role });
  (await cookies()).set(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_MAX_AGE_SEC });
}

/**
 * The authoritative session lookup. Valid signature is not enough: the session row must exist and not be expired,
 * and the user must still be active. The ROLE ALWAYS COMES FROM THE DATABASE, never from the cookie.
 */
export const getSession = cache(async (): Promise<{ user: AuthUser } | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const claims = await verifySessionToken(token);
  if (!claims) return null;

  const { Session, User } = getModels();
  const row = await Session.findOne({
    where: { id: sha256(claims.sid), userId: claims.uid, expiresAt: { [Op.gt]: new Date() } },
    include: [{ model: User, attributes: ['id', 'name', 'email', 'role', 'isActive'] }],
  });
  const user = row?.get('User') as { get: (k: string) => unknown } | undefined;
  if (!row || !user || !user.get('isActive')) return null;

  return {
    user: {
      id: Number(user.get('id')),
      name: String(user.get('name')),
      email: String(user.get('email')),
      role: user.get('role') as Role,
    },
  };
});

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const claims = await verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (claims) await getModels().Session.destroy({ where: { id: sha256(claims.sid) } });
  // Re-send the same attributes (incl. Secure) with maxAge 0, otherwise browsers ignore the deletion of __Host- cookies.
  store.set(SESSION_COOKIE, '', { ...cookieOptions, maxAge: 0 });
}

/** Signs a user out everywhere (password change/reset, role change, account disabled). */
export async function destroyUserSessions(userId: number): Promise<void> {
  await getModels().Session.destroy({ where: { userId } });
}
