import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { routing, type AppLocale } from '@/i18n/routing';
import { idSlug, parseIdSlug } from '@/lib/slug';
import { absoluteUrl, jsonLd, languageAlternates } from '@/lib/seo';
import { getCategory } from '@/lib/services/catalog';
import { ProductListing, type SearchParams } from '@/components/ProductListing';

type Props = { params: Promise<{ locale: string; idSlug: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, idSlug: raw } = await params;
  const parsed = parseIdSlug(raw);
  const category = parsed && hasLocale(routing.locales, locale) ? await getCategory(parsed.id, locale) : null;
  if (!category) return { title: '404', robots: { index: false } };
  const t = await getTranslations({ locale, namespace: 'shop' });
  const paths = Object.fromEntries(routing.locales.map((l) => [l, `/category/${idSlug(category.id, category.slugs[l])}`]));
  const filtered = Object.keys(await searchParams).length > 0;
  return {
    title: category.name,
    description: t('categoryDescription', { name: category.name }),
    alternates: { canonical: absoluteUrl(locale as AppLocale, paths[locale]), languages: languageAlternates(paths) },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { locale, idSlug: raw } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const parsed = parseIdSlug(raw);
  if (!parsed) notFound();
  const category = await getCategory(parsed.id, locale);
  if (!category) notFound();

  // Same id, wrong/old slug (e.g. visitor switched language) -> permanent redirect to the canonical URL.
  const canonical = `/category/${idSlug(category.id, category.slugs[locale])}`;
  if (parsed.slug !== category.slugs[locale]) permanentRedirect(`/${locale}${canonical}`);

  const t = await getTranslations('shop');
  const crumbs = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: t('home'), item: absoluteUrl(locale, '/') },
      { '@type': 'ListItem', position: 2, name: category.name, item: absoluteUrl(locale, canonical) },
    ],
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(crumbs) }} />
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-neutral-600">
        <Link href="/" className="hover:underline">{t('home')}</Link> / <span className="text-black">{category.name}</span>
      </nav>
      <h1 className="mb-6 text-2xl font-bold">{category.name}</h1>
      <ProductListing locale={locale} basePath={canonical} sp={await searchParams} fixedCategoryId={category.id} />
    </div>
  );
}
