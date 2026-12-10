'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { MAX_LINE_QTY } from '@/lib/constants';
import { useCart } from './CartProvider';
import { useToast } from './ToastProvider';

export function QuantitySelector({ quantity, onChange, stock, compact = false, dense = false }: {
  quantity: number; onChange: (quantity: number) => void; stock: number; compact?: boolean; dense?: boolean;
}) {
  const t = useTranslations('product');
  const max = Math.min(stock, MAX_LINE_QTY);
  const [draft, setDraft] = useState(String(quantity));
  const buttonSize = dense ? 'h-7 w-6 rounded-md' : compact ? 'h-7 w-6 rounded-md sm:h-8' : 'h-10 w-10';
  const valueSize = dense ? 'w-9' : compact ? 'w-5 sm:w-8' : 'w-14';
  const controlTextSize = compact ? 'text-base sm:text-lg' : 'text-lg';
  const hoverStyle = compact ? 'hover:bg-white' : 'hover:bg-neutral-100';

  useEffect(() => setDraft(String(quantity)), [quantity]);

  const setQuantity = (next: number) => {
    const value = Math.max(1, Math.min(max, next));
    setDraft(String(value));
    onChange(value);
  };

  const commitDraft = () => {
    if (max <= 0) return setDraft(String(quantity));
    const parsed = Number(draft);
    const value = /^\d+$/.test(draft) && Number.isSafeInteger(parsed)
      ? Math.max(1, Math.min(max, parsed))
      : quantity;
    setQuantity(value);
  };

  return (
    <div className={`flex items-center ${compact ? 'w-fit rounded-lg border border-line bg-surface p-0 sm:p-0.5' : 'border border-black'}`} role="group" aria-label={t('quantity')}>
      <button type="button" className={`${buttonSize} ${controlTextSize} ${hoverStyle} disabled:opacity-40`} onClick={() => setQuantity(quantity - 1)} aria-label="−" disabled={quantity <= 1 || stock <= 0}>−</button>
      <input
        type="number"
        min={1}
        max={max}
        step={1}
        inputMode="numeric"
        aria-label={t('quantity')}
        value={draft}
        disabled={stock <= 0}
        onChange={(event) => {
          const next = event.currentTarget.value;
          if (next !== '' && !/^\d+$/.test(next)) return;
          setDraft(next);
          const parsed = Number(next);
          if (next !== '' && Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= max) onChange(parsed);
        }}
        onBlur={commitDraft}
        className={`quantity-input ${valueSize} border-0 bg-transparent p-0 text-center ${compact ? 'text-xs sm:text-sm' : 'text-sm'} tabular-nums focus:outline-none focus:ring-1 focus:ring-brand disabled:opacity-50`}
      />
      <button type="button" className={`${buttonSize} ${controlTextSize} ${hoverStyle} disabled:opacity-40`} onClick={() => setQuantity(quantity + 1)} aria-label="+" disabled={quantity >= max || stock <= 0}>+</button>
    </div>
  );
}

export function AddToCartButton({ productId, title, stock, compact = false, quantity }: {
  productId: number; title: string; stock: number; compact?: boolean; quantity?: number;
}) {
  const t = useTranslations('product');
  const { add, openCartDrawer } = useCart();
  const toast = useToast();
  const [qty, setQty] = useState(1);

  if (stock <= 0) return <button type="button" className="btn-outline w-full" disabled>{t('outOfStock')}</button>;

  const onAdd = () => {
    const r = add(productId, compact ? quantity ?? 1 : qty, stock);
    if (r.added === 0) toast({ kind: 'error', message: t('maxReached', { max: stock }), onAction: openCartDrawer, hrefLabel: t('viewCart') });
    else toast({ message: t('addedToCart', { quantity: r.added, title }), onAction: openCartDrawer, hrefLabel: t('viewCart'), duration: 900 });
  };

  if (compact) return <button type="button" className="btn h-10 w-full" onClick={onAdd}>{t('addToCart')}</button>;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <QuantitySelector quantity={qty} onChange={setQty} stock={stock} />
      <button type="button" className="btn h-10 flex-1" onClick={onAdd}>{t('addToCart')}</button>
    </div>
  );
}
