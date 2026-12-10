import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { updateProfileAction } from '@/actions/profile';
import { requireUser } from '@/lib/auth/dal';
import { getDefaultAddress } from '@/lib/services/orders';
import { ActionForm, Field, FormMessage, SubmitButton } from '@/components/forms';
import { ChangePasswordForm } from '@/components/ChangePasswordForm';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'profile' });
  return { title: t('title'), robots: { index: false, follow: false } };
}

export default async function ProfilePage() {
  const user = await requireUser('/profile');
  const t = await getTranslations('profile');
  const a = await getDefaultAddress(user.id);

  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 py-8">
      <h1 className="text-2xl font-bold">{t('title')}</h1>

      <section className="card p-5">
        <h2 className="mb-1 text-lg font-semibold">{t('details')}</h2>
        <p className="mb-4 text-sm text-neutral-600">{t('detailsHint')}</p>
        <ActionForm action={updateProfileAction}>
          <FormMessage successText={t('saved')} />
          <div>
            <p className="label">{t('email')}</p>
            <p className="border border-neutral-300 bg-neutral-100 px-3 py-2 text-sm">{user.email}</p>
          </div>
          <Field name="name" label={t('name')} defaultValue={user.name} required autoComplete="name" maxLength={80} />
          <Field name="fullName" label={t('fullName')} defaultValue={a?.fullName ?? user.name} required autoComplete="name" maxLength={120} />
          <Field name="phone" label={t('phone')} type="tel" inputMode="tel" defaultValue={a?.phone ?? ''} required autoComplete="tel" maxLength={20} />
          <Field name="address" label={t('address')} defaultValue={a?.address ?? ''} required autoComplete="street-address" maxLength={255} />
          <Field name="city" label={t('city')} defaultValue={a?.city ?? ''} required autoComplete="address-level2" maxLength={100} />
          <SubmitButton pendingText={t('saving')}>{t('save')}</SubmitButton>
        </ActionForm>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-lg font-semibold">{t('password')}</h2>
        <ChangePasswordForm />
      </section>
    </div>
  );
}
