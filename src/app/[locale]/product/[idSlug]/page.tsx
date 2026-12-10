import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { routing, type AppLocale } from '@/i18n/routing';
import { CURRENCY, amountToDecimal, formatMoney } from '@/lib/format';
import { idSlug, parseIdSlug } from '@/lib/slug';
import { absoluteUrl, jsonLd, languageAlternates, truncate } from '@/lib/seo';
import { getProduct, listProducts } from '@/lib/services/catalog';
import { AddToCartButton } from '@/components/AddToCartButton';
import { ProductCard } from '@/components/ProductCard';
import { ProductImage } from '@/components/ProductImage';

type Props = { params: Promise<{ locale: string; idSlug: string }> };

// The product ID in the URL never changes between languages; only the (translated) slug after it does.
const pathsFor = (p: { id: number; slugs: Record<AppLocale, string> }) =>
  Object.fromEntries(routing.locales.map((l) => [l, `/product/${idSlug(p.id, p.slugs[l])}`])) as Record<AppLocale, string>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, idSlug: raw } = await params;
  const parsed = parseIdSlug(raw);
  if (!parsed || !hasLocale(routing.locales, locale)) return { title: '404', robots: { index: false } };
  const product = await getProduct(parsed.id, locale);
  if (!product) return { title: '404', robots: { index: false } };

  const t = await getTranslations({ locale, namespace: 'meta' });
  const paths = pathsFor(product);
  // Unique title and description per product AND per language.
  const title = `${product.title} – ${product.brandName}`;
  const description = product.info
    ? truncate(`${product.title}. ${product.info}`)
    : t('productDescription', { title: product.title, brand: product.brandName, category: product.categoryName });
  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(locale, paths[locale]), languages: languageAlternates(paths) },
    openGraph: {
      type: 'website', title, description, url: absoluteUrl(locale, paths[locale]), locale,
      images: product.imageUrl ? [{ url: product.imageUrl, alt: product.title }] : undefined,
    },
    twitter: { card: product.imageUrl ? 'summary_large_image' : 'summary', title, description, images: product.imageUrl ? [product.imageUrl] : undefined },
  };
}

export default async function ProductPage({ params }: Props) {
  const { locale, idSlug: raw } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const parsed = parseIdSlug(raw);
  if (!parsed) notFound();
  const product = await getProduct(parsed.id, locale);
  if (!product) notFound();

  const paths = pathsFor(product);
  if (parsed.slug !== product.slug) permanentRedirect(`/${locale}${paths[locale]}`);

  const t = await getTranslations('product');
  const ts = await getTranslations('shop');
  const url = absoluteUrl(locale, paths[locale]);
  const related = (await listProducts({ locale, categoryId: product.categoryId, pageSize: 5, withTotal: false })).items.filter((p) => p.id !== product.id).slice(0, 4);

  // Schema.org structured data (rich results). Price comes from MySQL, in decimal form.
  const schemaProduct = {
    '@context': 'https://schema.org', '@type': 'Product',
    name: product.title, description: product.info || undefined, sku: String(product.id), productID: String(product.id),
    image: product.imageUrl ? [product.imageUrl] : undefined,
    brand: { '@type': 'Brand', name: product.brandName }, category: product.categoryName, url,
    offers: {
      '@type': 'Offer', url, priceCurrency: CURRENCY, price: amountToDecimal(product.priceCents),
      availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  };
  const crumbs = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: ts('home'), item: absoluteUrl(locale, '/') },
      { '@type': 'ListItem', position: 2, name: product.categoryName, item: absoluteUrl(locale, `/category/${idSlug(product.categoryId, product.categorySlug)}`) },
      { '@type': 'ListItem', position: 3, name: product.title, item: url },
    ],
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schemaProduct) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(crumbs) }} />
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-neutral-600">
        <Link href="/" className="hover:underline">{ts('home')}</Link> /{' '}
        <Link href={`/category/${idSlug(product.categoryId, product.categorySlug)}`} className="hover:underline">{product.categoryName}</Link> /{' '}
        <span className="text-black">{product.title}</span>
      </nav>

      <div className="grid gap-8 md:grid-cols-2">
        <div className="card overflow-hidden"><ProductImage src={product.imageUrl} alt={product.title} size={800} sizes="(max-width: 767px) calc(100vw - 2rem), (max-width: 1248px) calc((100vw - 4rem) / 2), 34rem" priority className="cursor-pointer" /></div>
        <div className="space-y-4">
          <p className="text-sm text-neutral-600">{product.brandName}</p>
          <h1 className="text-2xl font-bold sm:text-3xl">{product.title}</h1>
          {product.weeklyDeal && <span className="badge">{t('weeklyDeal')}</span>}
          <p className="text-3xl font-semibold">{formatMoney(product.priceCents, locale)}</p>
          <p className="text-sm font-medium" aria-live="polite">
            {product.stock <= 0 ? t('outOfStock') : product.stock <= 5 ? t('lowStock', { count: product.stock }) : t('inStock')}
          </p>
          <AddToCartButton productId={product.id} title={product.title} stock={product.stock} />
          {product.info && (
            <div className="border-t border-black pt-4">
              <h2 className="mb-2 font-semibold">{t('details')}</h2>
              <p className="whitespace-pre-line text-neutral-800">{product.info}</p>
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-14" aria-labelledby="rel">
          <h2 id="rel" className="mb-4 text-xl font-bold">{t('related')}</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{related.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
    </div>
  );
}
