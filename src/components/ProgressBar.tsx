'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/** Detects that a navigation finished (path or query changed). */
function RouteWatcher({ onDone }: { onDone: () => void }) {
  const pathname = usePathname();
  const search = useSearchParams();
  useEffect(() => { onDone(); }, [pathname, search, onDone]);
  const previousPathname = useRef(pathname);
  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    if (location.hash && location.hash !== '#page-top') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

/**
 * Top loading bar with a percentage. The browser cannot know the real progress of a server-rendered navigation,
 * so it advances asymptotically towards ~90% and jumps to 100% when the new route has rendered.
 */
export function ProgressBar() {
  const [value, setValue] = useState<number | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failsafe = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finish = useCallback(() => {
    if (tick.current) { clearInterval(tick.current); tick.current = null; }
    if (failsafe.current) { clearTimeout(failsafe.current); failsafe.current = null; }
    setValue((v) => (v === null ? null : 100));
    if (hide.current) clearTimeout(hide.current);
    hide.current = setTimeout(() => setValue(null), 250);
  }, []);

  const start = useCallback(() => {
    if (tick.current) return;
    if (hide.current) { clearTimeout(hide.current); hide.current = null; }
    setValue(8);
    tick.current = setInterval(() => setValue((v) => (v === null ? null : Math.min(92, v + (92 - v) * 0.08 + Math.random()))), 200);
    failsafe.current = setTimeout(finish, 15_000);
  }, [finish]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      try {
        const url = new URL(a.href, location.href);
        if (url.origin !== location.origin) return;
        const navigates = url.pathname + url.search !== location.pathname + location.search;
        if (navigates) start();
        if (url.hash && url.hash !== '#page-top') return;
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      } catch { /* ignore malformed hrefs */ }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [start]);

  return (
    <>
      <Suspense fallback={null}><RouteWatcher onDone={finish} /></Suspense>
      {value !== null && (
        <div role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} className="pointer-events-none fixed inset-x-0 top-0 z-[200]">
          <div className="h-[3px] bg-black transition-[width] duration-200 ease-out" style={{ width: `${value}%` }} />
          <span className="absolute right-2 top-1.5 bg-black px-1.5 py-0.5 text-[10px] font-semibold text-white">{Math.round(value)}%</span>
        </div>
      )}
    </>
  );
}
