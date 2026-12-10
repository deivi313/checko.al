'use client';

import { createContext, useActionState, useContext, useId, useState, type FormEvent, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { useTranslations } from 'next-intl';
import type { FormState } from '@/lib/form';
import { EyeIcon, EyeOffIcon } from '@/components/icons';

const FormCtx = createContext<{ state: FormState; pending: boolean }>({ state: {}, pending: false });

export function FormStateProvider({ state, pending, children }: { state: FormState; pending: boolean; children: ReactNode }) {
  return <FormCtx.Provider value={{ state, pending }}>{children}</FormCtx.Provider>;
}

/** <form> wired to a Server Action with field errors, pending state and echoed values (never passwords). */
export function ActionForm({ action, children, className }: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  return (
    <FormStateProvider state={state} pending={pending}>
      <form action={formAction} className={className ?? 'space-y-4'}>{children}</form>
    </FormStateProvider>
  );
}

export function FormMessage({ successText }: { successText?: string }) {
  const { state } = useContext(FormCtx);
  const t = useTranslations('errors');
  if (state.error) {
    const text = t.has(state.error) ? t(state.error, { items: String(state.data?.items ?? '') }) : t('unexpected');
    return <p role="alert" className="alert alert-error">{text}</p>;
  }
  if (state.ok && successText) return <p role="status" className="alert">{successText}</p>;
  return null;
}

function useFieldError(name: string) {
  const { state } = useContext(FormCtx);
  const tv = useTranslations('validation');
  const code = state.fieldErrors?.[name];
  return { state, message: code ? (tv.has(code) ? tv(code) : tv('invalid')) : null };
}

type FieldProps = {
  name: string; label: string; type?: string; defaultValue?: string; required?: boolean; autoComplete?: string;
  hint?: string; rows?: number; maxLength?: number; inputMode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'email'; placeholder?: string;
  min?: number; step?: number | string;
};

export function Field({ name, label, type = 'text', defaultValue = '', required, autoComplete, hint, rows, maxLength, inputMode, placeholder, min, step }: FieldProps) {
  const id = useId();
  const { state, message } = useFieldError(name);
  const [nativeError, setNativeError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const tAuth = useTranslations('auth');
  const tValidation = useTranslations('validation');
  const value = state.values?.[name] ?? defaultValue;
  const visibleMessage = message ?? (nativeError ? (tValidation.has(nativeError) ? tValidation(nativeError) : null) : null);
  const handleInvalid = (event: FormEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    setNativeError(target.validity.valueMissing ? 'required' : target.type === 'email' ? 'email_invalid' : name === 'phone' ? 'phone_invalid' : 'invalid');
  };
  const handleInput = (event: FormEvent<HTMLDivElement>) => {
    const target = event.target;
    if ((target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) && target.validity.valid) setNativeError(null);
  };
  const common = {
    id, name, required, defaultValue: value, maxLength, placeholder,
    className: `input ${type === 'password' ? 'pr-12' : ''} ${visibleMessage ? 'border-red-600 focus:border-red-600' : ''}`,
    'aria-invalid': visibleMessage ? true : undefined, 'aria-describedby': visibleMessage ? `${id}-err` : hint ? `${id}-hint` : undefined,
  };
  return (
    <div onInvalidCapture={handleInvalid} onInputCapture={handleInput}>
      <label htmlFor={id} className="label">{label}</label>
      {rows
        ? <textarea key={value} rows={rows} {...common} />
        : type === 'password'
          ? <div className="relative">
              <input key={value} type={showPassword ? 'text' : 'password'} autoComplete={autoComplete} inputMode={inputMode} min={min} step={step} {...common} />
              <button
                type="button"
                aria-label={tAuth(showPassword ? 'hidePassword' : 'showPassword')}
                className="absolute inset-y-0 right-2 flex items-center px-2 text-brand"
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
              </button>
            </div>
          : <input key={value} type={type} autoComplete={autoComplete} inputMode={inputMode} min={min} step={step} {...common} />}
      {hint && !visibleMessage && <p id={`${id}-hint`} className="mt-1 text-xs text-neutral-600">{hint}</p>}
      {visibleMessage && <p id={`${id}-err`} role="alert" className="mt-1 text-xs font-semibold text-red-700">{visibleMessage}</p>}
    </div>
  );
}

export function SelectField({ name, label, options, defaultValue = '', required, placeholder }: {
  name: string; label: string; options: { value: string | number; label: string }[]; defaultValue?: string | number; required?: boolean; placeholder?: string;
}) {
  const id = useId();
  const { state, message } = useFieldError(name);
  const value = String(state.values?.[name] ?? defaultValue);
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <select key={value} id={id} name={name} required={required} defaultValue={value} className="input" aria-invalid={message ? true : undefined}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {message && <p role="alert" className="mt-1 text-xs font-semibold text-red-700">{message}</p>}
    </div>
  );
}

export function CheckField({ name, label, defaultChecked = false }: { name: string; label: string; defaultChecked?: boolean }) {
  const { state } = useContext(FormCtx);
  const checked = state.values ? state.values[name] === 'on' : defaultChecked;
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input key={String(checked)} type="checkbox" name={name} defaultChecked={checked} className="h-4 w-4 accent-black" />
      {label}
    </label>
  );
}

export function SubmitButton({ children, pendingText, className = 'btn' }: { children: ReactNode; pendingText?: string; className?: string }) {
  const { pending } = useContext(FormCtx);
  return <button type="submit" className={className} disabled={pending}>{pending ? (pendingText ?? '…') : children}</button>;
}

/** For plain <form action={serverAction}> usages (no field errors needed). */
export function PendingButton({ children, className = 'btn btn-sm' }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" className={className} disabled={pending}>{children}</button>;
}

/** Shows the validation message of a field that is not rendered through <Field> (e.g. the image uploader). */
export function FieldErrorText({ name }: { name: string }) {
  const { message } = useFieldError(name);
  return message ? <p role="alert" className="mt-1 text-xs font-semibold text-red-700">{message}</p> : null;
}
