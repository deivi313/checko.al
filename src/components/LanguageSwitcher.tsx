'use client';

import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { useLocale } from 'next-intl';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { LOCALE_OPTIONS, routing } from '@/i18n/routing';

export function LanguageSwitcher({ variant = 'dark' }: { variant?: 'dark' | 'light' }) {
  const locale = useLocale();
  const t = useTranslations('nav');
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionsId = useId();
  const selectedLocale = routing.locales.find((option) => option === locale) ?? routing.defaultLocale;

  useEffect(() => {
    if (!open) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const changeLocale = (nextLocale: (typeof routing.locales)[number]) => {
    setOpen(false);
    if (nextLocale !== selectedLocale) {
      startTransition(() => router.replace(pathname + window.location.search, { locale: nextLocale }));
    }
  };
  const triggerTheme = variant === 'light'
    ? 'border-line bg-white text-ink hover:bg-surface focus-visible:outline-brand'
    : 'border-white/30 bg-transparent text-white hover:bg-white/10 focus-visible:outline-white';

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={t('language')}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={optionsId}
        title={LOCALE_OPTIONS[selectedLocale].label}
        disabled={pending}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-60 ${triggerTheme}`}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{LOCALE_OPTIONS[selectedLocale].flag}</span>
        <span>{LOCALE_OPTIONS[selectedLocale].label}</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}>
          <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.09 1.032l-4.25 4.5a.75.75 0 0 1-1.09 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clipRule="evenodd" />
        </svg>
      </button>
      {open && (
        <div id={optionsId} role="listbox" aria-label={t('language')} className="absolute right-0 top-full z-[80] mt-2 min-w-28 rounded-xl border border-line bg-white p-1 text-ink shadow-xl">
          {routing.locales.map((option) => (
            <button
              key={option}
              type="button"
              role="option"
              aria-selected={option === selectedLocale}
              onClick={() => changeLocale(option)}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-surface ${option === selectedLocale ? 'font-semibold text-brand' : ''}`}
            >
              <span aria-hidden="true">{LOCALE_OPTIONS[option].flag}</span>
              <span>{LOCALE_OPTIONS[option].label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
