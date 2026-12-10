import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { resetPasswordAction } from '@/actions/auth';
import { ActionForm, Field, FormMessage, SubmitButton } from '@/components/forms';

// The token is in the URL, so make sure it never leaks through the Referer header or search engines.
export const metadata: Metadata = { title: 'Reset password', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const token = typeof sp.token === 'string' && /^[A-Za-z0-9_-]{20,100}$/.test(sp.token) ? sp.token : null;
  const t = await getTranslations('auth');
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-6 text-2xl font-bold">{t('resetTitle')}</h1>
      <div className="card p-5">
        {!token ? (
          <div className="space-y-3"><p role="alert" className="alert alert-error">{t('resetInvalid')}</p><Link href="/forgot-password" className="btn">{t('requestNew')}</Link></div>
        ) : (
          <ActionForm action={resetPasswordAction}>
            <FormMessage />
            <input type="hidden" name="token" value={token} />
            <Field name="password" label={t('newPassword')} type="password" required autoComplete="new-password" maxLength={128} hint={t('passwordHint')} />
            <Field name="confirmPassword" label={t('confirmPassword')} type="password" required autoComplete="new-password" maxLength={128} />
            <SubmitButton className="btn w-full" pendingText={t('saving')}>{t('resetSubmit')}</SubmitButton>
          </ActionForm>
        )}
      </div>
    </div>
  );
}
