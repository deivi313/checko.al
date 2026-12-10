import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '@/lib/env';

let transporter: Transporter | undefined;

export function isMailConfigured(): boolean {
  return Boolean(env().SMTP_HOST);
}

function getTransporter(): Transporter | null {
  const e = env();
  if (!e.SMTP_HOST) return null;
  transporter ??= nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_SECURE === 'true',
    auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASSWORD } : undefined,
  });
  return transporter;
}

/** Email failures are logged without exposing message contents or reset links. */
export async function sendMail(msg: { to: string; subject: string; html: string; text: string; replyTo?: string }): Promise<void> {
  try {
    const t = getTransporter();
    if (!t) {
      console.warn('[mail] SMTP is not configured; email was not sent');
      return;
    }
    await t.sendMail({ from: env().EMAIL_FROM, ...msg });
  } catch (err) {
    console.error('[mail] send failed:', err instanceof Error ? err.message : err);
  }
}

/** Returns false when SMTP is unavailable or rejects a message that the user needs to receive. */
export async function sendMailRequired(msg: { to: string; subject: string; html: string; text: string; replyTo?: string }): Promise<boolean> {
  try {
    const t = getTransporter();
    if (!t) {
      console.warn('[mail] SMTP is not configured; required email was not sent');
      return false;
    }
    await t.sendMail({ from: env().EMAIL_FROM, ...msg });
    return true;
  } catch (err) {
    console.error('[mail] required send failed:', err instanceof Error ? err.message : err);
    return false;
  }
}
