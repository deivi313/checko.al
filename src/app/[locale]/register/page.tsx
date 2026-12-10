import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link, redirect } from '@/i18n/navigation';
import { registerAction } from '@/actions/auth';
import { getCurrentUser, safeNext } from '@/lib/auth/dal';
import { ActionForm, Field, FormMessage, SubmitButton } from '@/components/forms';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'auth' });
  return { title: t('registerTitle'), robots: { index: false, follow: true } };
}

export default async function RegisterPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === 'string' ? sp.next : undefined);
  if (await getCurrentUser()) return redirect({ href: next ?? '/', locale });
  const t = await getTranslations('auth');

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-2 text-2xl font-bold">{t('registerTitle')}</h1>
      <p className="mb-6 text-sm text-neutral-600">{t('registerHint')}</p>
      <div className="card p-5">
        <ActionForm action={registerAction}>
          <FormMessage />
          {next && <input type="hidden" name="next" value={next} />}
          <Field name="name" label={t('name')} required autoComplete="name" maxLength={80} />
          <Field name="email" label={t('email')} type="email" required autoComplete="email" inputMode="email" maxLength={255} />
          <Field name="password" label={t('password')} type="password" required autoComplete="new-password" maxLength={128} hint={t('passwordHint')} />
          <SubmitButton className="btn w-full" pendingText={t('creating')}>{t('register')}</SubmitButton>
        </ActionForm>
        <p className="mt-4 text-sm"><Link href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'} className="underline">{t('haveAccount')}</Link></p>
      </div>
    </div>
  );
}
