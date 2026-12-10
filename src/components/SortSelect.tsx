'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { usePathname, useRouter } from '@/i18n/navigation';
import { SortIcon } from './icons';

/** Sort menu that preserves the current filters. */
export function SortSelect({ value, label, options, variant = 'button' }: {
  value: string;
  label: string;
  options: { value: string; label: string }[];
  variant?: 'button' | 'select';
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selectedLabel = options.find((option) => option.value === value)?.label ?? options[0]?.label ?? label;

  useEffect(() => {
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, []);

  const select = (sort: string) => {
    const params = new URLSearchParams(sp.toString());
    if (sort === 'newest') params.delete('sort'); else params.set('sort', sort);
    params.delete('page');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
    setOpen(false);
  };

  if (variant === 'select') {
    return (
      <label className="flex items-center gap-2 text-sm">
        <span className="text-neutral-700">{label}</span>
        <select value={value} className="input w-auto py-1.5" onChange={(event) => select(event.target.value)}>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={`${label}: ${selectedLabel}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="product-sort-options"
        onClick={() => setOpen((previous) => !previous)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false);
        }}
        className="btn-outline min-h-11"
      >
        <SortIcon className="h-5 w-5" />
        {label}
      </button>
      {open && (
        <div
          id="product-sort-options"
          role="menu"
          aria-label={label}
          className="absolute left-0 top-full z-30 mt-2 min-w-52 overflow-hidden rounded-xl border border-line bg-white p-1.5 shadow-xl"
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              aria-checked={value === option.value}
              onClick={() => select(option.value)}
              className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-surface ${value === option.value ? 'font-semibold text-brand' : ''}`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
