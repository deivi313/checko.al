// Shared (server + client safe) constants.
export const ORDER_STATUSES = ['pending', 'confirmed', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Allowed admin transitions. "cancelled" and "delivered" are final. */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

/** Statuses a customer may request cancellation for. */
export const USER_CANCELLABLE: readonly OrderStatus[] = ['pending'];
/** Statuses an admin may cancel from. */
export const ADMIN_CANCELLABLE: readonly OrderStatus[] = ['pending', 'confirmed'];

export const MAX_LINE_QTY = 99;
export const MAX_CART_LINES = 50;
export const CART_STORAGE_KEY = 'shop.cart.v1';
export const PAGE_SIZE = 12;
