import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link, redirect } from '@/i18n/navigation';
import { loginAction } from '@/actions/auth';
import { getCurrentUser, safeNext } from '@/lib/auth/dal';
import { ActionForm, Field, FormMessage, SubmitButton } from '@/components/forms';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'auth' });
  return { title: t('loginTitle'), robots: { index: false, follow: true } };
}

export default async function LoginPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === 'string' ? sp.next : undefined);
  if (await getCurrentUser()) return redirect({ href: next ?? '/', locale });
  const t = await getTranslations('auth');

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-6 text-2xl font-bold">{t('loginTitle')}</h1>
      {sp.reset === '1' && <p role="status" className="alert mb-4">{t('resetDone')}</p>}
      <div className="card p-5">
        <ActionForm action={loginAction}>
          <FormMessage />
          {next && <input type="hidden" name="next" value={next} />}
          <Field name="email" label={t('email')} type="email" required autoComplete="email" inputMode="email" maxLength={255} />
          <Field name="password" label={t('password')} type="password" required autoComplete="current-password" maxLength={128} />
          <SubmitButton className="btn w-full" pendingText={t('signingIn')}>{t('login')}</SubmitButton>
        </ActionForm>
        <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm">
          <Link href="/forgot-password" className="underline">{t('forgot')}</Link>
          <Link href={next ? `/register?next=${encodeURIComponent(next)}` : '/register'} className="underline">{t('noAccount')}</Link>
        </div>
      </div>
    </div>
  );
}
