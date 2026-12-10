'use server';

import { headers } from 'next/headers';
import { getLocale } from 'next-intl/server';
import type { AppLocale } from '@/i18n/routing';
import { getClientIp, ipRateLimit } from '@/lib/security/rate-limit';
import { getProductsByIds, type ProductCard } from '@/lib/services/catalog';

export type CartProductsResponse =
  | { ok: true; products: ProductCard[] }
  | { ok: false; reason: 'invalid_request' | 'rate_limited' };

/** The cart lives in localStorage (ids + quantities only). This returns the CURRENT price/stock/title for display. */
export async function getCartProductsAction(ids: number[]): Promise<CartProductsResponse> {
  if (!Array.isArray(ids) || ids.length > 50 || !ids.every((n) => Number.isInteger(n) && n > 0)) {
    return { ok: false, reason: 'invalid_request' };
  }
  const ip = getClientIp(await headers());
  const limited = await ipRateLimit('cart', ip, { limit: 120, windowSec: 60 });
  if (!limited.ok) return { ok: false, reason: 'rate_limited' };
  return { ok: true, products: await getProductsByIds(ids, (await getLocale()) as AppLocale) };
}
