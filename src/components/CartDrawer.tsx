'use client';

import { useEffect, useRef } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/format';
import { idSlug } from '@/lib/slug';
import { useCart } from './CartProvider';
import { useCartProducts } from './useCartProducts';
import { CartIcon, CloseIcon, TrashIcon } from './icons';
import { ProductImage } from './ProductImage';
import { QuantitySelector } from './AddToCartButton';

export function CartDrawer({ onOpen }: { onOpen?: () => void }) {
  const t = useTranslations('cart');
  const n = useTranslations('nav');
  const locale = useLocale();
  const {
    lines, ready, count, isCartDrawerOpen, openCartDrawer, closeCartDrawer,
    setQuantity, remove, clear,
  } = useCart();
  const { products, loading, error, reload } = useCartProducts();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isCartDrawerOpen && dialog && !dialog.open) dialog.showModal();
    else if (!isCartDrawerOpen && dialog?.open) dialog.close();
  }, [isCartDrawerOpen]);

  useEffect(() => {
    if (loading) return;
    for (const line of lines) {
      const product = products.get(line.productId);
      if (product && product.stock > 0 && line.quantity > product.stock) {
        setQuantity(line.productId, product.stock, product.stock);
      }
    }
  }, [loading, lines, products, setQuantity]);

  const hasProblem = !loading && !error && lines.some((line) => {
    const product = products.get(line.productId);
    return !product || product.stock <= 0;
  });
  const total = lines.reduce((sum, line) => {
    const product = products.get(line.productId);
    return product && product.stock > 0
      ? sum + product.priceCents * Math.min(line.quantity, product.stock)
      : sum;
  }, 0);
  const canCheckout = ready && !loading && !error && lines.length > 0 && !hasProblem;

  return (
    <>
      <button
        type="button"
        aria-label={`${n('cart')} (${count})`}
        aria-haspopup="dialog"
        aria-expanded={isCartDrawerOpen}
        aria-controls="cart-drawer-panel"
        onClick={() => {
          onOpen?.();
          openCartDrawer();
        }}
        className="relative inline-flex items-center gap-2 rounded-full bg-accent px-3 py-2 text-sm font-bold text-ink transition-colors hover:bg-accent-dark sm:px-4"
      >
        <CartIcon className="h-5 w-5" />
        <span className="hidden lg:inline">{n('cart')}</span>
        {ready && count > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-xs font-bold text-brand shadow">
            {count}
          </span>
        )}
      </button>

      <dialog
        ref={dialogRef}
        id="cart-drawer-panel"
        aria-labelledby="cart-drawer-title"
        onClose={closeCartDrawer}
        onCancel={closeCartDrawer}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeCartDrawer();
        }}
        className="fixed inset-y-0 right-0 m-0 ml-auto h-dvh max-h-dvh w-[min(90vw,28rem)] max-w-none border-0 bg-white p-0 text-ink shadow-2xl backdrop:bg-black/50 animate-[cart-drawer-enter_250ms_ease-out]"
      >
        <div className="flex h-full flex-col">
          <header className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 id="cart-drawer-title" className="text-xl font-bold">{t('title')}</h2>
              <p className="mt-0.5 text-sm text-neutral-600">{t('itemsInCart', { count })}</p>
            </div>
            <button type="button" aria-label={t('close')} onClick={closeCartDrawer} className="rounded-full p-2 transition hover:bg-surface">
              <CloseIcon className="h-5 w-5" />
            </button>
          </header>

          {loading ? (
            <main className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-busy="true">
              {[0, 1, 2].map((item) => <div key={item} className="skeleton h-24" />)}
            </main>
          ) : lines.length === 0 ? (
            <main className="flex min-h-0 flex-1 flex-col items-center justify-center p-6 text-center">
              <CartIcon className="mb-4 h-10 w-10 text-neutral-500" />
              <p className="font-semibold">{t('empty')}</p>
              <Link href="/products" onClick={closeCartDrawer} className="btn mt-5">{t('continueShopping')}</Link>
            </main>
          ) : (
            <main className="min-h-0 flex-1 overflow-y-auto px-4">
              <ul className="divide-y divide-line">
                {lines.map((line) => {
                  const product = products.get(line.productId);
                  const unavailable = !error && (!product || product.stock <= 0);
                  return (
                    <li key={line.productId} className="flex gap-3 py-4">
                      <div className="w-16 shrink-0 sm:w-20">
                        <ProductImage src={product?.imageUrl ?? null} alt={product?.title ?? ''} size={96} sizes="80px" />
                      </div>
                      <div className="min-w-0 flex-1">
                        {product ? (
                          <Link href={`/product/${idSlug(product.id, product.slug)}`} onClick={closeCartDrawer} className="line-clamp-2 text-sm font-semibold hover:underline">
                            {product.title}
                          </Link>
                        ) : (
                          <span className="text-sm font-semibold">#{line.productId}</span>
                        )}
                        {product && <p className="mt-1 text-xs text-neutral-600">{product.brandName} · {formatMoney(product.priceCents, locale)}</p>}
                        {unavailable ? (
                          <p role="alert" className="mt-2 text-xs font-semibold">{t('unavailable')}</p>
                        ) : !error && product ? (
                          <div className="mt-2">
                            <QuantitySelector
                              compact
                              dense
                              quantity={line.quantity}
                              onChange={(quantity) => setQuantity(line.productId, quantity, product.stock)}
                              stock={product.stock}
                            />
                          </div>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-col items-end justify-between">
                        <button
                          type="button"
                          className="p-1 text-neutral-600 hover:text-brand"
                          aria-label={`${t('remove')} ${product?.title ?? line.productId}`}
                          onClick={() => remove(line.productId)}
                        >
                          <TrashIcon className="h-5 w-5" />
                        </button>
                        <span className="whitespace-nowrap text-base font-extrabold sm:text-lg">
                          {!unavailable && product ? formatMoney(product.priceCents * line.quantity, locale) : '—'}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </main>
          )}

          <footer className="space-y-3 border-t border-line bg-white p-4">
            <div className="flex items-center justify-between text-base font-semibold">
              <span>{t('total')}</span>
              <span>{formatMoney(total, locale)}</span>
            </div>
            {error ? (
              <p role="alert" className="text-sm font-medium">
                {t('cartLoadError')} <button type="button" onClick={reload} className="underline">{t('retry')}</button>
              </p>
            ) : hasProblem && <p role="alert" className="text-sm font-medium">{t('fixItems')}</p>}
            <p className="text-xs text-neutral-600">{t('codNote')}</p>
            {canCheckout ? (
              <Link href="/checkout" onClick={closeCartDrawer} className="btn min-h-11 w-full">
                {t('checkout')}
              </Link>
            ) : (
              <button type="button" className="btn min-h-11 w-full" disabled>{t('checkout')}</button>
            )}
            <button type="button" className="btn-outline w-full" onClick={clear} disabled={lines.length === 0 || loading}>
              {t('clearBasket')}
            </button>
          </footer>
        </div>
      </dialog>
    </>
  );
}
