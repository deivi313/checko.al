'use client';

import { useSearchParams } from 'next/navigation';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { CloseIcon } from './icons';

export type MultiSelectOption = { id: number; label: string; count?: number };

export function MultiSelectFilter({
  name,
  heading,
  allLabel,
  options,
  selectedIds,
  clearHref,
  clearLabel,
}: {
  name: 'category' | 'brand';
  heading: string;
  allLabel: string;
  options: MultiSelectOption[];
  selectedIds: number[];
  clearHref?: string;
  clearLabel?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const update = (id: number | undefined, checked: boolean) => {
    const params = new URLSearchParams(searchParams.toString());
    const selected = params.getAll(name);
    const next = id === undefined
      ? []
      : checked
        ? [...new Set([...selected, String(id)])]
        : selected.filter((value) => value !== String(id));

    params.delete(name);
    next.forEach((value) => params.append(name, value));
    params.delete('page');

    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return (
    <fieldset>
      <legend className="mb-2 flex w-full items-center justify-between gap-2 px-3 text-xs font-bold uppercase tracking-wider text-neutral-600">
        <span>{heading}</span>
        {clearHref && clearLabel && (
          <Link
            href={clearHref}
            scroll={false}
            aria-label={clearLabel}
            title={clearLabel}
            className="-mr-2 inline-flex h-8 w-8 items-center justify-center rounded-full text-brand hover:bg-surface"
          >
            <CloseIcon className="h-4 w-4" />
          </Link>
        )}
      </legend>
      <ul className="space-y-0.5">
        <li>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-sm hover:bg-surface">
            <input
              type="checkbox"
              checked={selectedIds.length === 0}
              onChange={() => update(undefined, true)}
              className="h-4 w-4 rounded border-line text-brand focus:ring-brand"
            />
            <span>{allLabel}</span>
          </label>
        </li>
        {options.map((option) => (
          <li key={option.id}>
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-sm hover:bg-surface">
              <span className="flex min-w-0 items-center gap-2">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(option.id)}
                  onChange={(event) => update(option.id, event.target.checked)}
                  className="h-4 w-4 shrink-0 rounded border-line text-brand focus:ring-brand"
                />
                <span className="truncate">{option.label}</span>
              </span>
              {option.count !== undefined && <span className="shrink-0 text-xs text-neutral-600">{option.count}</span>}
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
