import { getLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { reviewCancellationRequestAction } from '@/actions/admin';
import { requireAdmin } from '@/lib/auth/dal';
import { formatAlbanianDateTime, formatMoney } from '@/lib/format';
import { listPendingCancellationRequestsAdmin } from '@/lib/services/admin';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { AutoRefresh } from '@/components/AutoRefresh';
import { ConfirmButton } from '@/components/ConfirmButton';
import { StatusBadge } from '@/components/StatusBadge';

type SearchParams = Record<string, string | string[] | undefined>;

export default async function AdminCancellationRequests({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const locale = await getLocale();
  const requests = await listPendingCancellationRequestsAdmin();

  return (
    <div className="space-y-4">
      <AutoRefresh seconds={20} />
      <h1 className="text-2xl font-bold">Cancellation requests <span className="text-base font-normal text-neutral-600">({requests.length} pending)</span></h1>
      <AdminFlash sp={await searchParams} />
      {requests.length === 0 ? (
        <p className="card p-6 text-neutral-600">There are no pending cancellation requests.</p>
      ) : (
        <ul className="space-y-3">
          {requests.map((request) => (
            <li key={request.id} className="card flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="font-semibold">
                  <Link href={`/admin/orders/${request.orderId}`} className="underline">Order #{request.orderNumber}</Link>
                </p>
                <p className="text-sm">{request.customer} · <a href={`mailto:${encodeURI(request.email)}`} className="underline">{request.email}</a></p>
                <p className="text-sm text-neutral-600">
                  Requested {formatAlbanianDateTime(request.requestedAt)} · {formatMoney(request.totalCents, locale)} · order status: {request.orderStatus.replace(/_/g, ' ')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <form action={reviewCancellationRequestAction}>
                  <input type="hidden" name="id" value={request.id} />
                  <input type="hidden" name="decision" value="approved" />
                  <ConfirmButton message="Approve cancellation? The order will be cancelled and all items returned to stock." className="btn">
                    Approve and cancel
                  </ConfirmButton>
                </form>
                <form action={reviewCancellationRequestAction}>
                  <input type="hidden" name="id" value={request.id} />
                  <input type="hidden" name="decision" value="denied" />
                  <ConfirmButton message="Deny this cancellation request? The order will remain active." className="btn-outline">
                    Deny request
                  </ConfirmButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
