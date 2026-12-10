import { getLocale } from 'next-intl/server';
import { deleteReviewAction } from '@/actions/admin';
import { requireAdmin } from '@/lib/auth/dal';
import { formatDate } from '@/lib/format';
import { listReviewsAdmin } from '@/lib/services/admin';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { ConfirmButton } from '@/components/ConfirmButton';
import { Stars } from '@/components/Stars';

export default async function AdminReviews({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const locale = await getLocale();
  const data = await listReviewsAdmin();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Reviews <span className="text-base font-normal text-neutral-600">({data.count}{data.count > 0 && ` · average ${data.average.toFixed(1)}/5`})</span></h1>
      <AdminFlash sp={await searchParams} />
      {data.rows.length === 0 && <p className="card p-6 text-neutral-600">No reviews yet.</p>}
      <ul className="space-y-3">
        {data.rows.map((r) => (
          <li key={r.id} className="card flex flex-wrap items-start justify-between gap-3 p-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><Stars rating={r.rating} /><span className="text-sm font-semibold">{r.userName}</span><span className="text-xs text-neutral-600">{r.userEmail} · {formatDate(r.createdAt, locale)}</span></div>
              {r.comment ? <p className="mt-2 whitespace-pre-line text-sm">{r.comment}</p> : <p className="mt-2 text-sm text-neutral-600">(no comment)</p>}
            </div>
            <form action={deleteReviewAction}><input type="hidden" name="id" value={r.id} /><ConfirmButton message="Delete this review?">Delete</ConfirmButton></form>
          </li>
        ))}
      </ul>
    </div>
  );
}
