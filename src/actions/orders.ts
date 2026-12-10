'use server';

import { after } from 'next/server';
import { headers } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getCurrentUser } from '@/lib/auth/dal';
import { getClientIp, rateLimit } from '@/lib/security/rate-limit';
import { cartItemsSchema, checkoutSchema, idOnlySchema } from '@/lib/validation/schemas';
import { parseForm, type FormState } from '@/lib/form';
import { placeOrder, requestOrderCancellation, saveDefaultAddress } from '@/lib/services/orders';
import { DomainError } from '@/lib/services/errors';
import { sendMail } from '@/lib/email/mailer';
import { cancellationRequestEmail, lowStockEmail } from '@/lib/email/templates';
import { env } from '@/lib/env';
import { SITE_URL } from '@/lib/seo';


export async function placeOrderAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  const locale = (await getLocale()) as AppLocale;

  const identity = user ? String(user.id) : getClientIp(await headers());
  const limited = await rateLimit('checkout', identity, { limit: 10, windowSec: 3600 });
  if (!limited.ok) return { error: 'rate_limited' };

  const parsed = parseForm(checkoutSchema, fd);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
  if (!user) {
    const emailLimited = await rateLimit('checkout-email', parsed.data.email, { limit: 10, windowSec: 3600 });
    if (!emailLimited.ok) return { error: 'rate_limited', values: parsed.values };
  }

  // Only ids + quantities come from the browser. Everything else is recomputed from MySQL in placeOrder().
  let rawItems: unknown;
  try { rawItems = JSON.parse(String(fd.get('items') ?? '[]')); } catch { rawItems = []; }
  const items = cartItemsSchema.safeParse(rawItems);
  if (!items.success) return { error: items.error.issues[0]?.message === 'cart_too_large' ? 'cart_too_large' : 'cart_empty', values: parsed.values };

  const { saveDetails, email, ...shipping } = parsed.data;
  let placed: Awaited<ReturnType<typeof placeOrder>>;
  try {
    placed = await placeOrder({ userId: user?.id ?? null, email, locale, items: items.data, shipping });
  } catch (e) {
    if (e instanceof DomainError) {
      const details = e.details as { items?: { title: string; available: number }[] } | undefined;
      return {
        error: e.code.toLowerCase(),
        values: parsed.values,
        data: details?.items ? { items: details.items.map((i) => `${i.title} (${i.available})`).join(', ') } : undefined,
      };
    }
    console.error('[placeOrder] failed', e);
    return { error: 'unexpected', values: parsed.values };
  }

  if (user && saveDetails) {
    try {
      await saveDefaultAddress(user.id, shipping);
    } catch (e) {
      console.error('[placeOrder] order placed but default address could not be saved', e);
    }
  }

  try {
    const alertTo = env().ADMIN_ALERT_EMAIL;
    if (alertTo && placed.lowStock.length) {
      after(async () => {
        try {
          await sendMail({ to: alertTo, ...lowStockEmail(placed.lowStock) });
        } catch (e) {
          console.error('[placeOrder] order placed but low-stock notification failed', e);
        }
      });
    }
  } catch (e) {
    console.error('[placeOrder] order placed but low-stock notification could not be scheduled', e);
  }

  return { ok: true, data: { orderId: placed.orderId, orderNumber: placed.orderNumber, guest: user ? '0' : '1' } };
}

export async function requestMyOrderCancellationAction(fd: FormData): Promise<void> {
  const user = await getCurrentUser();
  const locale = (await getLocale()) as AppLocale;
  if (!user) return redirect({ href: '/login', locale });
  const parsed = parseForm(idOnlySchema, fd);
  if (!parsed.ok) return redirect({ href: '/orders', locale });
  const limited = await rateLimit('cancel-request', String(user.id), { limit: 10, windowSec: 3600 });
  if (!limited.ok) return redirect({ href: `/orders/${parsed.data.id}?error=rate_limited`, locale });

  let request: Awaited<ReturnType<typeof requestOrderCancellation>>;
  try {
    request = await requestOrderCancellation({ orderId: parsed.data.id, userId: user.id });
  } catch (e) {
    if (e instanceof DomainError) {
      return redirect({ href: `/orders/${parsed.data.id}?error=${e.code.toLowerCase()}`, locale });
    }
    throw e;
  }

  try {
    const alertTo = env().ADMIN_ALERT_EMAIL;
    if (alertTo) {
      after(() => sendMail({
        to: alertTo,
        ...cancellationRequestEmail({
          locale: request.locale,
          orderNumber: request.orderNumber,
          name: user.name,
          orderUrl: `${SITE_URL}/${locale}/admin/orders/${request.orderId}`,
        }),
      }));
    }
  } catch (e) {
    console.error('[requestOrderCancellation] request saved but notification could not be scheduled', e);
  }
  redirect({ href: `/orders/${parsed.data.id}?notice=cancellation_requested`, locale });
}
