import { getLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { deleteProductAction } from '@/actions/admin';
import { requireAdmin } from '@/lib/auth/dal';
import { formatMoney } from '@/lib/format';
import { getBrands, getCategories } from '@/lib/services/catalog';
import { listProductsAdmin } from '@/lib/services/admin';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { ConfirmButton } from '@/components/ConfirmButton';
import { Pagination } from '@/components/Pagination';

type SP = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);
const id = (v?: string) => (v && /^\d{1,12}$/.test(v) ? Number(v) : undefined);
const PRODUCT_SORTS = ['product', 'category', 'price', 'stock', 'flags'] as const;

export default async function AdminProducts({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const locale = await getLocale();
  const sp = await searchParams;
  const sortParam = str(sp.sort);
  const sort = PRODUCT_SORTS.includes(sortParam as (typeof PRODUCT_SORTS)[number]) ? sortParam as (typeof PRODUCT_SORTS)[number] : undefined;
  const f = {
    q: str(sp.q)?.trim(), categoryId: id(str(sp.category)), brandId: id(str(sp.brand)),
    status: str(sp.status), weekly: str(sp.weekly), page: Number(str(sp.page)) || 1,
    sort, direction: str(sp.direction) === 'desc' ? 'desc' as const : 'asc' as const,
  };
  const [{ rows, total, pageCount }, categories, brands] = await Promise.all([listProductsAdmin(f), getCategories('en'), getBrands()]);
  const sortHref = (column: (typeof PRODUCT_SORTS)[number]) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({
      q: f.q,
      category: f.categoryId ? String(f.categoryId) : undefined,
      brand: f.brandId ? String(f.brandId) : undefined,
      status: f.status,
      weekly: f.weekly,
    })) {
      if (value) params.set(key, value);
    }
    params.set('sort', column);
    params.set('direction', f.sort === column && f.direction === 'asc' ? 'desc' : 'asc');
    return `/admin/products?${params.toString()}`;
  };
  const sortHeader = (column: (typeof PRODUCT_SORTS)[number], label: string) => {
    const active = f.sort === column;
    const arrow = !active ? '↕' : f.direction === 'asc' ? '↑' : '↓';
    const description = `Sort by ${label}${active ? (f.direction === 'asc' ? ', ascending' : ', descending') : ''}.`;
    return (
      <th aria-sort={!active ? 'none' : f.direction === 'asc' ? 'ascending' : 'descending'}>
        <Link href={sortHref(column)} title={description} aria-label={description} className="inline-flex items-center gap-1">
          {label}<span aria-hidden="true">{arrow}</span>
        </Link>
      </th>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Products <span className="text-base font-normal text-neutral-600">({total})</span></h1>
        <Link href="/admin/products/new" className="btn">Add product</Link>
      </div>
      <AdminFlash sp={sp} />
      <form method="get" action={`/${locale}/admin/products`} className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-7">
        <div className="lg:col-span-2"><label className="label" htmlFor="q">Search</label><input id="q" name="q" defaultValue={f.q ?? ''} className="input" placeholder="Title or brand" /></div>
        <div><label className="label" htmlFor="c">Category</label><select id="c" name="category" defaultValue={f.categoryId ?? ''} className="input"><option value="">All</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label className="label" htmlFor="b">Brand</label><select id="b" name="brand" defaultValue={f.brandId ?? ''} className="input"><option value="">All</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
        <div><label className="label" htmlFor="st">Visibility</label><select id="st" name="status" defaultValue={f.status ?? ''} className="input"><option value="">All</option><option value="active">Visible</option><option value="inactive">Hidden</option></select></div>
        <div className="flex items-end gap-2 lg:col-span-2"><label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="weekly" value="1" defaultChecked={f.weekly === '1'} className="accent-black" />Deals</label><button className="btn flex-1">Filter</button><Link href="/admin/products" className="btn-outline">Reset</Link></div>
        {f.sort && <input type="hidden" name="sort" value={f.sort} />}
        {f.sort && <input type="hidden" name="direction" value={f.direction} />}
      </form>
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr>{sortHeader('product', 'Product')}{sortHeader('category', 'Category')}{sortHeader('price', 'Price')}{sortHeader('stock', 'Stock')}{sortHeader('flags', 'Flags')}<th>Actions</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="text-neutral-600">No products match.</td></tr>}
            {rows.map((p) => (
              <tr key={p.id}>
                <td><span className="font-medium">{p.title}</span><br /><span className="text-xs text-neutral-600">{p.brand}</span></td>
                <td>{p.category}</td><td>{formatMoney(p.priceCents, locale)}</td>
                <td className={p.quantity === 0 ? 'font-bold' : ''}>{p.quantity}</td>
                <td className="space-x-1">{p.weeklyDeal && <span className="badge">deal</span>}{!p.isActive && <span className="badge bg-neutral-200">hidden</span>}</td>
                <td><div className="flex gap-2">
                  <Link href={`/admin/products/${p.id}/edit`} className="btn-outline btn-sm">Edit</Link>
                  <form action={deleteProductAction}><input type="hidden" name="id" value={p.id} /><ConfirmButton message="Delete this product? Products that were already ordered are hidden instead.">Delete</ConfirmButton></form>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={f.page} pageCount={pageCount} pathname="/admin/products" params={{ q: f.q, category: f.categoryId ? String(f.categoryId) : undefined, brand: f.brandId ? String(f.brandId) : undefined, status: f.status, weekly: f.weekly, sort: f.sort, direction: f.sort ? f.direction : undefined }} />
    </div>
  );
}
