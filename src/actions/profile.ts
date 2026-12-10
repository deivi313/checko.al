'use server';

import { getLocale } from 'next-intl/server';
import { Op } from 'sequelize';
import type { AppLocale } from '@/i18n/routing';
import { getSequelize } from '@/lib/db';
import { getModels } from '@/lib/db/models';
import { getCurrentUser } from '@/lib/auth/dal';
import { createSession } from '@/lib/auth/session';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { rateLimit } from '@/lib/security/rate-limit';
import { changePasswordSchema, profileSchema } from '@/lib/validation/schemas';
import { parseForm, type FormState } from '@/lib/form';
import { saveDefaultAddress } from '@/lib/services/orders';
import { createPasswordResetCode, hashPasswordResetCode } from '@/lib/auth/password-reset';
import { isMailConfigured, sendMailRequired } from '@/lib/email/mailer';
import { passwordResetCodeEmail } from '@/lib/email/templates';

export async function updateProfileAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: 'login_required' };
  const parsed = parseForm(profileSchema, fd);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
  const { name, ...shipping } = parsed.data;
  await getModels().User.update({ name }, { where: { id: user.id } });
  await saveDefaultAddress(user.id, shipping);
  return { ok: true, values: parsed.values };
}

export async function changePasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: 'login_required' };
  const limited = await rateLimit('change-password', String(user.id), { limit: 5, windowSec: 900 });
  if (!limited.ok) return { error: 'rate_limited' };

  const parsed = parseForm(changePasswordSchema, fd);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors };

  const { User, PasswordResetToken, Session } = getModels();
  const passwordHash = await hashPassword(parsed.data.newPassword);
  const result = await getSequelize().transaction(async (t) => {
    const row = await User.findByPk(user.id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!row) return 'reset_invalid';
    if (await verifyPassword(String(row.get('passwordHash')), parsed.data.newPassword)) return 'password_same';

    const codeRow = await PasswordResetToken.findOne({
      where: {
        userId: user.id,
        tokenHash: hashPasswordResetCode(parsed.data.code, user.id),
        usedAt: null,
        expiresAt: { [Op.gt]: new Date() },
      },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!codeRow) return 'reset_invalid';

    await row.update({ passwordHash }, { transaction: t });
    await codeRow.update({ usedAt: new Date() }, { transaction: t });
    await Session.destroy({ where: { userId: user.id }, transaction: t });
    return 'done';
  });
  if (result === 'password_same') return { fieldErrors: { newPassword: 'password_same' } };
  if (result !== 'done') return { error: 'reset_invalid' };
  await createSession({ id: user.id, role: user.role }); // ...and keep this one
  return { ok: true };
}

export async function requestPasswordChangeCodeAction(_prev: FormState, _fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: 'login_required' };
  const limited = await rateLimit('password-change-code', String(user.id), { limit: 3, windowSec: 3600 });
  if (!limited.ok) return { error: 'rate_limited' };
  if (!isMailConfigured()) return { error: 'email_unavailable' };

  const code = createPasswordResetCode();
  const { PasswordResetToken } = getModels();
  const tokenHash = hashPasswordResetCode(code, user.id);
  await PasswordResetToken.destroy({ where: { userId: user.id } });
  await PasswordResetToken.create({
    userId: user.id,
    tokenHash,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  const locale = (await getLocale()) as AppLocale;
  const sent = await sendMailRequired({
    to: user.email,
    ...passwordResetCodeEmail({ locale, name: user.name, code }),
  });
  if (!sent) {
    await PasswordResetToken.destroy({ where: { userId: user.id, tokenHash } });
    return { error: 'email_send_failed' };
  }
  return { ok: true };
}
