import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ArrowRightIcon } from './icons';

/** Decorative placeholder illustration: swap for a photo/banner whenever you like. */
function HeroArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 300" aria-hidden="true" className={className}>
      <circle cx="180" cy="160" r="140" fill="#EAF4FB" opacity=".08" />
      <circle cx="180" cy="160" r="96" fill="#EAF4FB" opacity=".08" />
      <g transform="translate(60 40)">
        <rect x="22" y="0" width="24" height="46" rx="6" fill="#EAF4FB" />
        <rect x="8" y="40" width="52" height="190" rx="18" fill="#FF6B5A" />
        <rect x="16" y="110" width="36" height="70" rx="6" fill="#0A2F46" opacity=".85" />
      </g>
      <g transform="translate(150 140)">
        <rect x="0" y="0" width="76" height="130" rx="14" fill="#EAF4FB" />
        <rect x="0" y="42" width="76" height="46" fill="#0B4A6F" opacity=".25" />
        <ellipse cx="38" cy="5" rx="30" ry="6" fill="#BCD6E8" />
      </g>
      <g transform="translate(250 78)">
        <rect x="18" y="0" width="22" height="26" rx="5" fill="#FF6B5A" />
        <rect x="0" y="22" width="58" height="170" rx="22" fill="#BCD6E8" />
        <rect x="0" y="80" width="58" height="50" fill="#0B4A6F" opacity=".35" />
      </g>
      <circle cx="118" cy="38" r="6" fill="#EAF4FB" opacity=".5" />
      <circle cx="300" cy="52" r="4" fill="#EAF4FB" opacity=".5" />
      <circle cx="40" cy="120" r="4" fill="#FF6B5A" opacity=".8" />
      <rect x="24" y="270" width="312" height="8" rx="4" fill="#EAF4FB" opacity=".18" />
    </svg>
  );
}

export async function Hero() {
  const t = await getTranslations('home');
  return (
    <section className="relative overflow-hidden bg-brand text-white">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
        <div>
          <p className="mb-4 inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-surface">{t('heroKicker')}</p>
          <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">{t('heroTitle')}</h1>
          <p className="mt-4 max-w-lg text-lg text-surface/90">{t('heroText')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {/* The hero sends visitors to the products page */}
            <Link href="/products" className="inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3 text-base font-bold text-ink shadow-lg transition-colors hover:bg-accent-dark">
              {t('shopNow')} <ArrowRightIcon className="h-5 w-5" />
            </Link>
            <Link href="/products#weekly-deals" className="inline-flex items-center rounded-full bg-white px-7 py-3 text-base font-semibold text-brand transition-colors hover:bg-surface">{t('seeDeals')}</Link>
          </div>
        </div>
        <Link href="/products" tabIndex={-1} aria-hidden="true" className="mx-auto block w-full max-w-sm lg:max-w-md">
          <HeroArt className="h-auto w-full" />
        </Link>
      </div>
    </section>
  );
}
