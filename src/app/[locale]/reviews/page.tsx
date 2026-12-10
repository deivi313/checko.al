import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { routing, type AppLocale } from '@/i18n/routing';
import { submitReviewAction } from '@/actions/reviews';
import { getCurrentUser } from '@/lib/auth/dal';
import { getModels } from '@/lib/db/models';
import { formatDate } from '@/lib/format';
import { absoluteUrl, languageAlternates } from '@/lib/seo';
import { getPublicReviews } from '@/lib/services/catalog';
import { ActionForm, Field, FormMessage, SelectField, SubmitButton } from '@/components/forms';
import { Stars } from '@/components/Stars';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'reviews' });
  return {
    title: t('title'), description: t('metaDescription'),
    alternates: { canonical: absoluteUrl(locale as AppLocale, '/reviews'), languages: languageAlternates(Object.fromEntries(routing.locales.map((l) => [l, '/reviews']))) },
  };
}

export default async function ReviewsPage() {
  const t = await getTranslations('reviews');
  const locale = await getLocale();
  const user = await getCurrentUser();
  const [data, own] = await Promise.all([
    getPublicReviews(30),
    user ? getModels().Review.findOne({ where: { userId: user.id } }) : Promise.resolve(null),
  ]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      {data.count > 0 && (
        <p className="mt-2 flex items-center gap-2"><Stars rating={data.average} size="text-xl" /> <span className="text-sm">{data.average.toFixed(1)} · {t('count', { count: data.count })}</span></p>
      )}

      <section className="card mt-6 p-5" aria-labelledby="leave">
        <h2 id="leave" className="mb-1 text-lg font-semibold">{own ? t('editYours') : t('leave')}</h2>
        <p className="mb-4 text-sm text-neutral-600">{t('optional')}</p>
        {user ? (
          <ActionForm action={submitReviewAction}>
            <FormMessage successText={t('thanks')} />
            <SelectField name="rating" label={t('rating')} required defaultValue={own ? String(own.get('rating')) : '5'}
              options={[5, 4, 3, 2, 1].map((n) => ({ value: n, label: `${'★'.repeat(n)}${'☆'.repeat(5 - n)}  (${n})` }))} />
            <Field name="comment" label={t('comment')} rows={4} maxLength={1000} defaultValue={own ? String(own.get('comment')) : ''} />
            <SubmitButton pendingText={t('sending')}>{t('submit')}</SubmitButton>
          </ActionForm>
        ) : (
          <p className="text-sm"><Link href="/login?next=/reviews" className="underline">{t('loginToReview')}</Link></p>
        )}
      </section>

      <ul className="mt-8 space-y-3">
        {data.items.length === 0 && <li className="text-neutral-600">{t('none')}</li>}
        {data.items.map((r) => (
          <li key={r.id} className="card p-4">
            <div className="flex items-center justify-between gap-2"><Stars rating={r.rating} /><span className="text-xs text-neutral-600">{formatDate(r.createdAt, locale, false)}</span></div>
            {r.comment && <p className="mt-2 whitespace-pre-line text-sm">{r.comment}</p>}
            <p className="mt-2 text-xs font-medium text-neutral-600">{r.author}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
