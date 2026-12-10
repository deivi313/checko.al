import { getLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { adjustStockAction, setThresholdAction } from '@/actions/admin';
import { requireAdmin } from '@/lib/auth/dal';
import { formatDate } from '@/lib/format';
import { listInventory, listMovements } from '@/lib/services/admin';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { AutoRefresh } from '@/components/AutoRefresh';
import { PendingButton } from '@/components/forms';
import { Pagination } from '@/components/Pagination';

type SP = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);

export default async function AdminInventory({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const locale = await getLocale();
  const sp = await searchParams;
  const f = { q: str(sp.q)?.trim(), stock: str(sp.stock), page: Number(str(sp.page)) || 1 };
  const [{ rows, total, pageCount }, movements] = await Promise.all([listInventory(f), listMovements(undefined, 15)]);

  return (
    <div className="space-y-6">
      <AutoRefresh seconds={30} />
      <h1 className="text-2xl font-bold">Inventory <span className="text-base font-normal text-neutral-600">({total})</span></h1>
      <AdminFlash sp={sp} />
      <form method="get" action={`/${locale}/admin/inventory`} className="card grid gap-3 p-4 sm:grid-cols-3">
        <div><label className="label" htmlFor="q">Search</label><input id="q" name="q" defaultValue={f.q ?? ''} className="input" placeholder="Title or brand" /></div>
        <div><label className="label" htmlFor="s">Stock</label><select id="s" name="stock" defaultValue={f.stock ?? ''} className="input"><option value="">All</option><option value="low">Low (at or below alert level)</option><option value="out">Out of stock</option></select></div>
        <div className="flex items-end gap-2"><button className="btn flex-1">Filter</button><Link href="/admin/inventory" className="btn-outline">Reset</Link></div>
      </form>

      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>Product</th><th>Stock</th><th>Alert level</th><th>Add / remove stock</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={4} className="text-neutral-600">Nothing matches.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td><span className="font-medium">{r.title}</span><br /><span className="text-xs text-neutral-600">{r.brand}{!r.isActive && ' · hidden'}</span></td>
                <td>
                  <span className="text-lg font-bold">{r.quantity}</span>{' '}
                  {r.quantity === 0 ? <span className="badge bg-black text-white">OUT</span> : r.quantity <= r.threshold ? <span className="badge">LOW</span> : null}
                </td>
                <td>
                  <form action={setThresholdAction} className="flex items-center gap-1">
                    <input type="hidden" name="productId" value={r.id} />
                    <input name="threshold" defaultValue={r.threshold} inputMode="numeric" className="input w-16" aria-label="Alert level" />
                    <PendingButton className="btn-outline btn-sm">Set</PendingButton>
                  </form>
                </td>
                <td>
                  <form action={adjustStockAction} className="flex flex-wrap items-center gap-1">
                    <input type="hidden" name="productId" value={r.id} />
                    <input name="delta" placeholder="+10 / -3" inputMode="numeric" required className="input w-24" aria-label="Change" />
                    <input name="note" placeholder="Reason (optional)" maxLength={255} className="input w-40" aria-label="Reason" />
                    <PendingButton>Apply</PendingButton>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={f.page} pageCount={pageCount} pathname="/admin/inventory" params={{ q: f.q, stock: f.stock }} />

      <section>
        <h2 className="mb-2 font-semibold">Recent stock movements</h2>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>When</th><th>Product</th><th>Type</th><th>Change</th><th>New stock</th><th>By / note</th></tr></thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id}>
                  <td>{formatDate(m.createdAt, locale)}</td><td>{m.title}</td><td>{String(m.type).replace('_', ' ')}</td>
                  <td className="font-semibold">{m.change > 0 ? `+${m.change}` : m.change}</td><td>{m.after}</td>
                  <td>{m.actor ?? 'customer'}{m.note ? ` · ${m.note}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
