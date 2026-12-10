import type { MetadataRoute } from 'next';
import { routing, type AppLocale } from '@/i18n/routing';
import { idSlug } from '@/lib/slug';
import { absoluteUrl } from '@/lib/seo';
import { getSitemapData } from '@/lib/services/catalog';

export const dynamic = 'force-dynamic'; // built from MySQL on request, never at build time

type Entry = MetadataRoute.Sitemap[number];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

function localizedEntries(paths: Record<AppLocale, string>, extra: Partial<Entry> = {}): Entry[] {
  const languages = Object.fromEntries(routing.locales.map((l) => [l, absoluteUrl(l, paths[l])]));
  languages['x-default'] = languages[routing.defaultLocale];
  return routing.locales.map((l) => ({ url: absoluteUrl(l, paths[l]), alternates: { languages }, ...extra }));
}

function groupById(rows: Row[]) {
  const map = new Map<number, Partial<Record<AppLocale, { slug: string; updatedAt: Date }>>>();
  for (const r of rows) {
    const entry = map.get(Number(r.id)) ?? {};
    entry[r.locale as AppLocale] = { slug: String(r.slug), updatedAt: new Date(r.updatedAt) };
    map.set(Number(r.id), entry);
  }
  return map;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: Entry[] = [];
  for (const path of ['/', '/products', '/contact', '/reviews', '/faq', '/privacy-policy', '/terms-and-conditions']) {
    const paths = Object.fromEntries(routing.locales.map((l) => [l, path])) as Record<AppLocale, string>;
    entries.push(...localizedEntries(paths, { lastModified: now, changeFrequency: 'daily', priority: path === '/' ? 1 : 0.7 }));
  }
  try {
    const { products, categories } = await getSitemapData();
    for (const [id, tr] of groupById(categories)) {
      const en = tr.en?.slug ?? '';
      const paths = Object.fromEntries(routing.locales.map((l) => [l, `/category/${idSlug(id, tr[l]?.slug ?? en)}`])) as Record<AppLocale, string>;
      entries.push(...localizedEntries(paths, { lastModified: tr.en?.updatedAt, changeFrequency: 'weekly', priority: 0.8 }));
    }
    for (const [id, tr] of groupById(products)) {
      const en = tr.en?.slug ?? '';
      const paths = Object.fromEntries(routing.locales.map((l) => [l, `/product/${idSlug(id, tr[l]?.slug ?? en)}`])) as Record<AppLocale, string>;
      entries.push(...localizedEntries(paths, { lastModified: tr.en?.updatedAt, changeFrequency: 'weekly', priority: 0.9 }));
    }
  } catch (e) {
    console.error('[sitemap] database unavailable, serving static pages only', e);
  }
  return entries;
}
