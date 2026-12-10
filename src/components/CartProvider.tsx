'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CART_STORAGE_KEY, MAX_CART_LINES, MAX_LINE_QTY } from '@/lib/constants';

export type CartLine = { productId: number; quantity: number };

type CartContextValue = {
  lines: CartLine[];
  ready: boolean; // false until localStorage has been read (avoids hydration mismatches)
  count: number;
  isCartDrawerOpen: boolean;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  /** Returns how many units were really added (0 when the stock limit is already reached). */
  add: (productId: number, quantity: number, max?: number) => { added: number; total: number };
  setQuantity: (productId: number, quantity: number, max?: number) => void;
  remove: (productId: number) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}

/** localStorage is user-controlled input: validate everything that comes out of it. */
function readStorage(): CartLine[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<number>();
    const lines: CartLine[] = [];
    for (const l of parsed) {
      const id = Number((l as CartLine)?.productId);
      const qty = Number((l as CartLine)?.quantity);
      if (Number.isInteger(id) && id > 0 && Number.isInteger(qty) && qty > 0 && !seen.has(id)) {
        seen.add(id);
        lines.push({ productId: id, quantity: Math.min(qty, MAX_LINE_QTY) });
      }
    }
    return lines.slice(0, MAX_CART_LINES);
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [isCartDrawerOpen, setCartDrawerOpen] = useState(false);
  const ref = useRef<CartLine[]>([]);

  const openCartDrawer = useCallback(() => setCartDrawerOpen(true), []);
  const closeCartDrawer = useCallback(() => setCartDrawerOpen(false), []);
  const commit = useCallback((next: CartLine[]) => {
    ref.current = next;
    setLines(next);
    try { localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next)); } catch { /* private mode / quota: cart still works in memory */ }
  }, []);

  useEffect(() => {
    const initial = readStorage();
    ref.current = initial;
    setLines(initial);
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === CART_STORAGE_KEY || e.key === null) { const next = readStorage(); ref.current = next; setLines(next); }
    };
    window.addEventListener('storage', onStorage); // keeps several tabs in sync
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const add = useCallback<CartContextValue['add']>((productId, quantity, max) => {
    const cap = Math.min(MAX_LINE_QTY, max ?? MAX_LINE_QTY);
    const current = ref.current.find((l) => l.productId === productId)?.quantity ?? 0;
    const total = Math.min(cap, current + quantity);
    const added = Math.max(0, total - current);
    if (added === 0) return { added: 0, total: current };
    if (current === 0 && ref.current.length >= MAX_CART_LINES) return { added: 0, total: 0 };
    const next = current
      ? ref.current.map((l) => (l.productId === productId ? { ...l, quantity: total } : l))
      : [...ref.current, { productId, quantity: total }];
    commit(next);
    return { added, total };
  }, [commit]);

  const setQuantity = useCallback<CartContextValue['setQuantity']>((productId, quantity, max) => {
    const q = Math.min(Math.max(0, Math.floor(quantity)), MAX_LINE_QTY, max ?? MAX_LINE_QTY);
    commit(q === 0 ? ref.current.filter((l) => l.productId !== productId) : ref.current.map((l) => (l.productId === productId ? { ...l, quantity: q } : l)));
  }, [commit]);

  const remove = useCallback((productId: number) => commit(ref.current.filter((l) => l.productId !== productId)), [commit]);
  const clear = useCallback(() => commit([]), [commit]);

  const value = useMemo<CartContextValue>(
    () => ({
      lines, ready, count: lines.reduce((s, l) => s + l.quantity, 0),
      isCartDrawerOpen, openCartDrawer, closeCartDrawer, add, setQuantity, remove, clear,
    }),
    [lines, ready, isCartDrawerOpen, openCartDrawer, closeCartDrawer, add, setQuantity, remove, clear],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
