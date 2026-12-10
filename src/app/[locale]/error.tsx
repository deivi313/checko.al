'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

// Error boundary for every page below the layout. Never shows stack traces or internal messages to the visitor.
export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('errorPage');
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      <p className="mt-2 text-neutral-600">{t('body')}</p>
      {error.digest && <p className="mt-2 text-xs text-neutral-500">ref: {error.digest}</p>}
      <div className="mt-6 flex justify-center gap-3">
        <button type="button" className="btn" onClick={reset}>{t('retry')}</button>
        <Link href="/" className="btn-outline">{t('home')}</Link>
      </div>
    </div>
  );
}
