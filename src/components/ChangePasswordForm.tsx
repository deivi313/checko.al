'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { changePasswordAction, requestPasswordChangeCodeAction } from '@/actions/profile';
import type { FormState } from '@/lib/form';
import { Field, FormMessage, FormStateProvider, SubmitButton } from '@/components/forms';

export function ChangePasswordForm() {
  const t = useTranslations('profile');
  const ta = useTranslations('auth');
  const [codeState, requestCodeAction, requestingCode] = useActionState(requestPasswordChangeCodeAction, {} as FormState);
  const [changeState, changeAction, changingPassword] = useActionState(changePasswordAction, {} as FormState);

  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-600">{t('passwordVerificationHint')}</p>
      <FormStateProvider state={codeState} pending={requestingCode}>
        <form action={requestCodeAction}>
          <FormMessage successText={t('verificationCodeSent')} />
          <SubmitButton className="btn-outline" pendingText={t('sendingCode')}>{t('sendVerificationCode')}</SubmitButton>
        </form>
      </FormStateProvider>
      <FormStateProvider state={changeState} pending={changingPassword}>
        <form action={changeAction} className="space-y-4">
          <FormMessage successText={t('passwordChanged')} />
          <Field name="code" label={ta('verificationCode')} required inputMode="numeric" autoComplete="off" maxLength={6} />
          <Field name="newPassword" label={t('newPassword')} type="password" required autoComplete="new-password" maxLength={128} hint={t('passwordHint')} />
          <Field name="confirmPassword" label={ta('confirmPassword')} type="password" required autoComplete="new-password" maxLength={128} />
          <SubmitButton pendingText={t('saving')}>{t('changePassword')}</SubmitButton>
        </form>
      </FormStateProvider>
    </div>
  );
}
