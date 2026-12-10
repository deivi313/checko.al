'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCartProductsAction } from '@/actions/cart';
import type { ProductCard } from '@/lib/services/catalog';
import { useCart } from './CartProvider';

/** Fetches the live price / stock / title for what is in the cart. The cart itself only stores ids and quantities. */
export function useCartProducts() {
  const { lines, ready } = useCart();
  const [products, setProducts] = useState<Map<number, ProductCard>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const key = useMemo(() => lines.map((l) => l.productId).sort((a, b) => a - b).join(','), [lines]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (!ready) return;
    if (!key) { setProducts(new Map()); setError(false); setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    setError(false);
    getCartProductsAction(key.split(',').map(Number))
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setProducts(new Map());
          setError(true);
          return;
        }
        setProducts(new Map(result.products.map((p) => [p.id, p])));
      })
      .catch(() => {
        if (!cancelled) {
          setProducts(new Map());
          setError(true);
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt, key, ready]);

  return { products, loading: loading || !ready, error, reload };
}
