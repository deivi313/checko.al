import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SupportDocument } from '@/components/SupportDocument';
import { routing, type AppLocale } from '@/i18n/routing';
import { absoluteUrl, languageAlternates } from '@/lib/seo';

type Props = { params: Promise<{ locale: string }> };
type SectionId = `s${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;
type HighlightId = `h${1 | 2 | 3}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'support.terms' });
  const paths = Object.fromEntries(routing.locales.map((l) => [l, '/terms-and-conditions']));
  return {
    title: t('title'),
    description: t('intro'),
    alternates: {
      canonical: absoluteUrl(locale as AppLocale, '/terms-and-conditions'),
      languages: languageAlternates(paths),
    },
  };
}

export default async function TermsPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [t, support] = await Promise.all([getTranslations('support.terms'), getTranslations('support')]);
  const sectionIds: SectionId[] = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'];
  const highlightIds: HighlightId[] = ['h1', 'h2', 'h3'];

  return (
    <SupportDocument
      title={t('title')}
      intro={t('intro')}
      updated={t('updated')}
      supportLabel={support('title')}
      summaryEyebrow={t('summaryEyebrow')}
      summaryTitle={t('summaryTitle')}
      summaryBody={t('summaryBody')}
      facts={[1, 2, 3].map((n) => ({ label: t(`fact${n}Label`), value: t(`fact${n}Value`) }))}
      highlights={highlightIds.map((id) => ({ title: t(`${id}.title`), body: t(`${id}.body`) }))}
      sections={sectionIds.map((id) => ({ title: t(`${id}.title`), body: t(`${id}.body`) }))}
    />
  );
}
