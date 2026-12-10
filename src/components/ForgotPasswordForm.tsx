'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { forgotPasswordAction, resetPasswordAction } from '@/actions/auth';
import type { FormState } from '@/lib/form';
import { Field, FormMessage, FormStateProvider, SubmitButton } from '@/components/forms';

export function ForgotPasswordForm() {
  const t = useTranslations('auth');
  const [requestState, requestAction, requestPending] = useActionState(forgotPasswordAction, {} as FormState);
  const [resetState, resetAction, resetPending] = useActionState(resetPasswordAction, {} as FormState);
  const email = requestState.values?.email ?? '';

  if (requestState.data?.step === 'verify') {
    return (
      <div className="space-y-4">
        <p role="status" className="alert">{t('forgotSent')}</p>
        <FormStateProvider state={resetState} pending={resetPending}>
          <form action={resetAction} className="space-y-4">
            <FormMessage />
            <input type="hidden" name="email" value={email} />
            <Field name="code" label={t('verificationCode')} required inputMode="numeric" autoComplete="off" maxLength={6} />
            <Field name="password" label={t('newPassword')} type="password" required autoComplete="new-password" maxLength={128} hint={t('passwordHint')} />
            <Field name="confirmPassword" label={t('confirmPassword')} type="password" required autoComplete="new-password" maxLength={128} />
            <SubmitButton className="btn w-full" pendingText={t('saving')}>{t('resetSubmit')}</SubmitButton>
          </form>
        </FormStateProvider>
        <FormStateProvider state={requestState} pending={requestPending}>
          <form action={requestAction}>
            <input type="hidden" name="email" value={email} />
            <SubmitButton className="text-sm underline" pendingText={t('sending')}>{t('resendCode')}</SubmitButton>
          </form>
        </FormStateProvider>
      </div>
    );
  }

  return (
    <FormStateProvider state={requestState} pending={requestPending}>
      <form action={requestAction} className="space-y-4">
        <FormMessage />
        <Field name="email" label={t('email')} type="email" required autoComplete="email" inputMode="email" maxLength={255} />
        <SubmitButton className="btn w-full" pendingText={t('sending')}>{t('sendLink')}</SubmitButton>
      </form>
    </FormStateProvider>
  );
}
