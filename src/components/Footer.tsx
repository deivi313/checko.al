import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SITE_NAME } from '@/lib/seo';
import { ContactForm } from './ContactForm';
import { ArrowRightIcon } from './icons';
import { InstallPrompt } from './InstallPrompt';
import { Logo } from './Logo';
import { SupportContactDialog } from './SupportContactDialog';

export async function Footer() {
  const [t, n, c, r, s] = await Promise.all([
    getTranslations('footer'),
    getTranslations('nav'),
    getTranslations('contact'),
    getTranslations('reviews'),
    getTranslations('support'),
  ]);
  return (
    <footer className="mt-16 bg-brand text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-2 lg:grid-cols-[1.1fr_0.7fr_1.4fr]">
        <div className="space-y-4">
          <Logo />
          <p className="max-w-xs text-sm text-surface/80">{t('tagline')}</p>
          <InstallPrompt />
          <section className="max-w-xs border-t border-white/15 pt-4" aria-labelledby="footer-reviews">
            <h2 id="footer-reviews" className="text-sm font-bold uppercase tracking-wider text-accent">{r('title')}</h2>
            <p className="mt-1 text-sm text-surface/80">{r('optional')}</p>
            <Link href="/reviews#page-top" scroll className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
              {r('leave')} <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </section>
        </div>

        <nav aria-label={t('links')}>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-accent">{t('links')}</h2>
          <ul className="space-y-2 text-sm">
            <li><Link href="/products" className="hover:text-accent">{n('shop')}</Link></li>
            <li><Link href="/products#weekly-deals" className="hover:text-accent">{n('deals')}</Link></li>
            <li><Link href="/reviews#page-top" scroll className="hover:text-accent">{n('reviews')}</Link></li>
            <li><Link href="/profile" className="hover:text-accent">{n('profile')}</Link></li>
            <li><Link href="/orders" className="hover:text-accent">{n('orders')}</Link></li>
          </ul>
          <div className="mt-7 border-t border-white/15 pt-5">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-accent">{s('title')}</h2>
            <ul className="space-y-2 text-sm">
              <li><Link href="/faq" className="hover:text-accent">{s('faqLink')}</Link></li>
              <li><SupportContactDialog /></li>
              <li><Link href="/privacy-policy" className="hover:text-accent">{s('privacyLink')}</Link></li>
              <li><Link href="/terms-and-conditions" className="hover:text-accent">{s('termsLink')}</Link></li>
            </ul>
          </div>
        </nav>

        <div id="contact" className="relative scroll-mt-24 md:col-span-2 lg:col-span-1">
          <h2 className="text-sm font-bold uppercase tracking-wider text-accent">{c('title')}</h2>
          <p className="mb-4 mt-1 text-sm text-surface/80">{c('intro')}</p>
          <ContactForm />
          <Link href="/contact" className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
            {c('pageLink')} <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </div>
      <p className="border-t border-white/15 px-4 py-4 text-center text-xs text-surface/70">© {new Date().getFullYear()} {SITE_NAME}. {t('rights')}</p>
    </footer>
  );
}
