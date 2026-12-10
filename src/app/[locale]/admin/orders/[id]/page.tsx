import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { reviewCancellationRequestAction } from '@/actions/admin';
import { requireAdmin } from '@/lib/auth/dal';
import { ORDER_TRANSITIONS } from '@/lib/constants';
import { formatAlbanianDateTime, formatMoney } from '@/lib/format';
import { getOrderForAdmin, listOrderCancellationRequestsAdmin } from '@/lib/services/admin';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { ConfirmButton } from '@/components/ConfirmButton';
import { OrderActionsMenu } from '@/components/admin/OrderActionsMenu';
import { OrderStatusForm } from '@/components/admin/OrderStatusForm';
import { StatusBadge } from '@/components/StatusBadge';

export default async function AdminOrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) notFound();
  const order = await getOrderForAdmin(Number(id));
  if (!order) notFound();
  const locale = await getLocale();
  const next = ORDER_TRANSITIONS[order.status];
  const isFinalStatus = order.status === 'delivered' || order.status === 'cancelled';
  const cancellationRequests = await listOrderCancellationRequestsAdmin(order.id);

  return (
    <div className="space-y-6">
      <Link href="/admin/orders" className="text-sm underline">← Orders</Link>
      <AdminFlash sp={await searchParams} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">#{order.orderNumber}</h1><p className="text-sm text-neutral-600">{formatAlbanianDateTime(order.createdAt)} · language: {order.locale}</p></div>
        <div className="flex items-center gap-3">
          <StatusBadge status={order.status} size="large" />
          <OrderActionsMenu orderId={order.id} orderNumber={order.orderNumber} status={order.status} archived={Boolean(order.archivedAt)} />
        </div>
      </div>
      {order.archivedAt && <p role="status" className="alert">This order is archived. It is hidden from the active orders list.</p>}

      {isFinalStatus ? (
        <p className="text-sm text-neutral-600">This status is final. To overwrite it, use the three-dot menu.</p>
      ) : (
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Change status</h2>
          <OrderStatusForm orderId={order.id} statuses={next} />
          <p className="mt-3 text-xs text-neutral-600">Cancelling returns items to stock.</p>
        </section>
      )}

      {cancellationRequests.length > 0 && (
        <section className="card space-y-3 p-4">
          <h2 className="font-semibold">Cancellation requests</h2>
          <ul className="space-y-3">
            {cancellationRequests.map((request) => (
              <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-3 last:border-0 last:pb-0">
                <p className="text-sm">
                  {request.status.toUpperCase()} · requested {formatAlbanianDateTime(request.requestedAt)}
                  {request.reviewedAt && <> · reviewed {formatAlbanianDateTime(request.reviewedAt)}{request.reviewer ? ` by ${request.reviewer}` : ''}</>}
                </p>
                {request.status === 'pending' && (
                  <div className="flex gap-2">
                    <form action={reviewCancellationRequestAction}>
                      <input type="hidden" name="id" value={request.id} />
                      <input type="hidden" name="decision" value="approved" />
                      <ConfirmButton message="Approve cancellation? The order will be cancelled and all items returned to stock." className="btn btn-sm">
                        Approve
                      </ConfirmButton>
                    </form>
                    <form action={reviewCancellationRequestAction}>
                      <input type="hidden" name="id" value={request.id} />
                      <input type="hidden" name="decision" value="denied" />
                      <ConfirmButton message="Deny this cancellation request? The order will remain active." className="btn-outline btn-sm">
                        Deny
                      </ConfirmButton>
                    </form>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card p-4 text-sm"><h2 className="mb-2 font-semibold">Customer · {order.customerType === 'guest' ? 'Guest user' : 'Registered user'}</h2><p>{order.user.name}</p><p>{order.user.email}</p></section>
        <section className="card p-4 text-sm">
          <h2 className="mb-2 font-semibold">Delivery</h2>
          <p>{order.ship.fullName}</p><p>{order.ship.phone}</p><p>{order.ship.address}, {order.ship.city}</p>
          {order.notes && <p className="mt-2"><b>Notes:</b> {order.notes}</p>}
        </section>
      </div>

      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>Item</th><th>Unit price</th><th>Qty</th><th>Total</th></tr></thead>
          <tbody>
            {order.items.map((i) => <tr key={`${i.productId}-${i.title}`}><td>{i.title}</td><td>{formatMoney(i.unitPriceCents, locale)}</td><td>{i.quantity}</td><td>{formatMoney(i.lineTotalCents, locale)}</td></tr>)}
            <tr><td colSpan={3} className="text-right font-semibold">Total (cash on delivery, payment: {order.paymentStatus})</td><td className="font-semibold">{formatMoney(order.totalCents, locale)}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
