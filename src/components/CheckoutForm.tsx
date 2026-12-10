'use client';

import { useActionState, useEffect } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { placeOrderAction } from '@/actions/orders';
import type { FormState } from '@/lib/form';
import { formatMoney } from '@/lib/format';
import { CheckField, Field, FormMessage, FormStateProvider } from './forms';
import { useCart } from './CartProvider';
import { useCartProducts } from './useCartProducts';

type Defaults = { fullName: string; phone: string; address: string; city: string; email: string };

export function CheckoutForm({ defaults, isRegistered }: { defaults: Defaults; isRegistered: boolean }) {
  const t = useTranslations('checkout');
  const tc = useTranslations('cart');
  const locale = useLocale();
  const router = useRouter();
  const { lines, ready, clear, openCartDrawer } = useCart();
  const { products, loading, error, reload } = useCartProducts();
  const [state, action, pending] = useActionState(placeOrderAction, {} as FormState);

  useEffect(() => {
    if (state.ok && state.data?.orderId) {
      clear(); // the order exists now: empty the browser cart
      if (state.data.guest !== '1') router.push('/orders?placed=1');
    }
  }, [state, clear, router]);

  if (state.ok && state.data?.guest === '1') {
    return (
      <div role="status" className="card space-y-3 p-8 text-center">
        <h2 className="text-xl font-bold">{t('guestPlaced', { orderNumber: String(state.data.orderNumber ?? '') })}</h2>
        <p>{t('guestPlacedDetails')}</p>
        <Link href="/products" className="btn mx-auto">{tc('continueShopping')}</Link>
      </div>
    );
  }
  if (state.ok) return <p role="status" className="alert">{t('redirecting')}</p>;
  if (ready && lines.length === 0) {
    return (
      <div className="card p-8 text-center">
        <p className="text-lg font-semibold">{tc('empty')}</p>
        <Link href="/products" className="btn mt-4">{tc('continueShopping')}</Link>
      </div>
    );
  }

  const bad = !error && lines.some((l) => { const p = products.get(l.productId); return !p || p.stock <= 0; });
  const total = lines.reduce((s, l) => { const p = products.get(l.productId); return p ? s + p.priceCents * l.quantity : s; }, 0);

  return (
    <FormStateProvider state={state} pending={pending}>
      <form action={action} className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Only ids + quantities are sent. The server recomputes prices, totals and stock from MySQL. */}
        <input type="hidden" name="items" value={JSON.stringify(lines)} />
        <div className="card space-y-4 p-4">
          <h2 className="text-lg font-semibold">{t('details')}</h2>
          <FormMessage />
          <Field name="fullName" label={t('fullName')} defaultValue={defaults.fullName} required autoComplete="name" maxLength={120} />
          <Field name="email" label={t('email')} type="email" inputMode="email" defaultValue={defaults.email} required autoComplete="email" maxLength={255} />
          <Field name="phone" label={t('phone')} type="tel" inputMode="tel" defaultValue={defaults.phone} required autoComplete="tel" maxLength={20} />
          <Field name="address" label={t('address')} defaultValue={defaults.address} required autoComplete="street-address" maxLength={255} />
          <Field name="city" label={t('city')} defaultValue={defaults.city} required autoComplete="address-level2" maxLength={100} />
          <Field name="notes" label={t('notes')} rows={3} maxLength={500} hint={t('notesHint')} />
          {isRegistered && <CheckField name="saveDetails" label={t('saveDetails')} defaultChecked />}
        </div>

        <aside className="card h-fit space-y-3 p-4">
          <h2 className="text-lg font-semibold">{t('summary')}</h2>
          {loading ? <div className="skeleton h-20" /> : (
            <ul className="space-y-1 text-sm">
              {lines.map((l) => {
                const p = products.get(l.productId);
                return (
                  <li key={l.productId} className="flex justify-between gap-2">
                    <span className="min-w-0 truncate">{l.quantity} × {p?.title ?? `#${l.productId}`}</span>
                    <span>{p ? formatMoney(p.priceCents * l.quantity, locale) : '—'}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex justify-between border-t border-black pt-3 text-base font-semibold"><span>{tc('total')}</span><span>{formatMoney(total, locale)}</span></div>
          <p className="border border-black p-2 text-sm"><b>{t('payment')}:</b> {t('cod')}</p>
          {error && <p role="alert" className="text-sm font-semibold">{tc('cartLoadError')} <button type="button" onClick={reload} className="underline">{tc('retry')}</button></p>}
          {bad && !loading && <p role="alert" className="text-sm font-semibold">{tc('fixItems')} <button type="button" onClick={openCartDrawer} className="underline">{tc('title')}</button></p>}
          <button type="submit" className="btn w-full" disabled={pending || loading || error || bad}>{pending ? t('placing') : t('placeOrder')}</button>
        </aside>
      </form>
    </FormStateProvider>
  );
}
