'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { formatMoney } from '@/lib/format';
import type { ProductCard as Card } from '@/lib/services/catalog';
import { AddToCartButton, QuantitySelector } from './AddToCartButton';
import { CloseIcon } from './icons';
import { ProductImage } from './ProductImage';

export function ProductCard({ product, priority = false }: { product: Card; priority?: boolean }) {
  const locale = useLocale();
  const t = useTranslations('product');
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = `product-details-${product.id}`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [open]);

  const close = () => {
    if (dialogRef.current?.open) dialogRef.current.close();
    setOpen(false);
  };
  const openDetails = () => setOpen(true);

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm transition hover:shadow-md">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${t('details')}: ${product.title}`}
        onClick={openDetails}
        className="relative block overflow-hidden bg-surface text-left"
      >
        <ProductImage src={product.imageUrl} alt={product.title} priority={priority} className="transition duration-300 group-hover:scale-105" />
        {product.weeklyDeal && <span className="badge absolute left-2 top-2 border-accent bg-accent text-ink">{t('weeklyDeal')}</span>}
        {product.stock <= 0 && <span className="badge absolute right-2 top-2 border-brand bg-brand text-white">{t('outOfStock')}</span>}
      </button>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-xs font-medium text-neutral-600">{product.brandName}</p>
        <button type="button" onClick={openDetails} className="line-clamp-2 min-h-10 text-left text-sm font-semibold hover:text-brand hover:underline">
          {product.title}
        </button>
        <div className="mt-auto flex flex-nowrap items-center justify-between gap-2 pt-2">
          <p className="whitespace-nowrap text-sm font-extrabold text-brand sm:text-lg">{formatMoney(product.priceCents, locale)}</p>
          <QuantitySelector compact quantity={quantity} onChange={setQuantity} stock={product.stock} />
        </div>
        <div className="pt-1"><AddToCartButton compact quantity={quantity} productId={product.id} title={product.title} stock={product.stock} /></div>
      </div>

      {open && (
        <dialog
          ref={dialogRef}
          aria-labelledby={headingId}
          onClose={() => setOpen(false)}
          onCancel={() => setOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
          className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-2xl border-0 bg-white p-0 text-ink shadow-2xl backdrop:bg-black/60"
        >
          <div className="relative grid md:grid-cols-2">
            <button type="button" aria-label={t('close')} onClick={close} className="absolute right-3 top-3 z-10 rounded-full bg-white p-2 text-ink shadow hover:bg-neutral-100">
              <CloseIcon className="h-5 w-5" />
            </button>
            <div className="bg-neutral-100">
              <ProductImage src={product.imageUrl} alt={product.title} size={800} sizes="(max-width: 767px) calc(100vw - 2rem), 24rem" className="cursor-pointer" />
            </div>
            <div className="space-y-4 p-5 sm:p-8">
              <div>
                <p className="text-sm text-neutral-600">{product.brandName} · {product.categoryName}</p>
                <h2 id={headingId} className="mt-2 text-2xl font-bold">{product.title}</h2>
              </div>
              {product.weeklyDeal && <span className="badge">{t('weeklyDeal')}</span>}
              <p className="text-3xl font-semibold">{formatMoney(product.priceCents, locale)}</p>
              <p className="text-sm font-medium" aria-live="polite">
                {product.stock <= 0 ? t('outOfStock') : product.stock <= 5 ? t('lowStock', { count: product.stock }) : t('inStock')}
              </p>
              <AddToCartButton productId={product.id} title={product.title} stock={product.stock} />
              {product.info && (
                <section className="border-t border-line pt-4">
                  <h3 className="mb-2 font-semibold">{t('details')}</h3>
                  <p className="whitespace-pre-line text-sm text-neutral-800">{product.info}</p>
                </section>
              )}
            </div>
          </div>
        </dialog>
      )}
    </article>
  );
}
