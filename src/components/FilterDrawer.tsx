'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CloseIcon, SlidersIcon } from './icons';

export function FilterDrawer({
  title,
  description,
  closeLabel,
  showResultsLabel,
  children,
}: {
  title: string;
  description: string;
  closeLabel: string;
  showResultsLabel: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    else if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="product-filters-drawer"
        onClick={() => setOpen(true)}
        className="btn-outline min-h-11"
      >
        <SlidersIcon className="h-5 w-5" />
        {title}
      </button>
      <dialog
        ref={dialogRef}
        id="product-filters-drawer"
        aria-labelledby="product-filters-title"
        aria-describedby="product-filters-description"
        onClose={() => setOpen(false)}
        onCancel={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-[min(88vw,24rem)] max-w-none border-0 bg-white p-0 text-ink shadow-2xl backdrop:bg-black/65 animate-[filter-drawer-enter_250ms_ease-out]"
      >
        <div className="flex h-full flex-col">
          <header className="flex items-start justify-between border-b border-line px-5 py-4">
            <div>
              <h2 id="product-filters-title" className="text-xl font-bold">{title}</h2>
              <p id="product-filters-description" className="mt-1 text-sm text-neutral-600">{description}</p>
            </div>
            <button type="button" aria-label={closeLabel} onClick={() => setOpen(false)} className="rounded-full p-2 transition hover:bg-surface">
              <CloseIcon className="h-5 w-5" />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {children}
          </div>
          <footer className="border-t border-line bg-white p-4">
            <button type="button" className="btn min-h-11 w-full" onClick={() => setOpen(false)}>
              {showResultsLabel}
            </button>
          </footer>
        </div>
      </dialog>
    </>
  );
}
