import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { requireUser } from '@/lib/auth/dal';
import { formatAlbanianDateTime, formatMoney } from '@/lib/format';
import { getUserOrders } from '@/lib/services/orders';
import { AutoRefresh } from '@/components/AutoRefresh';
import { StatusBadge } from '@/components/StatusBadge';
import { CheckIcon } from '@/components/icons';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'orders' });
  return { title: t('title'), robots: { index: false, follow: false } };
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser('/orders');
  const t = await getTranslations('orders');
  const locale = await getLocale();
  const { placed } = await searchParams;
  const orders = await getUserOrders(user.id);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <AutoRefresh seconds={20} />
      <h1 className="mb-6 text-2xl font-bold">{t('title')}</h1>
      {placed === '1' && (
        <div role="status" aria-live="polite" className="mx-auto mb-8 max-w-2xl rounded-2xl border border-green-200 bg-green-50 p-8 text-center shadow-sm">
          <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-700">
            <CheckIcon className="h-9 w-9" />
          </span>
          <h2 className="text-2xl font-bold text-green-800">{t('placedTitle')}</h2>
          <p className="mt-2 text-base text-green-900">{t('placedText')}</p>
        </div>
      )}
      {orders.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="font-semibold">{t('empty')}</p>
          <Link href="/products" className="btn mt-4">{t('shop')}</Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="card flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-neutral-50">
                <div>
                  <p className="font-semibold">#{o.orderNumber}</p>
                  <p className="text-sm text-neutral-600">{formatAlbanianDateTime(o.createdAt)} · {t('items', { count: o.items.reduce((s, i) => s + i.quantity, 0) })}</p>
                  {o.cancellationRequest && <p className="mt-1 text-sm font-medium text-amber-800">{t(`cancellation_${o.cancellationRequest.status}`)}</p>}
                </div>
                <div className="flex items-center gap-4">
                  <StatusBadge status={o.status} />
                  <span className="font-semibold">{formatMoney(o.totalCents, locale)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {orders.length > 0 && (
        <div className="mt-6 text-center">
          <Link href="/products" className="btn px-8 py-3 text-xl">{t('continueShopping')}</Link>
        </div>
      )}
    </div>
  );
}
