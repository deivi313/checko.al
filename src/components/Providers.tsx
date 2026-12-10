'use client';

import type { ReactNode } from 'react';
import { CartProvider } from './CartProvider';
import { ToastProvider } from './ToastProvider';

export function Providers({ children }: { children: ReactNode }) {
  return <ToastProvider><CartProvider>{children}</CartProvider></ToastProvider>;
}
