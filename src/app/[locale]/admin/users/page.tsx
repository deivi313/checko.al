import { getLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { requireAdmin } from '@/lib/auth/dal';
import { formatDate } from '@/lib/format';
import { listUsers } from '@/lib/services/admin';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { UserActionsMenu } from '@/components/admin/UserActionsMenu';
import { Pagination } from '@/components/Pagination';

type SP = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);

export default async function AdminUsers({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireAdmin();
  const locale = await getLocale();
  const sp = await searchParams;
  const f = {
    role: str(sp.role), active: str(sp.active), customerType: str(sp.type),
    q: str(sp.q)?.trim(), page: Number(str(sp.page)) || 1,
  };
  const { rows, total, pageCount } = await listUsers(f);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Users <span className="text-base font-normal text-neutral-600">({total})</span></h1>
      <AdminFlash sp={sp} />
      <form method="get" action={`/${locale}/admin/users`} className="card grid gap-3 p-4 sm:grid-cols-5">
        <div><label className="label" htmlFor="q">Search</label><input id="q" name="q" defaultValue={f.q ?? ''} className="input" placeholder="Name or email" /></div>
        <div><label className="label" htmlFor="type">Customer type</label><select id="type" name="type" defaultValue={f.customerType ?? ''} className="input"><option value="">All</option><option value="registered">Registered</option><option value="guest">Guest</option></select></div>
        <div><label className="label" htmlFor="r">Role</label><select id="r" name="role" defaultValue={f.role ?? ''} className="input"><option value="">All</option><option value="user">Customers</option><option value="admin">Admins</option></select></div>
        <div><label className="label" htmlFor="a">Status</label><select id="a" name="active" defaultValue={f.active ?? ''} className="input"><option value="">All</option><option value="1">Active</option><option value="0">Disabled</option></select></div>
        <div className="flex items-end gap-2"><button className="btn flex-1">Filter</button><Link href="/admin/users" className="btn-outline">Reset</Link></div>
      </form>
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>User</th><th>Type</th><th>Role</th><th>Orders</th><th>Joined</th><th>Actions</th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={`${u.customerType}-${u.id ?? u.email}`}>
                <td><span className="font-medium">{u.name}</span>{u.id === me.id && ' (you)'}<br /><span className="text-xs text-neutral-600">{u.email}</span>{u.customerType === 'registered' && !u.isActive && <span className="badge ml-2 bg-neutral-200">disabled</span>}</td>
                <td><span className="badge">{u.customerType === 'registered' ? 'Registered' : 'Guest'}</span></td>
                <td>{u.role ?? '—'}</td><td>{u.orderCount}</td><td>{formatDate(u.createdAt, locale, false)}</td>
                <td>
                  {u.customerType !== 'registered' || u.id === me.id ? <span className="text-xs text-neutral-600">—</span> : (
                    <UserActionsMenu userId={u.id} name={u.name} email={u.email} role={u.role ?? 'user'} isActive={u.isActive} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={f.page} pageCount={pageCount} pathname="/admin/users" params={{ q: f.q, role: f.role, active: f.active, type: f.customerType }} />
    </div>
  );
}
