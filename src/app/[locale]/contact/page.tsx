import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Features } from '@/components/Features';
import { routing, type AppLocale } from '@/i18n/routing';
import { absoluteUrl, languageAlternates } from '@/lib/seo';
import { SITE_NAME } from '@/lib/seo';
import { getBrands } from '@/lib/services/catalog';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'contact' });
  const paths = Object.fromEntries(routing.locales.map((l) => [l, '/contact']));
  return {
    title: t('pageTitle'),
    description: t('pageDescription', { site: SITE_NAME }),
    alternates: {
      canonical: absoluteUrl(locale as AppLocale, '/contact'),
      languages: languageAlternates(paths),
    },
  };
}

export default async function ContactPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const [t, brands] = await Promise.all([getTranslations('contact'), getBrands()]);

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <header className="mb-8 rounded-2xl bg-brand p-6 text-white sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-wider text-accent">{SITE_NAME}</p>
          <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{t('pageTitle')}</h1>
          <p className="mt-3 max-w-2xl text-surface/90">{t('pageIntro')}</p>
        </header>

        <section aria-labelledby="partner-brands" className="card mb-8 p-6 sm:p-8">
          <h2 id="partner-brands" className="text-2xl font-bold text-brand">{t('brandsTitle')}</h2>
          <p className="mt-2 text-sm text-neutral-700">{t('brandsIntro')}</p>
          {brands.length > 0 ? (
            <ul className="mt-5 flex flex-wrap gap-2">
              {brands.map((brand) => (
                <li key={brand.id} className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-brand">
                  {brand.name}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 text-sm text-neutral-600">{t('brandsEmpty')}</p>
          )}
          <div className="mt-8 border-t border-line pt-5">
            <h3 className="text-lg font-bold text-brand">{t('partnerTitle')}</h3>
            <p className="mt-2 text-sm text-neutral-700">{t('partnerText')}</p>
            <a href="#contact" className="btn mt-4">{t('messageUs')}</a>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card p-6 sm:p-8">
            <h2 className="text-xl font-bold text-brand">{t('storyTitle')}</h2>
            <p className="mt-3 leading-relaxed text-neutral-700">{t('storyText', { site: SITE_NAME })}</p>
          </section>

          <section className="card p-6 sm:p-8">
            <h2 className="text-xl font-bold text-brand">{t('locationTitle')}</h2>
            <address className="mt-3 not-italic leading-relaxed text-neutral-700">
              <span className="block font-semibold">{t('locationAddress')}</span>
              <span>{t('locationCity')}</span>
            </address>
            <a
              href="https://www.google.com/maps/search/?api=1&query=Rruga%20Ali%20Demi%2C%20Tirana%2C%20Albania"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block font-semibold text-brand underline underline-offset-2"
            >
              {t('viewMap')}
            </a>
            <div className="mt-6 space-y-3 border-t border-line pt-5 text-sm">
              <p><span className="font-semibold">{t('phoneLabel')}: </span><a href="tel:+355691234567" className="text-brand underline underline-offset-2">{t('phone')}</a></p>
              <p><span className="font-semibold">{t('emailLabel')}: </span><a href="mailto:checko-al@gmail.com" className="text-brand underline underline-offset-2">{t('publicEmail')}</a></p>
            </div>
          </section>
        </div>
      </div>

      <Features />
    </>
  );
}
