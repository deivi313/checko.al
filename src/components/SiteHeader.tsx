'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { logoutAction } from '@/actions/auth';
import { CloseIcon, MenuIcon, SearchIcon, UserIcon } from './icons';
import { CartDrawer } from './CartDrawer';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Logo } from './Logo';
import { SearchAutocomplete } from './SearchAutocomplete';

type User = { name: string; role: 'user' | 'admin' };
type Props = { user: User | null };

function AccountMenu({ user }: { user: User }) {
  const t = useTranslations('nav');
  const [open, setOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setOpen(false);
        setLocked(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setLocked(false);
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

  const close = () => {
    setOpen(false);
    setLocked(false);
  };
  const itemClass = 'block rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-surface focus-visible:bg-surface focus-visible:outline-none';

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={() => { if (!locked) setOpen(true); }}
      onMouseLeave={() => { if (!locked) setOpen(false); }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={`${t('profile')}: ${user.name}`}
        aria-expanded={open}
        aria-pressed={locked}
        aria-controls="account-menu"
        title={user.name}
        className="rounded-full border border-white/30 p-2 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        onClick={() => {
          const nextLocked = !locked;
          setLocked(nextLocked);
          setOpen(nextLocked);
        }}
      >
        <UserIcon className="h-5 w-5" />
      </button>
      {open && (
        <div id="account-menu" className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-line bg-white p-2 text-ink shadow-xl">
          <p className="truncate border-b border-line px-3 pb-3 pt-2 text-sm font-semibold">{user.name}</p>
          <div className="space-y-1 pt-2">
            {user.role === 'admin' && <Link href="/admin" onClick={close} className={`${itemClass} font-semibold`}>{t('admin')}</Link>}
            <Link href="/orders" onClick={close} className={itemClass}>{t('orders')}</Link>
            <Link href="/profile" onClick={close} className={itemClass}>{t('profile')}</Link>
            <form action={logoutAction} onSubmit={close}>
              <button type="submit" className={`${itemClass} w-full text-left text-red-700 hover:bg-red-50 focus-visible:bg-red-50`}>{t('logout')}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function SiteHeader({ user }: Props) {
  const t = useTranslations('nav');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [focusSearch, setFocusSearch] = useState(false);
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (open && focusSearch) {
      mobileSearchRef.current?.focus();
      setFocusSearch(false);
    }
  }, [open, focusSearch]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [open]);

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    close();
    setQ('');
    router.push(q.trim() ? `/products?q=${encodeURIComponent(q.trim())}` : '/products');
  };
  const selectSuggestion = () => {
    setQ('');
    close();
  };

  const links = (
    <>
      <Link href="/" onClick={close} className="hover:text-accent">{t('home')}</Link>
      <Link href="/products" onClick={close} className="hover:text-accent">{t('shop')}</Link>
      <Link href="/contact" onClick={close} className="hover:text-accent">{t('contact')}</Link>
    </>
  );

  const guestAccount = user ? null : (
    <>
      <Link href="/login" onClick={close} className="hover:text-accent">{t('login')}</Link>
      <Link href="/register" onClick={close} className="rounded-full border border-white/40 px-4 py-1.5 font-semibold hover:bg-white/10">{t('register')}</Link>
    </>
  );
  const mobileAccountItem = 'block rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

  return (
    <header id="page-top" className="sticky top-0 z-40 bg-brand text-white shadow-md">
      <div className="relative z-10 mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link href="/" aria-label="Home" onClick={close} className="shrink-0"><Logo /></Link>
        <nav className="ml-4 hidden items-center gap-5 text-sm font-medium lg:flex">{links}</nav>

        <form role="search" onSubmit={search} className="relative ml-auto hidden max-w-xs flex-1 lg:block">
          <SearchAutocomplete
            id="desktop-search"
            value={q}
            onValueChange={setQ}
            enabled={!open}
            placeholder={t('search')}
            ariaLabel={t('search')}
            clearLabel={t('clearSearch')}
            onSelect={selectSuggestion}
            inputClassName="w-full rounded-full border-0 bg-white py-2 pl-9 pr-10 text-sm text-ink placeholder:text-neutral-500"
            iconClassName="left-3 h-4 w-4"
          />
        </form>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <div className="hidden lg:block"><LanguageSwitcher /></div>
          {user && <div className="hidden lg:block"><AccountMenu user={user} /></div>}
          <button
            type="button"
            className="rounded-full border border-white/30 p-2 transition-colors hover:bg-white/10 lg:hidden"
            aria-label={t('search')}
            onClick={() => {
              setOpen(true);
              setFocusSearch(true);
            }}
          >
            <SearchIcon className="h-5 w-5" />
          </button>
          <CartDrawer onOpen={close} />
          {guestAccount && <div className="hidden items-center gap-4 text-sm font-medium lg:flex">{guestAccount}</div>}
          <button type="button" className="rounded-lg border border-white/30 p-2 lg:hidden" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? t('closeMenu') : t('menu')} onClick={() => setOpen((o) => !o)}>
            {open ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <>
          <button type="button" aria-label={t('closeMenu')} onClick={close} className="fixed inset-0 z-0 bg-black/35 lg:hidden" />
          <div id="mobile-menu" className="fixed inset-y-0 right-0 z-20 h-dvh max-h-dvh w-[min(88vw,24rem)] overflow-y-auto border-l border-line bg-white text-sm font-medium text-ink shadow-xl animate-[mobile-menu-slide-in_240ms_ease-out] lg:hidden">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="text-lg font-bold">{t('menuTitle')}</h2>
              <button type="button" aria-label={t('closeMenu')} onClick={close} className="rounded-full p-2 transition-colors hover:bg-surface">
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 px-4 py-4">
              <form role="search" onSubmit={search} className="relative">
                <SearchAutocomplete
                  id="mobile-search"
                  value={q}
                  onValueChange={setQ}
                  placeholder={t('search')}
                  ariaLabel={t('search')}
                  clearLabel={t('clearSearch')}
                  inputClassName="w-full rounded-full border border-line bg-white py-2.5 pl-9 pr-10 text-sm text-ink placeholder:text-neutral-500"
                  iconClassName="left-3 h-4 w-4"
                  inputRef={mobileSearchRef}
                  onSelect={selectSuggestion}
                />
              </form>
              <nav aria-label={t('menuTitle')} className="flex flex-col gap-3">{links}</nav>

              <div className="flex items-center justify-between border-t border-line pt-4">
                <span className="text-sm">{t('language')}</span>
                <LanguageSwitcher variant="light" />
              </div>

              {user ? (
                <section className="border-t border-line pt-4">
                  <div className="flex items-center gap-3 px-2">
                    <UserIcon className="h-5 w-5 shrink-0" />
                    <span className="truncate font-semibold">{user.name}</span>
                  </div>
                  <nav aria-label={t('profile')} className="mt-3 border-t border-line pt-2">
                    {user.role === 'admin' && <Link href="/admin" onClick={close} className={mobileAccountItem}>{t('admin')}</Link>}
                    <Link href="/profile" onClick={close} className={mobileAccountItem}>{t('profile')}</Link>
                    <Link href="/orders" onClick={close} className={mobileAccountItem}>{t('orders')}</Link>
                    <form action={logoutAction} onSubmit={close}>
                      <button type="submit" className={`${mobileAccountItem} w-full text-left text-red-700 hover:bg-red-50 focus-visible:outline-red-700`}>{t('logout')}</button>
                    </form>
                  </nav>
                </section>
              ) : (
                <div className="flex flex-col items-start gap-2 border-t border-line pt-4">
                  <Link href="/login" onClick={close} className={mobileAccountItem}>{t('login')}</Link>
                  <Link href="/register" onClick={close} className={`${mobileAccountItem} border border-line`}>{t('register')}</Link>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </header>
  );
}
