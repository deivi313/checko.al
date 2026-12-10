'use client';

import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

export function ConfirmButton({ message, children, className = 'btn-outline btn-sm' }: { message: string; children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}>
      {children}
    </button>
  );
}
