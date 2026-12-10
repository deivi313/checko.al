'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Link } from '@/i18n/navigation';
import { ArrowRightIcon } from './icons';

type Brand = { id: number; name: string; logoUrl: string | null; meta: string };

// Show a monogram when the admin hasn't uploaded a brand logo.
const initials = (name: string) => (name.match(/[\p{L}\p{N}]+/gu) ?? [name]).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

/** Horizontal, swipeable brand carousel (scroll-snap). Auto-advances; pauses on hover/focus/touch and for reduced-motion users. */
export function BrandsCarousel({ brands, title, subtitle, prevLabel, nextLabel }: {
  brands: Brand[]; title: string; subtitle: string; prevLabel: string; nextLabel: string;
}) {
  const list = useRef<HTMLUListElement>(null);
  const [paused, setPaused] = useState(false);
  const [pagination, setPagination] = useState({ current: 0, count: 1 });

  const page = (dir: 1 | -1) => {
    const el = list.current;
    if (!el) return;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    if (dir === 1 && atEnd) el.scrollTo({ left: 0, behavior: 'smooth' });
    else el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  const goToPage = (index: number) => {
    const el = list.current;
    if (el) el.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' });
  };

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => page(1), 3500);
    return () => clearInterval(id);
  }, [paused]);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const updatePagination = () => {
      const width = el.clientWidth;
      const count = width > 0 ? Math.max(1, Math.ceil(el.scrollWidth / width)) : 1;
      const current = width > 0 ? Math.min(count - 1, Math.round(el.scrollLeft / width)) : 0;
      setPagination({ current, count });
    };
    el.addEventListener('scroll', updatePagination, { passive: true });
    window.addEventListener('resize', updatePagination);
    updatePagination();
    return () => {
      el.removeEventListener('scroll', updatePagination);
      window.removeEventListener('resize', updatePagination);
    };
  }, [brands.length]);

  if (brands.length === 0) return null;
  return (
    <section aria-labelledby="brands" className="mx-auto max-w-6xl px-4 py-10 sm:py-14"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} onTouchStart={() => setPaused(true)}>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 id="brands" className="text-2xl font-extrabold text-brand sm:text-3xl">{title}</h2>
          <p className="mt-1 text-sm text-neutral-700">{subtitle}</p>
        </div>
      </div>
      <div className="relative">
        <button type="button" onClick={() => page(-1)} aria-label={prevLabel} className="absolute left-1 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-brand transition-colors hover:bg-white/95 hover:shadow-sm focus-visible:bg-white/95 sm:flex"><ArrowRightIcon className="h-4 w-4 rotate-180" strokeWidth={1.5} /></button>
        <ul ref={list} className="brand-carousel-scroll flex min-w-0 flex-1 snap-x snap-mandatory gap-2 overflow-x-auto scroll-smooth py-2 sm:gap-6">
          {brands.map((b) => (
            <li key={b.id} className="brand-carousel-item snap-start">
              <Link href={`/products?brand=${b.id}`} className="flex h-full w-full flex-col items-center gap-1.5 rounded-xl border border-line bg-white px-0.5 pt-3 pb-3 text-center transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md sm:gap-2 sm:px-1.25 sm:pt-4 sm:pb-4 lg:pt-7">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg text-sm font-extrabold text-brand sm:h-24 sm:w-24 sm:text-lg">
                  {b.logoUrl ? <Image src={b.logoUrl} alt="" width={96} height={96} sizes="(min-width: 640px) 96px, 56px" quality={75} className="h-full w-full object-contain" /> : initials(b.name)}
                </span>
                <span className="line-clamp-1 text-xs font-semibold sm:text-sm">{b.name}</span>
                <span className="text-[10px] text-neutral-600 sm:text-xs">{b.meta}</span>
              </Link>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => page(1)} aria-label={nextLabel} className="absolute right-1 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-brand transition-colors hover:bg-white/95 hover:shadow-sm focus-visible:bg-white/95 sm:flex"><ArrowRightIcon className="h-4 w-4" strokeWidth={1.5} /></button>
      </div>
      <nav aria-label={title} className="mt-3 flex justify-center gap-2">
        {Array.from({ length: pagination.count }, (_, index) => (
          <button
            key={index}
            type="button"
            onClick={() => goToPage(index)}
            aria-label={`${title}: ${index + 1}`}
            aria-current={pagination.current === index ? 'true' : undefined}
            className={`h-2.5 w-2.5 rounded-full transition-colors ${pagination.current === index ? 'bg-brand' : 'bg-brand/25 hover:bg-brand/50'}`}
          />
        ))}
      </nav>
    </section>
  );
}
