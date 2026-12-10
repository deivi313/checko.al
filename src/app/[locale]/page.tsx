import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { routing, type AppLocale } from '@/i18n/routing';
import { SITE_NAME, SITE_URL, absoluteUrl, jsonLd, languageAlternates } from '@/lib/seo';
import { getBrandsWithCounts, listProducts } from '@/lib/services/catalog';
import { BrandsCarousel } from '@/components/BrandsCarousel';
import { Features } from '@/components/Features';
import { Hero } from '@/components/Hero';
import { ArrowRightIcon } from '@/components/icons';
import { ProductCard } from '@/components/ProductCard';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  const alternates = languageAlternates(Object.fromEntries(routing.locales.map((l) => [l, '/'])));
  return {
    title: { absolute: t('title', { site: SITE_NAME }) },
    description: t('description'),
    alternates: { canonical: absoluteUrl(locale as AppLocale), languages: alternates },
  };
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('home');

  // Weekly deals = products where the admin ticked "Weekly deal" in the product form.
  const [deals, brands] = await Promise.all([
    listProducts({ locale, weeklyDeal: true, pageSize: 8, sort: 'newest', withTotal: false }),
    getBrandsWithCounts(),
  ]);

  const structured = [
    {
      '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: absoluteUrl(locale), inLanguage: locale,
      potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/${locale}/products?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
    },
    { '@context': 'https://schema.org', '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <Hero />

      <BrandsCarousel
        title={t('brandsTitle')} subtitle={t('brandsSub')} prevLabel={t('brandsPrev')} nextLabel={t('brandsNext')}
        brands={brands.map((b) => ({ id: b.id, name: b.name, logoUrl: b.logoUrl, meta: t('brandProducts', { count: b.productCount }) }))}
      />

      {deals.items.length > 0 && (
        <section aria-labelledby="deals" className="mx-auto max-w-6xl px-4 pb-12 sm:pb-16">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h2 id="deals" className="text-2xl font-extrabold text-brand sm:text-3xl">{t('weeklyDeals')}</h2>
              <p className="mt-1 text-sm text-neutral-700">{t('weeklyDealsSub')}</p>
            </div>
            <Link href="/products#weekly-deals" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:underline">{t('viewAll')} <ArrowRightIcon className="h-4 w-4" /></Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {deals.items.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      <Features />
    </>
  );
}
