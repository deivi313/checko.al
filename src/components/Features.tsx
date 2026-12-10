import { getTranslations } from 'next-intl/server';
import { BanknoteIcon, ShieldCheckIcon, TruckIcon } from './icons';

/** "What we offer": three short value points with icons. Edit texts in messages/*.json (home.offer1Title ...). */
export async function Features() {
  const t = await getTranslations('home');
  const items = [
    { Icon: TruckIcon, title: t('offer1Title'), text: t('offer1Text') },
    { Icon: BanknoteIcon, title: t('offer2Title'), text: t('offer2Text') },
    { Icon: ShieldCheckIcon, title: t('offer3Title'), text: t('offer3Text') },
  ];
  return (
    <section aria-labelledby="offer" className="bg-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <h2 id="offer" className="mb-8 text-center text-2xl font-extrabold text-brand sm:text-3xl">{t('offerTitle')}</h2>
        <ul className="grid gap-6 sm:grid-cols-3">
          {items.map(({ Icon, title, text }) => (
            <li key={title} className="rounded-2xl bg-surface p-6 text-center">
              <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-ink"><Icon className="h-7 w-7" /></span>
              <h3 className="text-lg font-bold text-brand">{title}</h3>
              <p className="mt-2 text-sm text-neutral-700">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
