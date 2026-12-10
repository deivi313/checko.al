import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['en', 'sq', 'it'],
  defaultLocale: 'sq',
  localePrefix: 'always', // every URL is /en/..., /sq/..., /it/...
  alternateLinks: false, // hreflang is emitted per page through generateMetadata
});

export type AppLocale = (typeof routing.locales)[number];
export const LOCALE_OPTIONS: Record<AppLocale, { label: string; flag: string }> = {
  en: { label: 'EN', flag: '🇬🇧' },
  sq: { label: 'AL', flag: '🇦🇱' },
  it: { label: 'IT', flag: '🇮🇹' },
};
