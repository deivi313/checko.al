'use client';

import { useSearchParams } from 'next/navigation';
import { usePathname, useRouter } from '@/i18n/navigation';

/** Sort dropdown that preserves the current filters. */
export function SortSelect({ value, label, options }: { value: string; label: string; options: { value: string; label: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-neutral-700">{label}</span>
      <select value={value} className="input w-auto py-1.5" onChange={(e) => {
        const params = new URLSearchParams(sp.toString());
        if (e.target.value === 'newest') params.delete('sort'); else params.set('sort', e.target.value);
        params.delete('page');
        const qs = params.toString();
        router.push(qs ? `${pathname}?${qs}` : pathname);
      }}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
