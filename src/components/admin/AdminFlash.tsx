const NOTICES: Record<string, string> = {
  saved: 'Saved.', deleted: 'Deleted.', updated: 'Updated.', deactivated: 'The product is part of past orders, so it was hidden from the shop instead of deleted.',
  order_deleted: 'Order permanently deleted.',
  user_deleted: 'User and all associated orders permanently deleted.',
  archived: 'Order archived. Its history and inventory records were kept.',
  restored: 'Order restored to the active orders list.',
  approved: 'Cancellation request approved; the order was cancelled and its items returned to stock.',
  denied: 'Cancellation request denied; the order remains active.',
};
const ERRORS: Record<string, string> = {
  in_use: 'This item is still used by products. Move or delete those products first.',
  invalid: 'Invalid request.', not_found: 'Not found.', quantity_invalid: 'Enter a whole number.',
  stock_negative: 'Stock cannot go below zero.', invalid_transition: 'That status change is not allowed.',
  cancellation_request_pending: 'This request is already awaiting review.',
  cancellation_request_closed: 'This cancellation request has already been reviewed.',
  order_not_cancellable: 'This order can no longer be cancelled.',
  cannot_modify_self: 'You cannot change your own account here.',
  insufficient_stock: 'There is not enough stock to reopen this order.',
};

/** Reads ?notice= / ?error= (set by admin Server Actions after a redirect). Only known codes are displayed. */
export function AdminFlash({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const notice = typeof sp.notice === 'string' ? NOTICES[sp.notice] : undefined;
  const error = typeof sp.error === 'string' ? (ERRORS[sp.error] ?? 'Something went wrong.') : undefined;
  return (
    <>
      {notice && <p role="status" className="alert mb-4">{notice}</p>}
      {error && <p role="alert" className="alert alert-error mb-4">{error}</p>}
    </>
  );
}
