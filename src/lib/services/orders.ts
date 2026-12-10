import 'server-only';
import crypto from 'node:crypto';
import { Op, type Transaction } from 'sequelize';
import { getSequelize } from '@/lib/db';
import { getModels } from '@/lib/db/models';
import type { AppLocale } from '@/i18n/routing';
import {
  ADMIN_CANCELLABLE, MAX_LINE_QTY, ORDER_TRANSITIONS, USER_CANCELLABLE, type OrderStatus,
} from '@/lib/constants';
import { DomainError } from './errors';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

export type PlaceOrderInput = {
  userId: number | null;
  email: string;
  locale: AppLocale;
  items: { productId: number; quantity: number }[];
  shipping: { fullName: string; phone: string; address: string; city: string; notes: string };
};

export type PlacedOrder = {
  orderId: number;
  orderNumber: string;
  totalCents: number;
  items: { title: string; quantity: number; lineTotalCents: number }[];
  lowStock: { title: string; quantity: number; threshold: number }[];
};

/**
 * Creates an order. SECURITY / CORRECTNESS RULES:
 *  - The browser only sends product ids + quantities. Prices, totals, titles and availability are read from MySQL here.
 *  - Everything happens in ONE transaction. Product rows are share-locked (price cannot change underneath us) and
 *    inventory rows are locked FOR UPDATE in id order (no overselling, no deadlocks between concurrent checkouts).
 *  - If any line is unavailable or short on stock, nothing is written and the customer gets the exact details.
 *  - The table also has CHECK (quantity >= 0) as a final safety net.
 */
export async function placeOrder(input: PlaceOrderInput): Promise<PlacedOrder> {
  const sq = getSequelize();
  const m = getModels();

  const qtyById = new Map<number, number>();
  for (const it of input.items) qtyById.set(it.productId, (qtyById.get(it.productId) ?? 0) + it.quantity);
  for (const q of qtyById.values()) if (q > MAX_LINE_QTY) throw new DomainError('QUANTITY_LIMIT');
  const ids = [...qtyById.keys()].sort((a, b) => a - b);

  return sq.transaction(async (t) => {
    // 1) Products: the only source of truth for price and availability.
    const products = await m.Product.findAll({ where: { id: ids, isActive: true }, order: [['id', 'ASC']], transaction: t, lock: t.LOCK.SHARE });
    const productById = new Map(products.map((p) => [Number(p.get('id')), p]));
    const unavailable = ids.filter((id) => !productById.has(id));
    if (unavailable.length) throw new DomainError('PRODUCT_UNAVAILABLE', { productIds: unavailable });

    // 2) Titles to snapshot on the order (customer's language, English fallback).
    const translations = await m.ProductTranslation.findAll({ where: { productId: ids, locale: [input.locale, 'en'] }, transaction: t });
    const titleOf = (id: number) => {
      const rows = translations.filter((r) => Number(r.get('productId')) === id);
      const row = rows.find((r) => r.get('locale') === input.locale) ?? rows.find((r) => r.get('locale') === 'en');
      return String(row?.get('title') ?? `#${id}`);
    };

    // 3) Stock: lock rows in a fixed order.
    const inventory = await m.Inventory.findAll({ where: { productId: ids }, order: [['productId', 'ASC']], transaction: t, lock: t.LOCK.UPDATE });
    const inventoryById = new Map(inventory.map((i) => [Number(i.get('productId')), i]));

    const shortages: { productId: number; title: string; requested: number; available: number }[] = [];
    const lines: { productId: number; title: string; unit: number; qty: number; line: number }[] = [];
    let subtotal = 0;
    for (const id of ids) {
      const qty = qtyById.get(id)!;
      const available = Number(inventoryById.get(id)?.get('quantity') ?? 0);
      if (available < qty) { shortages.push({ productId: id, title: titleOf(id), requested: qty, available }); continue; }
      const unit = Number(productById.get(id)!.get('priceCents'));
      lines.push({ productId: id, title: titleOf(id), unit, qty, line: unit * qty });
      subtotal += unit * qty;
    }
    if (shortages.length) throw new DomainError('INSUFFICIENT_STOCK', { items: shortages });

    // 4) Order + items + payment (cash on delivery).
    const orderNumber = `ORD-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const order = await m.Order.create({
      orderNumber, userId: input.userId, customerEmail: input.email, status: 'pending', subtotalCents: subtotal, totalCents: subtotal,
      shipFullName: input.shipping.fullName, shipPhone: input.shipping.phone,
      shipAddress: input.shipping.address, shipCity: input.shipping.city,
      notes: input.shipping.notes || null, locale: input.locale,
    }, { transaction: t });
    const orderId = Number(order.get('id'));

    await m.OrderItem.bulkCreate(lines.map((l) => ({
      orderId, productId: l.productId, productTitle: l.title, unitPriceCents: l.unit, quantity: l.qty, lineTotalCents: l.line,
    })), { transaction: t });
    await m.Payment.create({ orderId, method: 'cod', status: 'pending', amountCents: subtotal }, { transaction: t });

    // 5) Decrement stock + write the movement ledger.
    const lowStock: PlacedOrder['lowStock'] = [];
    for (const l of lines) {
      const inv = inventoryById.get(l.productId)!;
      const before = Number(inv.get('quantity'));
      const after = before - l.qty;
      const threshold = Number(inv.get('lowStockThreshold'));
      await inv.update({ quantity: after }, { transaction: t });
      await m.InventoryMovement.create({
        productId: l.productId, orderId, userId: input.userId, type: 'sale',
        quantityChange: -l.qty, quantityAfter: after, note: orderNumber,
      }, { transaction: t });
      if (before > threshold && after <= threshold) lowStock.push({ title: l.title, quantity: after, threshold });
    }

    return {
      orderId, orderNumber, totalCents: subtotal,
      items: lines.map((l) => ({ title: l.title, quantity: l.qty, lineTotalCents: l.line })),
      lowStock,
    };
  });
}

type OrderModel = { get: (k: string) => unknown; update: (v: Row, o: { transaction: Transaction }) => Promise<unknown> };

/** Cancels inside an existing transaction: returns every unit to stock and voids the payment. */
async function cancelInTransaction(order: OrderModel, t: Transaction, actorId: number) {
  const m = getModels();
  const orderId = Number(order.get('id'));
  const items = await m.OrderItem.findAll({ where: { orderId }, order: [['productId', 'ASC']], transaction: t });
  const productIds = items.map((i) => Number(i.get('productId')));
  const inventory = await m.Inventory.findAll({ where: { productId: productIds }, order: [['productId', 'ASC']], transaction: t, lock: t.LOCK.UPDATE });
  const invById = new Map(inventory.map((i) => [Number(i.get('productId')), i]));

  for (const item of items) {
    const inv = invById.get(Number(item.get('productId')));
    if (!inv) continue;
    const qty = Number(item.get('quantity'));
    const after = Number(inv.get('quantity')) + qty;
    await inv.update({ quantity: after }, { transaction: t });
    await m.InventoryMovement.create({
      productId: Number(item.get('productId')), orderId, userId: actorId, type: 'cancel_restore',
      quantityChange: qty, quantityAfter: after, note: String(order.get('orderNumber')),
    }, { transaction: t });
  }
  await order.update({ status: 'cancelled', cancelledAt: new Date() }, { transaction: t });
  await m.Payment.update({ status: 'void' }, { where: { orderId }, transaction: t });
}

async function deleteOrdersInTransaction(orders: OrderModel[], t: Transaction, actorId: number) {
  const { Order } = getModels();
  for (const order of orders) {
    if (ADMIN_CANCELLABLE.includes(order.get('status') as OrderStatus)) {
      await cancelInTransaction(order, t, actorId);
    }
  }
  if (orders.length) {
    await Order.destroy({ where: { id: orders.map((order) => Number(order.get('id'))) }, transaction: t });
  }
}

export async function deleteAdminOrder(orderId: number, adminId: number): Promise<boolean> {
  const { Order } = getModels();
  return getSequelize().transaction(async (t) => {
    const order = await Order.findByPk(orderId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!order) return false;
    await deleteOrdersInTransaction([order as unknown as OrderModel], t, adminId);
    return true;
  });
}

export async function deleteUserAndOrders(userId: number, adminId: number): Promise<boolean> {
  const { Order, User } = getModels();
  return getSequelize().transaction(async (t) => {
    const user = await User.findByPk(userId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!user) return false;
    const email = String(user.get('email'));
    const orders = await Order.findAll({
      where: {
        [Op.or]: [
          { userId },
          { userId: null, customerEmail: email },
        ],
      },
      order: [['id', 'ASC']],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    await deleteOrdersInTransaction(orders as unknown as OrderModel[], t, adminId);
    await user.destroy({ transaction: t });
    return true;
  });
}

async function reserveCancelledOrderInTransaction(order: OrderModel, t: Transaction, actorId: number) {
  const m = getModels();
  const orderId = Number(order.get('id'));
  const items = await m.OrderItem.findAll({ where: { orderId }, transaction: t });
  const quantities = new Map<number, { quantity: number; title: string }>();
  for (const item of items) {
    const productId = Number(item.get('productId'));
    const existing = quantities.get(productId);
    quantities.set(productId, {
      quantity: (existing?.quantity ?? 0) + Number(item.get('quantity')),
      title: String(item.get('productTitle')),
    });
  }
  const productIds = [...quantities.keys()].sort((a, b) => a - b);
  const inventory = await m.Inventory.findAll({
    where: { productId: productIds },
    order: [['productId', 'ASC']],
    transaction: t,
    lock: t.LOCK.UPDATE,
  });
  const inventoryById = new Map(inventory.map((row) => [Number(row.get('productId')), row]));
  const shortages = productIds.flatMap((productId) => {
    const available = Number(inventoryById.get(productId)?.get('quantity') ?? 0);
    const { quantity, title } = quantities.get(productId)!;
    return available < quantity ? [{ title, available }] : [];
  });
  if (shortages.length) throw new DomainError('INSUFFICIENT_STOCK', { items: shortages });

  for (const productId of productIds) {
    const row = inventoryById.get(productId)!;
    const { quantity } = quantities.get(productId)!;
    const after = Number(row.get('quantity')) - quantity;
    await row.update({ quantity: after }, { transaction: t });
    await m.InventoryMovement.create({
      productId,
      orderId,
      userId: actorId,
      type: 'sale',
      quantityChange: -quantity,
      quantityAfter: after,
      note: String(order.get('orderNumber')),
    }, { transaction: t });
  }
}

export async function cancelOrder(p: { orderId: number; actor: { id: number; role: 'user' | 'admin' } }) {
  const m = getModels();
  return getSequelize().transaction(async (t) => {
    const order = await m.Order.findByPk(p.orderId, { transaction: t, lock: t.LOCK.UPDATE });
    // Customers can only ever see their own orders; anything else looks like "not found".
    if (!order || (p.actor.role !== 'admin' && Number(order.get('userId')) !== p.actor.id)) throw new DomainError('NOT_FOUND');
    const allowed = p.actor.role === 'admin' ? ADMIN_CANCELLABLE : USER_CANCELLABLE;
    if (!allowed.includes(order.get('status') as OrderStatus)) throw new DomainError('ORDER_NOT_CANCELLABLE');
    await cancelInTransaction(order as unknown as OrderModel, t, p.actor.id);
    if (p.actor.role === 'admin') {
      await m.OrderCancellationRequest.update(
        { status: 'approved', reviewedAt: new Date(), reviewedBy: p.actor.id },
        { where: { orderId: p.orderId, status: 'pending' }, transaction: t },
      );
    }
    return String(order.get('orderNumber'));
  });
}

export async function requestOrderCancellation(p: { orderId: number; userId: number }) {
  const { Order, OrderCancellationRequest } = getModels();
  return getSequelize().transaction(async (t) => {
    const order = await Order.findOne({ where: { id: p.orderId, userId: p.userId }, transaction: t, lock: t.LOCK.UPDATE });
    if (!order) throw new DomainError('NOT_FOUND');
    if (!USER_CANCELLABLE.includes(order.get('status') as OrderStatus)) throw new DomainError('ORDER_NOT_CANCELLABLE');

    const pending = await OrderCancellationRequest.findOne({
      where: { orderId: p.orderId, status: 'pending' }, transaction: t, lock: t.LOCK.UPDATE,
    });
    if (pending) throw new DomainError('CANCELLATION_REQUEST_PENDING');

    const request = await OrderCancellationRequest.create({
      orderId: p.orderId, userId: p.userId, status: 'pending',
    }, { transaction: t });
    return {
      requestId: Number(request.get('id')),
      orderId: Number(order.get('id')),
      orderNumber: String(order.get('orderNumber')),
      locale: order.get('locale') as AppLocale,
    };
  });
}

export async function reviewOrderCancellationRequest(p: {
  requestId: number;
  adminId: number;
  decision: 'approved' | 'denied';
}) {
  const { Order, OrderCancellationRequest } = getModels();
  return getSequelize().transaction(async (t) => {
    const requestPreview = await OrderCancellationRequest.findByPk(p.requestId, { transaction: t });
    if (!requestPreview) throw new DomainError('CANCELLATION_REQUEST_CLOSED');
    const orderId = Number(requestPreview.get('orderId'));
    const order = await Order.findByPk(orderId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!order) throw new DomainError('NOT_FOUND');
    const request = await OrderCancellationRequest.findOne({
      where: { id: p.requestId, orderId, status: 'pending' }, transaction: t, lock: t.LOCK.UPDATE,
    });
    if (!request) throw new DomainError('CANCELLATION_REQUEST_CLOSED');

    if (p.decision === 'approved') {
      if (!ADMIN_CANCELLABLE.includes(order.get('status') as OrderStatus)) throw new DomainError('ORDER_NOT_CANCELLABLE');
      await cancelInTransaction(order as unknown as OrderModel, t, p.adminId);
    }

    await request.update({ status: p.decision, reviewedAt: new Date(), reviewedBy: p.adminId }, { transaction: t });
    return {
      orderId,
      orderNumber: String(order.get('orderNumber')),
      userId: Number(request.get('userId')),
      locale: order.get('locale') as AppLocale,
      decision: p.decision,
    };
  });
}

export async function setOrderStatus(p: { orderId: number; next: OrderStatus; adminId: number }) {
  const { Order, OrderCancellationRequest, Payment } = getModels();
  await getSequelize().transaction(async (t) => {
    const order = await Order.findByPk(p.orderId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!order) throw new DomainError('NOT_FOUND');
    const current = order.get('status') as OrderStatus;
    if (!ORDER_TRANSITIONS[current].includes(p.next)) throw new DomainError('INVALID_TRANSITION');
    if (p.next === 'cancelled') {
      await cancelInTransaction(order as unknown as OrderModel, t, p.adminId);
      await OrderCancellationRequest.update(
        { status: 'approved', reviewedAt: new Date(), reviewedBy: p.adminId },
        { where: { orderId: p.orderId, status: 'pending' }, transaction: t },
      );
      return;
    }
    await order.update({ status: p.next, cancelledAt: null }, { transaction: t });
    if (p.next === 'delivered') {
      await Payment.update({ status: 'collected', collectedAt: new Date() }, { where: { orderId: p.orderId }, transaction: t });
      await OrderCancellationRequest.update(
        { status: 'denied', reviewedAt: new Date(), reviewedBy: p.adminId },
        { where: { orderId: p.orderId, status: 'pending' }, transaction: t },
      );
    }
  });
}

export async function overrideOrderStatus(p: { orderId: number; next: OrderStatus; adminId: number }) {
  const { Order, OrderCancellationRequest, Payment } = getModels();
  await getSequelize().transaction(async (t) => {
    const order = await Order.findByPk(p.orderId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!order) throw new DomainError('NOT_FOUND');
    const current = order.get('status') as OrderStatus;
    if (current !== 'delivered' && current !== 'cancelled') throw new DomainError('INVALID_TRANSITION');
    if (current === p.next) return;

    if (current === 'cancelled') {
      await reserveCancelledOrderInTransaction(order as unknown as OrderModel, t, p.adminId);
      await Payment.update(
        { status: 'pending', collectedAt: null },
        { where: { orderId: p.orderId }, transaction: t },
      );
    }

    if (p.next === 'cancelled') {
      await cancelInTransaction(order as unknown as OrderModel, t, p.adminId);
      await OrderCancellationRequest.update(
        { status: 'approved', reviewedAt: new Date(), reviewedBy: p.adminId },
        { where: { orderId: p.orderId, status: 'pending' }, transaction: t },
      );
      return;
    }

    await order.update({ status: p.next }, { transaction: t });
    if (p.next === 'delivered') {
      await Payment.update({ status: 'collected', collectedAt: new Date() }, { where: { orderId: p.orderId }, transaction: t });
      await OrderCancellationRequest.update(
        { status: 'denied', reviewedAt: new Date(), reviewedBy: p.adminId },
        { where: { orderId: p.orderId, status: 'pending' }, transaction: t },
      );
    } else if (current === 'delivered') {
      await Payment.update(
        { status: 'pending', collectedAt: null },
        { where: { orderId: p.orderId }, transaction: t },
      );
    }
  });
}

/** Saves the checkout details as the user's default address so the next order is pre-filled (notes are never saved). */
export async function saveDefaultAddress(userId: number, s: { fullName: string; phone: string; address: string; city: string }) {
  const { Address } = getModels();
  const existing = await Address.findOne({ where: { userId, isDefault: true } });
  const values = { fullName: s.fullName, phone: s.phone, addressLine: s.address, city: s.city };
  if (existing) await existing.update(values);
  else await Address.create({ userId, isDefault: true, ...values });
}

export async function getDefaultAddress(userId: number) {
  const a = await getModels().Address.findOne({ where: { userId, isDefault: true } });
  return a
    ? { fullName: String(a.get('fullName')), phone: String(a.get('phone')), address: String(a.get('addressLine')), city: String(a.get('city')) }
    : null;
}

// ---------- reads for the customer ----------
export type OrderView = {
  id: number; orderNumber: string; status: OrderStatus; totalCents: number; createdAt: Date; notes: string;
  ship: { fullName: string; phone: string; address: string; city: string };
  paymentStatus: string;
  cancellationRequest: { status: 'pending' | 'approved' | 'denied'; requestedAt: Date; reviewedAt: Date | null } | null;
  items: { productId: number; title: string; unitPriceCents: number; quantity: number; lineTotalCents: number }[];
};

function toView(o: Row, request?: Row): OrderView {
  return {
    id: Number(o.id), orderNumber: o.orderNumber, status: o.status, totalCents: Number(o.totalCents),
    createdAt: o.createdAt, notes: o.notes ?? '',
    ship: { fullName: o.shipFullName, phone: o.shipPhone, address: o.shipAddress, city: o.shipCity },
    paymentStatus: o.payment?.status ?? 'pending',
    cancellationRequest: request ? {
      status: request.status,
      requestedAt: request.requestedAt as Date,
      reviewedAt: (request.reviewedAt as Date | null) ?? null,
    } : null,
    items: (o.items ?? []).map((i: Row) => ({
      productId: Number(i.productId), title: i.productTitle, unitPriceCents: Number(i.unitPriceCents),
      quantity: Number(i.quantity), lineTotalCents: Number(i.lineTotalCents),
    })),
  };
}

async function getLatestCancellationRequests(orderIds: number[]) {
  if (!orderIds.length) return new Map<number, Row>();
  const rows = await getModels().OrderCancellationRequest.findAll({
    where: { orderId: orderIds }, order: [['id', 'DESC']],
  });
  const latest = new Map<number, Row>();
  for (const row of rows) {
    const p = row.get({ plain: true }) as Row;
    const orderId = Number(p.orderId);
    if (!latest.has(orderId)) latest.set(orderId, p);
  }
  return latest;
}

export async function getUserOrders(userId: number): Promise<OrderView[]> {
  const { Order, OrderItem, Payment } = getModels();
  const rows = await Order.findAll({
    where: { userId },
    include: [{ model: OrderItem, as: 'items' }, { model: Payment, as: 'payment' }],
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    limit: 100,
  });
  const orders = rows.map((row) => row.get({ plain: true }) as Row);
  const requests = await getLatestCancellationRequests(orders.map((order) => Number(order.id)));
  return orders.map((order) => toView(order, requests.get(Number(order.id))));
}

export async function getUserOrder(userId: number, orderId: number): Promise<OrderView | null> {
  const { Order, OrderItem, Payment, OrderCancellationRequest } = getModels();
  const row = await Order.findOne({
    where: { id: orderId, userId }, // ownership enforced in the query itself
    include: [{ model: OrderItem, as: 'items' }, { model: Payment, as: 'payment' }],
  });
  if (!row) return null;
  const request = await OrderCancellationRequest.findOne({ where: { orderId }, order: [['id', 'DESC']] });
  return toView(row.get({ plain: true }) as Row, request?.get({ plain: true }) as Row | undefined);
}
