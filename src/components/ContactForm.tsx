'use client';

import { useTranslations } from 'next-intl';
import { sendContactAction } from '@/actions/contact';
import { ActionForm, Field, FormMessage, SubmitButton } from './forms';

export function ContactForm() {
  const t = useTranslations('contact');
  return (
    <ActionForm action={sendContactAction} className="space-y-3">
      <FormMessage successText={t('sent')} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field name="name" label={t('name')} required autoComplete="name" maxLength={80} />
        <Field name="email" label={t('email')} type="email" required autoComplete="email" inputMode="email" maxLength={255} />
      </div>
      <Field name="message" label={t('message')} rows={4} required maxLength={1500} />
      {/* Honeypot: invisible to people, bots fill it in and are silently ignored by the server. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Company<input name="company" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <SubmitButton pendingText={t('sending')}>{t('send')}</SubmitButton>
    </ActionForm>
  );
}
