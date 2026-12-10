import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

export default async function NotFound() {
  const t = await getTranslations('notFound');
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-7xl font-black tracking-tight">404</p>
      <h1 className="mt-4 text-2xl font-bold">{t('title')}</h1>
      <p className="mt-2 text-neutral-600">{t('body')}</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/" className="btn">{t('home')}</Link>
        <Link href="/products" className="btn-outline">{t('shop')}</Link>
      </div>
    </div>
  );
}
