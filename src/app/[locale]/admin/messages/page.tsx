import { getLocale } from 'next-intl/server';
import { deleteMessageAction } from '@/actions/admin';
import { requireAdmin } from '@/lib/auth/dal';
import { formatDate } from '@/lib/format';
import { listMessagesAdmin } from '@/lib/services/admin';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { ConfirmButton } from '@/components/ConfirmButton';

export default async function AdminMessages({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const locale = await getLocale();
  const messages = await listMessagesAdmin();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Contact messages <span className="text-base font-normal text-neutral-600">({messages.length})</span></h1>
      <AdminFlash sp={await searchParams} />
      {messages.length === 0 && <p className="card p-6 text-neutral-600">No messages yet. They appear here when visitors use the contact form in the footer.</p>}
      <ul className="space-y-3">
        {messages.map((m) => (
          <li key={m.id} className="card flex flex-wrap items-start justify-between gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm"><span className="font-semibold">{m.name}</span> · <a className="underline" href={`mailto:${encodeURI(m.email)}`}>{m.email}</a> <span className="text-xs text-neutral-600">· {formatDate(m.createdAt, locale)}</span></p>
              <p className="mt-2 whitespace-pre-line wrap-break-word text-sm">{m.message}</p>
            </div>
            <form action={deleteMessageAction}><input type="hidden" name="id" value={m.id} /><ConfirmButton message="Delete this message?">Delete</ConfirmButton></form>
          </li>
        ))}
      </ul>
    </div>
  );
}
