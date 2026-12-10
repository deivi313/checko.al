import { getLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { requireAdmin } from '@/lib/auth/dal';
import { ORDER_STATUSES } from '@/lib/constants';
import { formatAlbanianDateTime, formatMoney } from '@/lib/format';
import { listOrders } from '@/lib/services/admin';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { OrderActionsMenu } from '@/components/admin/OrderActionsMenu';
import { AutoRefresh } from '@/components/AutoRefresh';
import { Pagination } from '@/components/Pagination';
import { StatusBadge } from '@/components/StatusBadge';

type SP = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);
const ORDER_SORTS = ['customer', 'date', 'items', 'status', 'total'] as const;

export default async function AdminOrders({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const locale = await getLocale();
  const sp = await searchParams;
  const sortParam = str(sp.sort);
  const sort = ORDER_SORTS.includes(sortParam as (typeof ORDER_SORTS)[number]) ? sortParam as (typeof ORDER_SORTS)[number] : 'date';
  const statusOrderParam = Number(str(sp.statusOrder));
  const f = {
    status: str(sp.status), q: str(sp.q)?.trim(), from: str(sp.from), to: str(sp.to),
    archived: str(sp.archived) === '1', page: Number(str(sp.page)) || 1,
    sort, direction: str(sp.direction) === 'asc' ? 'asc' as const : 'desc' as const,
    statusOrder: Number.isInteger(statusOrderParam) && statusOrderParam >= 0 && statusOrderParam < ORDER_STATUSES.length
      ? statusOrderParam
      : 0,
  };
  if (str(sp.direction) !== 'asc' && str(sp.direction) !== 'desc' && sort !== 'date') f.direction = 'asc';
  const { rows, total, pageCount } = await listOrders(f);
  const sortHref = (column: (typeof ORDER_SORTS)[number]) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({
      status: f.status, q: f.q, from: f.from, to: f.to, archived: f.archived ? '1' : undefined,
    })) {
      if (value) params.set(key, value);
    }
    if (column === 'status') {
      params.set('sort', column);
      params.set('statusOrder', String(f.sort === 'status' ? (f.statusOrder + 1) % ORDER_STATUSES.length : 0));
    } else {
      params.set('sort', column);
      params.set('direction', f.sort === column ? (f.direction === 'asc' ? 'desc' : 'asc') : column === 'date' ? 'desc' : 'asc');
    }
    return `/admin/orders?${params.toString()}`;
  };
  const sortHeader = (column: (typeof ORDER_SORTS)[number], label: string) => {
    const active = f.sort === column;
    const arrow = !active ? '↕' : column === 'status' ? '↻' : f.direction === 'asc' ? '↑' : '↓';
    const statusPriority = ORDER_STATUSES[f.statusOrder].replace(/_/g, ' ');
    const ariaSort = !active ? 'none' : column === 'status' ? 'other' : f.direction === 'asc' ? 'ascending' : 'descending';
    const description = column === 'status' && active
      ? `Status sort order: ${statusPriority} first. Click to cycle status priority.`
      : `Sort by ${label}${active ? (f.direction === 'asc' ? ', ascending' : ', descending') : ''}.`;
    return (
      <th aria-sort={ariaSort}>
        <Link href={sortHref(column)} title={description} aria-label={description} className="inline-flex items-center gap-1">
          {label}<span aria-hidden="true">{arrow}</span>
        </Link>
        {column === 'status' && active && <span className="block text-xs font-normal text-neutral-500">{statusPriority} first</span>}
      </th>
    );
  };

  return (
    <div className="space-y-4">
      <AutoRefresh seconds={30} />
      <h1 className="text-2xl font-bold">{f.archived ? 'Archived orders' : 'Orders'} <span className="text-base font-normal text-neutral-600">({total})</span></h1>
      <AdminFlash sp={sp} />
      <form method="get" action={`/${locale}/admin/orders`} className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div><label className="label" htmlFor="s">Status</label>
          <select id="s" name="status" defaultValue={f.status ?? ''} className="input"><option value="">All</option>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}</select></div>
        <div><label className="label" htmlFor="q">Search</label><input id="q" name="q" defaultValue={f.q ?? ''} className="input" placeholder="Order #, name, phone, email" /></div>
        <div><label className="label" htmlFor="from">From</label><input id="from" type="date" name="from" defaultValue={f.from ?? ''} className="input" /></div>
        <div><label className="label" htmlFor="to">To</label><input id="to" type="date" name="to" defaultValue={f.to ?? ''} className="input" /></div>
        {f.archived && <input type="hidden" name="archived" value="1" />}
        <input type="hidden" name="sort" value={f.sort} />
        <input type="hidden" name="direction" value={f.direction} />
        <input type="hidden" name="statusOrder" value={f.statusOrder} />
        <div className="flex items-end gap-2"><button className="btn flex-1">Filter</button><Link href="/admin/orders" className="btn-outline">Reset</Link></div>
      </form>
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>Order</th>{sortHeader('customer', 'Customer')}{sortHeader('date', 'Date')}{sortHeader('items', 'Items')}{sortHeader('status', 'Status')}{sortHeader('total', 'Total')}<th>Action</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="text-neutral-600">No orders match.</td></tr>}
            {rows.map((o) => (
              <tr key={o.id}>
                <td><Link href={`/admin/orders/${o.id}`} className="font-medium underline">#{o.orderNumber}</Link></td>
                <td>{o.customer}<br /><span className="text-xs text-neutral-600">{o.email}</span><br /><span className="badge mt-1">{o.customerType === 'guest' ? 'Guest' : 'Registered'}</span></td>
                <td>{formatAlbanianDateTime(o.createdAt)}</td><td>{o.itemCount}</td>
                <td><StatusBadge status={o.status} /></td><td>{formatMoney(o.totalCents, locale)}</td>
                <td><OrderActionsMenu orderId={o.id} orderNumber={o.orderNumber} status={o.status} archived={f.archived} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={f.page} pageCount={pageCount} pathname="/admin/orders" params={{ status: f.status, q: f.q, from: f.from, to: f.to, archived: f.archived ? '1' : undefined, sort: f.sort, direction: f.direction, statusOrder: f.statusOrder === 0 ? undefined : String(f.statusOrder) }} />
    </div>
  );
}
