import { Link } from '@/i18n/navigation';

/** Server-rendered pagination that keeps the current filters. */
export function Pagination({ page, pageCount, pathname, params }: { page: number; pageCount: number; pathname: string; params: Record<string, string | string[] | undefined> }) {
  if (pageCount <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (Array.isArray(v)) v.forEach((value) => sp.append(k, value));
      else if (v) sp.set(k, v);
    }
    if (p > 1) sp.set('page', String(p));
    const qs = sp.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);
  return (
    <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-1 text-sm">
      {page > 1 && <Link href={href(page - 1)} className="btn-outline btn-sm" aria-label="Previous">←</Link>}
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-1">
          {i > 0 && p - pages[i - 1] > 1 && <span aria-hidden>…</span>}
          <Link href={href(p)} aria-current={p === page ? 'page' : undefined} className={p === page ? 'btn btn-sm' : 'btn-outline btn-sm'}>{p}</Link>
        </span>
      ))}
      {page < pageCount && <Link href={href(page + 1)} className="btn-outline btn-sm" aria-label="Next">→</Link>}
    </nav>
  );
}
