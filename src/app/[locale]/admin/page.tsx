import { getLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { requireAdmin } from '@/lib/auth/dal';
import { ORDER_STATUSES } from '@/lib/constants';
import { formatAlbanianDateTime, formatMoney } from '@/lib/format';
import { getDashboard } from '@/lib/services/admin';
import { AutoRefresh } from '@/components/AutoRefresh';
import { StatusBadge } from '@/components/StatusBadge';

export default async function AdminDashboard() {
  await requireAdmin();
  const locale = await getLocale();
  const d = await getDashboard();
  const cards = [
    { label: 'Pending orders', value: d.stats.pendingOrders, href: '/admin/orders?status=pending' },
    { label: 'Orders (24h)', value: d.stats.orders24h, href: '/admin/orders' },
    { label: 'Revenue (30 days)', value: formatMoney(d.stats.revenue30d, locale), href: '/admin/orders' },
    { label: 'Customers', value: d.stats.customers, href: '/admin/users?role=user' },
    { label: 'Active products', value: d.stats.products, href: '/admin/products' },
    { label: 'Reviews', value: d.stats.reviews, href: '/admin/reviews' },
    { label: 'Contact messages', value: d.stats.messages, href: '/admin/messages' },
  ];
  return (
    <div className="space-y-8">
      <AutoRefresh seconds={30} />
      <h1 className="text-2xl font-bold">Dashboard</h1>

      {d.lowStock.length > 0 && (
        <section role="alert" className="border-2 border-black bg-neutral-100 p-4">
          <h2 className="font-bold">Stock alert: {d.lowStock.length} product(s) at or below their alert level</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {d.lowStock.map((p) => (
              <li key={p.id}><Link href={`/admin/inventory?q=${encodeURIComponent(p.title)}`} className="underline">{p.title}</Link>: <b>{p.quantity}</b> left {p.quantity === 0 && '(out of stock)'}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="card p-4 hover:bg-neutral-50">
            <p className="text-sm text-neutral-600">{c.label}</p>
            <p className="mt-1 text-2xl font-bold">{c.value}</p>
          </Link>
        ))}
      </div>

      <section>
        <h2 className="mb-2 font-semibold">Orders by status</h2>
        <div className="flex flex-wrap gap-2">
          {ORDER_STATUSES.map((s) => (
            <Link key={s} href={`/admin/orders?status=${s}`} className="card flex items-center gap-2 px-3 py-2 hover:bg-neutral-50"><StatusBadge status={s} /><b>{d.byStatus[s]}</b></Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Latest orders</h2>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Status</th><th>Total</th></tr></thead>
            <tbody>
              {d.recent.length === 0 && <tr><td colSpan={5} className="text-neutral-600">No orders yet.</td></tr>}
              {d.recent.map((o) => (
                <tr key={o.id}>
                  <td><Link href={`/admin/orders/${o.id}`} className="font-medium underline">#{o.orderNumber}</Link></td>
                  <td>{o.customer}</td><td>{formatAlbanianDateTime(o.createdAt)}</td>
                  <td><StatusBadge status={o.status} /></td><td>{formatMoney(o.totalCents, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
