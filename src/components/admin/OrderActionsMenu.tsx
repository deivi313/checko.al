'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from '@/i18n/navigation';
import { adminCancelOrderAction, archiveOrderAction, deleteOrderAction, restoreOrderAction } from '@/actions/admin';
import { ConfirmButton } from '@/components/ConfirmButton';
import { MoreVerticalIcon } from '@/components/icons';
import { ORDER_STATUSES, type OrderStatus } from '@/lib/constants';
import { OrderStatusForm } from '@/components/admin/OrderStatusForm';

export function OrderActionsMenu({ orderId, orderNumber, status, archived = false }: {
  orderId: number;
  orderNumber: string;
  status: OrderStatus;
  archived?: boolean;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [overwriteOpen, setOverwriteOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const menuId = `order-actions-${orderId}`;
  const canOverrideStatus = status === 'delivered' || status === 'cancelled';
  const canCancelOrder = status === 'pending' || status === 'confirmed';
  const overwriteStatuses = ORDER_STATUSES.filter((availableStatus) => availableStatus !== status);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>(overwriteOpen ? 'select' : 'a, button')?.focus();
    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!menu.current?.contains(event.target) && !trigger.current?.contains(event.target)) {
        setOpen(false);
        setOverwriteOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setOverwriteOpen(false);
        trigger.current?.focus();
      }
    };
    const close = () => {
      setOpen(false);
      setOverwriteOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [open, overwriteOpen]);

  const toggle = () => {
    if (open) {
      setOpen(false);
      setOverwriteOpen(false);
      return;
    }
    const bounds = trigger.current?.getBoundingClientRect();
    if (!bounds) return;
    const menuWidth = canOverrideStatus ? 256 : 208;
    const menuHeight = (archived ? 136 : 168) + (canOverrideStatus ? 40 : 0) + (canCancelOrder ? 36 : 0) + 40;
    const top = window.innerHeight - bounds.bottom >= menuHeight + 8
      ? bounds.bottom + 4
      : Math.max(8, bounds.top - menuHeight - 4);
    setPosition({
      top,
      left: Math.max(8, Math.min(bounds.right - menuWidth, window.innerWidth - menuWidth - 8)),
    });
    setOpen(true);
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={`Actions for order ${orderNumber}`}
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="true"
        onClick={toggle}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-brand transition-colors hover:bg-surface"
      >
        <MoreVerticalIcon className="h-5 w-5" />
      </button>
      {open && createPortal(
        <div
          ref={menu}
          id={menuId}
          className={`fixed z-100 max-h-[80vh] overflow-y-auto rounded-lg border border-line bg-white p-1 shadow-xl ${canOverrideStatus ? 'w-64' : 'min-w-52'}`}
          style={{ top: position.top, left: position.left }}
        >
          {overwriteOpen ? (
            <div className="space-y-3 p-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Overwrite status</h2>
                <button type="button" onClick={() => setOverwriteOpen(false)} className="text-xs text-brand underline">
                  Back
                </button>
              </div>
              <OrderStatusForm orderId={orderId} statuses={overwriteStatuses} overwrite />
            </div>
          ) : (
            <>
              <Link href={`/admin/orders/${orderId}`} onClick={() => setOpen(false)} className="block rounded-md px-3 py-2 text-sm text-brand hover:bg-surface">
                View order
              </Link>
              <Link href={`/admin/orders/${orderId}/invoice`} onClick={() => setOpen(false)} className="block rounded-md px-3 py-2 text-sm text-brand hover:bg-surface">
                Download invoice PDF
              </Link>
              {canOverrideStatus && (
                <button type="button" onClick={() => setOverwriteOpen(true)} className="block w-full rounded-md px-3 py-2 text-left text-sm text-brand hover:bg-surface">
                  Overwrite status
                </button>
              )}
              {archived ? (
                <form action={restoreOrderAction} onSubmit={() => setOpen(false)}>
                  <input type="hidden" name="id" value={orderId} />
                  <button type="submit" className="w-full rounded-md px-3 py-2 text-left text-sm text-brand hover:bg-surface">
                    Restore order
                  </button>
                </form>
              ) : (
                <form action={archiveOrderAction} onSubmit={() => setOpen(false)}>
                  <input type="hidden" name="id" value={orderId} />
                  <ConfirmButton
                    message={`Archive order ${orderNumber}? It will be hidden from the active list, but its order and inventory history will be retained.`}
                    className="w-full rounded-md px-3 py-2 text-left text-sm text-accent-dark hover:bg-accent/10"
                  >
                    Archive order
                  </ConfirmButton>
                </form>
              )}
              {canCancelOrder && (
                <form action={adminCancelOrderAction} onSubmit={() => setOpen(false)}>
                  <input type="hidden" name="id" value={orderId} />
                  <ConfirmButton
                    message={`Cancel order ${orderNumber}? It will be marked cancelled and all items will be returned to stock.`}
                    className="w-full rounded-md px-3 py-2 text-left text-sm text-accent-dark hover:bg-accent/10"
                  >
                    Cancel order
                  </ConfirmButton>
                </form>
              )}
              <form action={deleteOrderAction} onSubmit={() => setOpen(false)}>
                <input type="hidden" name="id" value={orderId} />
                <ConfirmButton
                  message={`Permanently delete order ${orderNumber}? Pending or confirmed orders will be returned to stock. This cannot be undone.`}
                  className="w-full rounded-md px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
                >
                  Delete order
                </ConfirmButton>
              </form>
            </>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
