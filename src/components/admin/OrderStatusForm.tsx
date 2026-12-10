'use client';

import { useFormStatus } from 'react-dom';
import { overrideOrderStatusAction, updateOrderStatusAction } from '@/actions/admin';
import type { OrderStatus } from '@/lib/constants';

function SubmitButton({ overwrite }: { overwrite: boolean }) {
  const { pending } = useFormStatus();
  return <button type="submit" className="btn" disabled={pending}>{pending ? 'Updating…' : overwrite ? 'Overwrite status' : 'Update status'}</button>;
}

export function OrderStatusForm({ orderId, statuses, overwrite = false }: {
  orderId: number;
  statuses: readonly OrderStatus[];
  overwrite?: boolean;
}) {
  return (
    <form
      action={overwrite ? overrideOrderStatusAction : updateOrderStatusAction}
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        const form = event.currentTarget;
        const status = new FormData(form).get('status');
        const message = overwrite
          ? 'Overwrite this final status? Stock and payment will be updated for the selected status.'
          : status === 'cancelled'
            ? 'Cancel this order and return the items to stock?'
            : undefined;
        if (message && !window.confirm(message)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="orderId" value={orderId} />
      <label className="min-w-52 flex-1">
        <span className="label">New status</span>
        <select name="status" defaultValue="" className="input" required>
          <option value="" disabled>Select a status</option>
          {statuses.map((status) => (
            <option key={status} value={status}>{status.replace(/_/g, ' ')}</option>
          ))}
        </select>
      </label>
      <SubmitButton overwrite={overwrite} />
    </form>
  );
}
