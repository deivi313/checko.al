import { routing, type AppLocale } from '@/i18n/routing';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || 'checko.al';

export const absoluteUrl = (locale: AppLocale, path = '') => `${SITE_URL}/${locale}${path === '/' ? '' : path}`;

/** hreflang map. `paths` is the path for each locale (they differ when slugs are translated). */
export function languageAlternates(paths: Partial<Record<AppLocale, string>>) {
  const languages: Record<string, string> = {};
  for (const l of routing.locales) if (paths[l] !== undefined) languages[l] = absoluteUrl(l, paths[l]);
  languages['x-default'] = languages[routing.defaultLocale] ?? Object.values(languages)[0];
  return languages;
}

export function truncate(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}

/** Safe JSON-LD serialisation (prevents </script> breakouts). */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');
