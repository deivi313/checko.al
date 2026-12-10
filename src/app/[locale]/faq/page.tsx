import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { routing, type AppLocale } from '@/i18n/routing';
import { absoluteUrl, languageAlternates } from '@/lib/seo';

type Props = { params: Promise<{ locale: string }> };
type QuestionId = `q${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'support.faq' });
  const paths = Object.fromEntries(routing.locales.map((l) => [l, '/faq']));
  return {
    title: t('title'),
    description: t('description'),
    alternates: {
      canonical: absoluteUrl(locale as AppLocale, '/faq'),
      languages: languageAlternates(paths),
    },
  };
}

export default async function FaqPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('support.faq');
  const questions: QuestionId[] = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
      <header className="mb-8 rounded-2xl bg-brand p-6 text-white sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-wider text-accent">checko.al</p>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{t('title')}</h1>
        <p className="mt-3 max-w-2xl text-surface/90">{t('intro')}</p>
      </header>
      <div className="space-y-3">
        {questions.map((id) => (
          <details key={id} className="card group p-5 sm:p-6">
            <summary className="cursor-pointer list-none pr-8 text-base font-bold text-brand marker:hidden">
              <span className="flex items-center justify-between gap-4">
                {t(`${id}.question`)}
                <span aria-hidden="true" className="text-xl text-accent transition-transform group-open:rotate-45">+</span>
              </span>
            </summary>
            <p className="mt-4 border-t border-line pt-4 text-sm leading-7 text-neutral-700">{t(`${id}.answer`)}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
