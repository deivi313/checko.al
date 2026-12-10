import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ForgotPasswordForm } from '@/components/ForgotPasswordForm';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'auth' });
  return { title: t('forgotTitle'), robots: { index: false, follow: false } };
}

export default async function ForgotPasswordPage() {
  const t = await getTranslations('auth');
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-2 text-2xl font-bold">{t('forgotTitle')}</h1>
      <p className="mb-6 text-sm text-neutral-600">{t('forgotHint')}</p>
      <div className="card p-5">
        <ForgotPasswordForm />
        <p className="mt-4 text-sm"><Link href="/login" className="underline">{t('backToLogin')}</Link></p>
      </div>
    </div>
  );
}
