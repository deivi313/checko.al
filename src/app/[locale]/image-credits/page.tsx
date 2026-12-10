import { getTranslations } from 'next-intl/server';
import { productImageCredits } from '@/lib/product-image-credits';

export default async function ImageCreditsPage() {
  const t = await getTranslations('imageCredits');

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
      <header className="mb-8">
        <h1 className="text-3xl font-extrabold text-brand">{t('title')}</h1>
        <p className="mt-3 max-w-2xl text-neutral-700">{t('intro')}</p>
      </header>
      <ul className="space-y-4">
        {productImageCredits.map((credit) => (
          <li key={credit.sourceUrl} className="card p-5">
            <h2 className="font-bold text-brand">{credit.productName}</h2>
            <p className="mt-2 text-sm text-neutral-700">
              {t('work')}: <a href={credit.sourceUrl} target="_blank" rel="noreferrer" className="underline">{credit.workTitle}</a>
              {' · '}{t('author')}: {credit.author}
            </p>
            <p className="mt-1 text-sm text-neutral-700">
              {t('license')}: <a href={credit.licenseUrl} target="_blank" rel="noreferrer" className="underline">{credit.license}</a>
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
