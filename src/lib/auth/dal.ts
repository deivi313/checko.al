import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { getSession, type AuthUser } from './session';

export class ForbiddenError extends Error {
  constructor(message = 'FORBIDDEN') { super(message); }
}

export const getCurrentUser = cache(async (): Promise<AuthUser | null> => (await getSession())?.user ?? null);

/** Only same-site relative paths are accepted as post-login targets (prevents open redirects). */
export function safeNext(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  if (!/^\/(?!\/)[A-Za-z0-9\-_./?=&%]{0,200}$/.test(value)) return undefined;
  return value;
}

/** For pages: redirect anonymous visitors to the login page. */
export async function requireUser(next?: string): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (user) return user;
  const locale = await getLocale();
  const qs = next ? `?next=${encodeURIComponent(next)}` : '';
  return redirect({ href: `/login${qs}`, locale });
}

/** For admin pages: anonymous -> login, signed-in non-admin -> 404 (do not reveal the area exists). */
export async function requireAdmin(): Promise<AuthUser> {
  const user = await requireUser('/admin');
  if (user.role !== 'admin') notFound();
  return user;
}

/** For Server Actions: throws instead of redirecting. Always re-checks the role in the database. */
export async function requireUserAction(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw new ForbiddenError('UNAUTHENTICATED');
  return user;
}

export async function requireAdminAction(): Promise<AuthUser> {
  const user = await requireUserAction();
  if (user.role !== 'admin') throw new ForbiddenError('FORBIDDEN');
  return user;
}
