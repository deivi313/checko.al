'use server';

import { headers } from 'next/headers';
import { getClientIp, ipRateLimit } from '@/lib/security/rate-limit';
import { createContactMessage } from '@/lib/services/contact';
import { contactSchema } from '@/lib/validation/schemas';
import { parseForm, type FormState } from '@/lib/form';

/** Saves footer contact messages for admins; replying uses the email link in the dashboard. */
export async function sendContactAction(_prev: FormState, fd: FormData): Promise<FormState> {
  // Honeypot: real visitors never see this field. Pretend success so bots learn nothing.
  if (String(fd.get('company') ?? '').trim() !== '') return { ok: true };

  const ip = getClientIp(await headers());
  const ipLimit = await ipRateLimit('contact-ip', ip, { limit: 5, windowSec: 3600 });
  if (!ipLimit.ok) return { error: 'rate_limited' };

  const parsed = parseForm(contactSchema, fd);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
  const { name, email, message } = parsed.data;
  const saved = await createContactMessage({
    name,
    email,
    message,
    ip: ip === 'unknown' ? null : ip,
  });
  if (!saved) return { error: 'contact_rate_limited', values: parsed.values };
  return { ok: true };
}
