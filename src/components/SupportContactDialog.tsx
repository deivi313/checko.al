'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CloseIcon, InstagramIcon, MailIcon, MapPinIcon, WhatsAppIcon } from './icons';

const channels = [
  { key: 'whatsapp', icon: WhatsAppIcon, value: '+355 00 000 000' },
  { key: 'email', icon: MailIcon, value: 'support@example.com' },
  { key: 'instagram', icon: InstagramIcon, value: '@checko.al' },
  { key: 'location', icon: MapPinIcon, value: 'Tirana, Albania' },
] as const;

export function SupportContactDialog() {
  const t = useTranslations('support');
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [isOpen]);

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)} className="text-left hover:text-accent">
        {t('contactUs')}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="support-contact-title"
        onClose={() => setIsOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
        className="hidden fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-4 backdrop:bg-[#000000]/70 open:grid open:place-items-center"
      >
        <section className="mx-auto my-auto w-full max-w-md rounded-2xl border border-line bg-white p-5 text-ink shadow-xl sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold uppercase tracking-wider text-accent">{t('title')}</p>
              <h2 id="support-contact-title" className="mt-1 text-2xl font-extrabold text-brand">{t('contactUs')}</h2>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label={t('close')}
              className="rounded-lg p-2 text-brand hover:bg-surface"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
          <p className="mt-2 text-sm text-neutral-700">{t('contactPlaceholder')}</p>
          <ul className="mt-5 space-y-3">
            {channels.map(({ key, icon: Icon, value }) => (
              <li key={key} className="flex items-center gap-3 rounded-xl border border-line bg-surface/60 p-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-brand">{t(`channels.${key}`)}</span>
                  <span className="block break-words text-sm text-neutral-700">{value}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </dialog>
    </>
  );
}
