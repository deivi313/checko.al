'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from '@/i18n/navigation';

type ToastInput = { message: string; kind?: 'success' | 'error'; href?: string; hrefLabel?: string; onAction?: () => void; duration?: number };
type ToastItem = ToastInput & { id: number };

const ToastContext = createContext<((t: ToastInput) => void) | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setItems((cur) => cur.filter((t) => t.id !== id)), []);
  const push = useCallback((t: ToastInput) => {
    const id = nextId.current++;
    setItems((cur) => [{ ...t, id }, ...cur].slice(0, 2));
    setTimeout(() => dismiss(id), t.duration ?? 5000);
  }, [dismiss]);
  const value = useMemo(() => push, [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-100 flex flex-col items-center gap-8 px-4" aria-live="polite">
        {items.map((t, index) => (
          <div key={t.id} role="status"
            className={`toast-notification ${index === 0 ? 'toast-enter' : 'toast-slide-down'} pointer-events-auto w-4/5 max-w-md scale-110 sm:scale-125 flex items-start gap-3 border bg-white p-3 pb-4 text-sm shadow-lg ${t.kind === 'error' ? 'border-2 border-black' : 'border-black'}`}>
            <span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center bg-black text-xs text-white">{t.kind === 'error' ? '!' : '✓'}</span>
            <div className="min-w-0 flex-1">
              <p className="wrap-break-word">{t.message}</p>
              {t.onAction ? (
                <button type="button" className="mt-1 inline-block font-medium underline" onClick={() => { t.onAction?.(); dismiss(t.id); }}>
                  {t.hrefLabel}
                </button>
              ) : t.href ? (
                <Link href={t.href} className="mt-1 inline-block font-medium underline" onClick={() => dismiss(t.id)}>{t.hrefLabel}</Link>
              ) : null}
            </div>
            <button type="button" onClick={() => dismiss(t.id)} className="px-1 text-lg leading-none" aria-label="Close">×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
