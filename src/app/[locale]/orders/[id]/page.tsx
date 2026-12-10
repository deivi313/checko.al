import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { requireUser } from '@/lib/auth/dal';
import { requestMyOrderCancellationAction } from '@/actions/orders';
import { USER_CANCELLABLE } from '@/lib/constants';
import { formatAlbanianDateTime, formatMoney } from '@/lib/format';
import { idSlug } from '@/lib/slug';
import { getUserOrder } from '@/lib/services/orders';
import { AutoRefresh } from '@/components/AutoRefresh';
import { ConfirmButton } from '@/components/ConfirmButton';
import { StatusBadge } from '@/components/StatusBadge';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = { title: 'Order', robots: { index: false, follow: false } };

export default async function OrderPage({ params, searchParams }: Props) {
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) notFound();
  const user = await requireUser(`/orders/${id}`);
  const order = await getUserOrder(user.id, Number(id)); // ownership is part of the SQL query
  if (!order) notFound();

  const t = await getTranslations('orders');
  const te = await getTranslations('errors');
  const locale = await getLocale();
  const sp = await searchParams;
  const placed = sp.placed === '1';
  const notice = typeof sp.notice === 'string' ? sp.notice : undefined;
  const error = typeof sp.error === 'string' ? sp.error : undefined;
  const canCancel = USER_CANCELLABLE.includes(order.status);
  const canRequestCancellation = canCancel && order.cancellationRequest?.status !== 'pending';

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      {/* Live status: refreshes by itself while the tab is open */}
      {order.status !== 'delivered' && order.status !== 'cancelled' && <AutoRefresh seconds={15} />}
      <Link href="/orders" className="text-sm underline">← {t('title')}</Link>

      {placed && (
        <div role="status" aria-live="polite" className="mx-auto mt-6 max-w-2xl rounded-2xl border border-green-200 bg-green-50 p-8 text-center shadow-sm">
          <p className="text-2xl font-bold text-green-800">✓ {t('placedTitle')}</p>
          <p className="mt-2 text-base text-green-900">{t('placedText')}</p>
        </div>
      )}
      {notice === 'cancelled' && <p role="status" className="alert mt-4">{t('cancelled')}</p>}
      {error && <p role="alert" className="alert alert-error mt-4">{te.has(error) ? te(error) : te('unexpected')}</p>}
      {order.cancellationRequest && (
        <p role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          {t(`cancellation_${order.cancellationRequest.status}`)}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">#{order.orderNumber}</h1>
          <p className="text-sm text-neutral-600">{formatAlbanianDateTime(order.createdAt)}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <div className="card mt-6 divide-y divide-neutral-300">
        {order.items.map((i) => (
          <div key={`${i.productId}-${i.title}`} className="flex items-center justify-between gap-3 p-3 text-sm">
            <div className="min-w-0">
              <Link href={`/product/${idSlug(i.productId, 'x')}`} className="font-medium hover:underline">{i.title}</Link>
              <p className="text-neutral-600">{i.quantity} × {formatMoney(i.unitPriceCents, locale)}</p>
            </div>
            <span className="font-semibold">{formatMoney(i.lineTotalCents, locale)}</span>
          </div>
        ))}
        <div className="flex justify-between p-3 font-semibold"><span>{t('total')}</span><span>{formatMoney(order.totalCents, locale)}</span></div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="card p-4 text-sm">
          <h2 className="mb-2 font-semibold">{t('delivery')}</h2>
          <p>{order.ship.fullName}</p><p>{order.ship.phone}</p><p>{order.ship.address}, {order.ship.city}</p>
          {order.notes && <p className="mt-2 text-neutral-600">{t('notes')}: {order.notes}</p>}
        </div>
        <div className="card p-4 text-sm">
          <h2 className="mb-2 font-semibold">{t('payment')}</h2>
          <p>{t('cod')}</p>
          <p className="text-neutral-600">{t(`payment_${order.paymentStatus}`)}</p>
        </div>
      </div>

      {canRequestCancellation && (
        <form action={requestMyOrderCancellationAction} className="mt-6">
          <input type="hidden" name="id" value={order.id} />
          <ConfirmButton message={t('cancelConfirm')} className="btn-outline">{t('cancelRequest')}</ConfirmButton>
          <p className="mt-2 text-xs text-neutral-600">{t('cancelHint')}</p>
        </form>
      )}
    </div>
  );
}
