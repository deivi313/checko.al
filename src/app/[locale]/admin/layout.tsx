import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/auth/dal';
import { AdminNav } from '@/components/admin/AdminNav';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin(); // layer 2 (layer 1 = proxy.ts). Each page and Server Action checks again.
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 md:flex-row">
      <aside className="md:w-52 md:shrink-0"><AdminNav /></aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
