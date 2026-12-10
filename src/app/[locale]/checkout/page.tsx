import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getCurrentUser } from '@/lib/auth/dal';
import { getDefaultAddress } from '@/lib/services/orders';
import { CheckoutForm } from '@/components/CheckoutForm';
import { ChevronLeftIcon } from '@/components/icons';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'checkout' });
  return { title: t('title'), robots: { index: false, follow: false } };
}

export default async function CheckoutPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [user, sp] = await Promise.all([getCurrentUser(), searchParams]);
  const t = await getTranslations('checkout');
  if (!user && sp.guest !== '1') {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <Link href="/products" aria-label={t('backToProducts')} title={t('backToProducts')} className="btn-outline h-10 w-10 rounded-full p-0">
            <ChevronLeftIcon className="h-5 w-5" />
          </Link>
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        <section className="card space-y-4 p-6">
          <h2 className="text-lg font-semibold">{t('chooseCheckout')}</h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/login?next=%2Fcheckout" className="btn">{t('loginOrRegister')}</Link>
            <Link href="/checkout?guest=1" className="btn-outline">{t('continueAsGuest')}</Link>
          </div>
        </section>
      </div>
    );
  }
  const saved = user ? await getDefaultAddress(user.id) : null;
  const defaults = {
    fullName: saved?.fullName ?? user?.name ?? '',
    phone: saved?.phone ?? '',
    address: saved?.address ?? '',
    city: saved?.city ?? '',
    email: user?.email ?? '',
  };
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href="/products" aria-label={t('backToProducts')} title={t('backToProducts')} className="btn-outline h-10 w-10 rounded-full p-0">
          <ChevronLeftIcon className="h-5 w-5" />
        </Link>
        <h1 className="text-2xl font-bold">{t('title')}</h1>
      </div>
      <CheckoutForm defaults={defaults} isRegistered={Boolean(user)} />
    </div>
  );
}
