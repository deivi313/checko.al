'use server';

import crypto from 'node:crypto';
import { headers } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { Op, UniqueConstraintError } from 'sequelize';
import { redirect } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getSequelize } from '@/lib/db';
import { getModels } from '@/lib/db/models';
import { createSession, destroySession } from '@/lib/auth/session';
import { fakeVerify, hashPassword, verifyPassword } from '@/lib/auth/password';
import { safeNext } from '@/lib/auth/dal';
import { getClientIp, ipRateLimit, rateLimit } from '@/lib/security/rate-limit';
import { forgotSchema, loginSchema, registerSchema, resetCodeSchema, resetSchema } from '@/lib/validation/schemas';
import { parseForm, type FormState } from '@/lib/form';
import { isMailConfigured, sendMailRequired } from '@/lib/email/mailer';
import { passwordResetCodeEmail } from '@/lib/email/templates';
import { createPasswordResetCode, hashPasswordResetCode } from '@/lib/auth/password-reset';

export async function forgotPasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const locale = (await getLocale()) as AppLocale;
  const ip = getClientIp(await headers());
  const ipLimit = await ipRateLimit('forgot-ip', ip, { limit: 10, windowSec: 3600 });
  if (!ipLimit.ok) return { error: 'rate_limited' };

  const parsed = parseForm(forgotSchema, fd);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
  const { email } = parsed.data;
  if (!isMailConfigured()) return { error: 'email_unavailable', values: parsed.values };

  const emailLimit = await rateLimit('forgot-email', email, { limit: 3, windowSec: 3600 });
  if (!emailLimit.ok) return { ok: true, values: parsed.values, data: { step: 'verify' } };

  const { User, PasswordResetToken } = getModels();
  const user = await User.findOne({ where: { email, isActive: true } });
  if (user) {
    const code = createPasswordResetCode();
    const userId = Number(user.get('id'));
    const tokenHash = hashPasswordResetCode(code, userId);
    await PasswordResetToken.destroy({ where: { userId } });
    await PasswordResetToken.create({
      userId,
      tokenHash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });
    const sent = await sendMailRequired({
      to: email,
      ...passwordResetCodeEmail({ locale, name: String(user.get('name')), code }),
    });
    if (!sent) {
      await PasswordResetToken.destroy({ where: { userId, tokenHash } });
      return { error: 'email_send_failed', values: parsed.values };
    }
  }
  return { ok: true, values: parsed.values, data: { step: 'verify' } };
}

const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');

export async function registerAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const locale = (await getLocale()) as AppLocale;
  const ip = getClientIp(await headers());
  const limited = await ipRateLimit('register', ip, { limit: 5, windowSec: 3600 });
  if (!limited.ok) return { error: 'rate_limited' };

  const parsed = parseForm(registerSchema, fd);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
  const { name, email, password } = parsed.data;

  const { User } = getModels();
  if (await User.findOne({ where: { email }, attributes: ['id'] })) {
    return { fieldErrors: { email: 'email_taken' }, values: { name, email } };
  }
  let userId: number;
  try {
    // Hashing happens here, on the server. The plain password is never stored or logged.
    const user = await User.create({ name, email, passwordHash: await hashPassword(password), role: 'user' });
    userId = Number(user.get('id'));
  } catch (e) {
    if (e instanceof UniqueConstraintError) return { fieldErrors: { email: 'email_taken' }, values: { name, email } };
    throw e;
  }
  await createSession({ id: userId, role: 'user' });
  redirect({ href: safeNext(fd.get('next')) ?? '/', locale });
  return {};
}

export async function loginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const locale = (await getLocale()) as AppLocale;
  const ip = getClientIp(await headers());
  const ipLimit = await ipRateLimit('login-ip', ip, { limit: 20, windowSec: 900 });

  const parsed = parseForm(loginSchema, fd);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
  const { email, password } = parsed.data;

  const emailLimit = await rateLimit('login-email', email, { limit: 8, windowSec: 900 });
  if (!ipLimit.ok || !emailLimit.ok) return { error: 'rate_limited', values: { email } };

  const { User } = getModels();
  const user = await User.findOne({ where: { email } });
  let valid = false;
  if (user) valid = await verifyPassword(String(user.get('passwordHash')), password);
  else await fakeVerify(password); // same timing whether or not the account exists
  if (!user || !valid || !user.get('isActive')) return { error: 'invalid_credentials', values: { email } };

  await createSession({ id: Number(user.get('id')), role: user.get('role') as 'user' | 'admin' });
  redirect({ href: safeNext(fd.get('next')) ?? '/', locale });
  return {};
}

export async function logoutAction(): Promise<void> {
  const locale = (await getLocale()) as AppLocale;
  await destroySession();
  redirect({ href: '/', locale });
}

export async function resetPasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const locale = (await getLocale()) as AppLocale;
  const ip = getClientIp(await headers());
  const limited = await ipRateLimit('reset-ip', ip, { limit: 10, windowSec: 3600 });
  if (!limited.ok) return { error: 'rate_limited' };

  if (fd.has('token')) {
    return resetPasswordWithLegacyToken(fd, locale);
  }

  const parsed = parseForm(resetCodeSchema, fd);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
  const emailLimit = await rateLimit('reset-code-email', parsed.data.email, { limit: 5, windowSec: 900 });
  if (!emailLimit.ok) return { error: 'rate_limited', values: { email: parsed.data.email } };

  const { User, PasswordResetToken, Session } = getModels();
  const passwordHash = await hashPassword(parsed.data.password);
  const result = await getSequelize().transaction(async (t) => {
    const user = await User.findOne({
      where: { email: parsed.data.email, isActive: true },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!user) return 'invalid';

    const row = await PasswordResetToken.findOne({
      where: {
        userId: Number(user.get('id')),
        tokenHash: hashPasswordResetCode(parsed.data.code, Number(user.get('id'))),
        usedAt: null,
        expiresAt: { [Op.gt]: new Date() },
      },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!row) return 'invalid';
    if (await verifyPassword(String(user.get('passwordHash')), parsed.data.password)) return 'same';

    const userId = Number(user.get('id'));
    await user.update({ passwordHash }, { transaction: t });
    await row.update({ usedAt: new Date() }, { transaction: t });
    await Session.destroy({ where: { userId }, transaction: t });
    return 'done';
  });
  if (result === 'same') {
    return { fieldErrors: { password: 'password_same' }, values: { email: parsed.data.email } };
  }
  if (result !== 'done') {
    return { error: 'reset_invalid', values: { email: parsed.data.email } };
  }
  redirect({ href: '/login?reset=1', locale });
  return {};
}

async function resetPasswordWithLegacyToken(fd: FormData, locale: AppLocale): Promise<FormState> {
  const parsed = parseForm(resetSchema, fd);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors };
  const { token, password } = parsed.data;

  const { User, PasswordResetToken, Session } = getModels();
  const passwordHash = await hashPassword(password);
  const done = await getSequelize().transaction(async (t) => {
    const row = await PasswordResetToken.findOne({
      where: { tokenHash: sha256(token), usedAt: null, expiresAt: { [Op.gt]: new Date() } },
      transaction: t, lock: t.LOCK.UPDATE,
    });
    if (!row) return false;
    const userId = Number(row.get('userId'));
    const user = await User.findByPk(userId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!user) return false;
    if (await verifyPassword(String(user.get('passwordHash')), password)) return 'same' as const;
    await User.update({ passwordHash }, { where: { id: userId }, transaction: t });
    await row.update({ usedAt: new Date() }, { transaction: t }); // single use
    await Session.destroy({ where: { userId }, transaction: t }); // log out every device
    return 'done' as const;
  });
  if (done === 'same') return { fieldErrors: { password: 'password_same' } };
  if (!done) return { error: 'reset_invalid' };
  redirect({ href: '/login?reset=1', locale });
  return {};
}
