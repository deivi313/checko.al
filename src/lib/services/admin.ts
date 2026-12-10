import 'server-only';
import { QueryTypes } from 'sequelize';
import { getSequelize } from '@/lib/db';
import { getModels } from '@/lib/db/models';
import { escapeLike } from './catalog';
import { ORDER_STATUSES, type OrderStatus } from '@/lib/constants';

// These helpers do NOT check permissions themselves: every admin page calls requireAdmin() first.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
export const ADMIN_PAGE_SIZE = 20;

const q = (sql: string, replacements: Row = {}) =>
  getSequelize().query<Row>(sql, { replacements, type: QueryTypes.SELECT });

const isDate = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
const page = (p?: number) => Math.max(1, Math.floor(p ?? 1));
const pageCount = (total: number) => Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));

export async function getDashboard() {
  const [stats] = await q(`SELECT
    (SELECT COUNT(*) FROM orders WHERE archived_at IS NULL AND status = 'pending') AS pendingOrders,
    (SELECT COUNT(*) FROM orders WHERE archived_at IS NULL AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)) AS orders24h,
    (SELECT COALESCE(SUM(total_cents), 0) FROM orders WHERE archived_at IS NULL AND status <> 'cancelled' AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY)) AS revenue30d,
    (SELECT COUNT(*) FROM users WHERE role = 'user') AS customers,
    (SELECT COUNT(*) FROM products WHERE is_active = 1) AS products,
    (SELECT COUNT(*) FROM reviews) AS reviews,
    (SELECT COUNT(*) FROM contact_messages) AS messages`);
  const statusRows = await q('SELECT status, COUNT(*) AS n FROM orders WHERE archived_at IS NULL GROUP BY status');
  const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<OrderStatus, number>;
  for (const r of statusRows) byStatus[r.status as OrderStatus] = Number(r.n);
  const lowStock = await q(`SELECT p.id, pe.title, i.quantity, i.low_stock_threshold AS threshold
    FROM inventory i JOIN products p ON p.id = i.product_id AND p.is_active = 1
    JOIN product_translations pe ON pe.product_id = p.id AND pe.locale = 'en'
    WHERE i.quantity <= i.low_stock_threshold ORDER BY i.quantity ASC, p.id LIMIT 10`);
  const recent = await q(`SELECT o.id, o.order_number AS orderNumber, o.status, o.total_cents AS totalCents, o.created_at AS createdAt, o.ship_full_name AS customer
    FROM orders o WHERE o.archived_at IS NULL ORDER BY o.id DESC LIMIT 8`);
  return {
    stats: Object.fromEntries(Object.entries(stats ?? {}).map(([k, v]) => [k, Number(v)])) as Record<string, number>,
    byStatus,
    lowStock: lowStock.map((r) => ({ id: Number(r.id), title: String(r.title), quantity: Number(r.quantity), threshold: Number(r.threshold) })),
    recent: recent.map((r): Row => ({ ...r, id: Number(r.id), totalCents: Number(r.totalCents) })),
  };
}

export type OrderSort = 'customer' | 'date' | 'items' | 'status' | 'total';
export type OrderFilters = {
  status?: string; q?: string; from?: string; to?: string; page?: number; archived?: boolean;
  sort?: OrderSort; direction?: 'asc' | 'desc'; statusOrder?: number;
};

export async function listOrders(f: OrderFilters) {
  let where = f.archived ? ' AND o.archived_at IS NOT NULL' : ' AND o.archived_at IS NULL';
  const r: Row = { limit: ADMIN_PAGE_SIZE, offset: (page(f.page) - 1) * ADMIN_PAGE_SIZE };
  if (f.status && (ORDER_STATUSES as readonly string[]).includes(f.status)) { where += ' AND o.status = :status'; r.status = f.status; }
  if (f.q) {
    where += ' AND (o.order_number LIKE :like OR o.ship_full_name LIKE :like OR o.ship_phone LIKE :like OR COALESCE(u.email, o.customer_email) LIKE :like)';
    r.like = `%${escapeLike(f.q.slice(0, 100))}%`;
  }
  if (isDate(f.from)) { where += ' AND o.created_at >= :from'; r.from = `${f.from} 00:00:00`; }
  if (isDate(f.to)) { where += ' AND o.created_at < DATE_ADD(:to, INTERVAL 1 DAY)'; r.to = `${f.to} 00:00:00`; }
  const sort = (['customer', 'date', 'items', 'status', 'total'] as const).includes(f.sort ?? 'date') ? f.sort ?? 'date' : 'date';
  const direction = f.direction === 'asc' ? 'ASC' : 'DESC';
  const statusOrder = f.statusOrder !== undefined && Number.isInteger(f.statusOrder) && f.statusOrder >= 0 && f.statusOrder < ORDER_STATUSES.length
    ? f.statusOrder
    : 0;
  const orderedStatuses = [...ORDER_STATUSES.slice(statusOrder), ...ORDER_STATUSES.slice(0, statusOrder)];
  const orderBy = sort === 'status'
    ? `FIELD(o.status, ${orderedStatuses.map((status) => `'${status}'`).join(', ')}) ASC, o.created_at DESC, o.id DESC`
    : {
      customer: `o.ship_full_name ${direction}, o.id DESC`,
      date: `o.created_at ${direction}, o.id ${direction}`,
      items: `itemCount ${direction}, o.id DESC`,
      total: `o.total_cents ${direction}, o.id DESC`,
    }[sort];
  const from = `FROM orders o LEFT JOIN users u ON u.id = o.user_id WHERE 1=1 ${where}`;
  const rows = await q(`SELECT o.id, o.order_number AS orderNumber, o.status, o.total_cents AS totalCents, o.created_at AS createdAt,
      o.ship_full_name AS customer, COALESCE(u.email, o.customer_email) AS email,
      IF(o.user_id IS NULL, 'guest', 'registered') AS customerType,
      (SELECT COALESCE(SUM(quantity), 0) FROM order_items oi WHERE oi.order_id = o.id) AS itemCount
    ${from} ORDER BY ${orderBy} LIMIT :limit OFFSET :offset`, r);
  const [c] = await q(`SELECT COUNT(*) AS n ${from}`, r);
  const total = Number(c?.n ?? 0);
  return { rows: rows.map((x): Row => ({ ...x, id: Number(x.id), totalCents: Number(x.totalCents), itemCount: Number(x.itemCount) })), total, pageCount: pageCount(total) };
}

export async function getOrderForAdmin(id: number) {
  const { Order, OrderItem, Payment, User } = getModels();
  const o = await Order.findByPk(id, {
    include: [{ model: OrderItem, as: 'items' }, { model: Payment, as: 'payment' }, { model: User, attributes: ['id', 'name', 'email'] }],
  });
  if (!o) return null;
  const p = o.get({ plain: true }) as Row;
  return {
    id: Number(p.id), orderNumber: String(p.orderNumber), status: p.status as OrderStatus,
    subtotalCents: Number(p.subtotalCents), totalCents: Number(p.totalCents),
    createdAt: p.createdAt as Date, archivedAt: (p.archivedAt as Date | null) ?? null,
    notes: String(p.notes ?? ''), locale: String(p.locale),
    ship: { fullName: p.shipFullName, phone: p.shipPhone, address: p.shipAddress, city: p.shipCity },
    paymentStatus: String(p.payment?.status ?? 'pending'),
    customerType: p.userId === null ? 'guest' as const : 'registered' as const,
    user: {
      id: p.User?.id === undefined ? null : Number(p.User.id),
      name: String(p.User?.name ?? p.shipFullName),
      email: String(p.User?.email ?? p.customerEmail),
    },
    items: (p.items as Row[]).map((i) => ({ productId: Number(i.productId), title: String(i.productTitle), unitPriceCents: Number(i.unitPriceCents), quantity: Number(i.quantity), lineTotalCents: Number(i.lineTotalCents) })),
  };
}

export async function listPendingCancellationRequestsAdmin() {
  const rows = await q(`SELECT cr.id, cr.order_id AS orderId, cr.requested_at AS requestedAt,
      o.order_number AS orderNumber, o.status AS orderStatus, o.total_cents AS totalCents,
      o.ship_full_name AS customer, u.email
    FROM order_cancellation_requests cr
    JOIN orders o ON o.id = cr.order_id
    JOIN users u ON u.id = cr.user_id
    WHERE cr.status = 'pending'
    ORDER BY cr.requested_at ASC, cr.id ASC`);
  return rows.map((r) => ({
    id: Number(r.id),
    orderId: Number(r.orderId),
    requestedAt: r.requestedAt as Date,
    orderNumber: String(r.orderNumber),
    orderStatus: r.orderStatus as OrderStatus,
    totalCents: Number(r.totalCents),
    customer: String(r.customer),
    email: String(r.email),
  }));
}

export async function listOrderCancellationRequestsAdmin(orderId: number) {
  const { OrderCancellationRequest, User } = getModels();
  const rows = await OrderCancellationRequest.findAll({
    where: { orderId },
    include: [{ model: User, as: 'reviewer', attributes: ['name'] }],
    order: [['id', 'DESC']],
  });
  return rows.map((row) => {
    const r = row.get({ plain: true }) as Row;
    return {
      id: Number(r.id),
      status: String(r.status) as 'pending' | 'approved' | 'denied',
      requestedAt: r.requestedAt as Date,
      reviewedAt: (r.reviewedAt as Date | null) ?? null,
      reviewer: String(r.reviewer?.name ?? ''),
    };
  });
}

export type UserFilters = { role?: string; active?: string; customerType?: string; q?: string; page?: number };

export async function listUsers(f: UserFilters) {
  let where = '';
  const r: Row = { limit: ADMIN_PAGE_SIZE, offset: (page(f.page) - 1) * ADMIN_PAGE_SIZE };
  if (f.customerType === 'registered' || f.customerType === 'guest') { where += ' AND u.customerType = :customerType'; r.customerType = f.customerType; }
  if (f.role === 'user' || f.role === 'admin') { where += ' AND u.role = :role'; r.role = f.role; }
  if (f.active === '1' || f.active === '0') { where += ' AND u.customerType = \'registered\' AND u.isActive = :active'; r.active = Number(f.active); }
  if (f.q) { where += ' AND (u.name LIKE :like OR u.email LIKE :like)'; r.like = `%${escapeLike(f.q.slice(0, 100))}%`; }
  const customers = `(SELECT u.id, u.name, u.email, u.role, u.is_active AS isActive, u.created_at AS createdAt,
      COUNT(o.id) AS orderCount, 'registered' AS customerType
    FROM users u
    LEFT JOIN orders o ON o.user_id = u.id OR (o.user_id IS NULL AND o.customer_email = u.email)
    GROUP BY u.id
    UNION ALL
    SELECT NULL AS id, MAX(o.ship_full_name) AS name, MAX(o.customer_email) AS email, NULL AS role, 0 AS isActive,
      MIN(o.created_at) AS createdAt, COUNT(*) AS orderCount, 'guest' AS customerType
    FROM orders o
    WHERE o.user_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM users u WHERE u.email = o.customer_email)
    GROUP BY o.customer_email)`;
  const from = `FROM ${customers} u WHERE 1=1 ${where}`;
  const rows = await q(`SELECT u.id, u.name, u.email, u.role, u.isActive, u.createdAt, u.orderCount, u.customerType
    ${from} ORDER BY u.createdAt DESC, u.id DESC LIMIT :limit OFFSET :offset`, r);
  const [c] = await q(`SELECT COUNT(*) AS n ${from}`, r);
  const total = Number(c?.n ?? 0);
  return {
    rows: rows.map((x): Row => ({
      ...x, id: x.id === null ? null : Number(x.id), isActive: Boolean(x.isActive), orderCount: Number(x.orderCount),
    })),
    total,
    pageCount: pageCount(total),
  };
}

export type InventoryFilters = { q?: string; stock?: string; page?: number };

export async function listInventory(f: InventoryFilters) {
  let where = '';
  const r: Row = { limit: ADMIN_PAGE_SIZE, offset: (page(f.page) - 1) * ADMIN_PAGE_SIZE };
  if (f.stock === 'low') where += ' AND i.quantity <= i.low_stock_threshold';
  else if (f.stock === 'out') where += ' AND i.quantity = 0';
  if (f.q) { where += ' AND (pe.title LIKE :like OR b.name LIKE :like)'; r.like = `%${escapeLike(f.q.slice(0, 100))}%`; }
  const from = `FROM inventory i JOIN products p ON p.id = i.product_id JOIN brands b ON b.id = p.brand_id
    JOIN product_translations pe ON pe.product_id = p.id AND pe.locale = 'en' WHERE 1=1 ${where}`;
  const rows = await q(`SELECT p.id, pe.title, b.name AS brand, p.is_active AS isActive, i.quantity, i.low_stock_threshold AS threshold
    ${from} ORDER BY (i.quantity <= i.low_stock_threshold) DESC, i.quantity ASC, p.id DESC LIMIT :limit OFFSET :offset`, r);
  const [c] = await q(`SELECT COUNT(*) AS n ${from}`, r);
  const total = Number(c?.n ?? 0);
  return { rows: rows.map((x): Row => ({ ...x, id: Number(x.id), isActive: Boolean(x.isActive), quantity: Number(x.quantity), threshold: Number(x.threshold) })), total, pageCount: pageCount(total) };
}

export async function listMovements(productId?: number, limit = 30) {
  const rows = await q(`SELECT m.id, m.type, m.quantity_change AS quantityChange, m.quantity_after AS quantityAfter, m.note, m.created_at AS createdAt,
      pe.title, u.name AS actor, m.product_id AS productId
    FROM inventory_movements m
    JOIN product_translations pe ON pe.product_id = m.product_id AND pe.locale = 'en'
    LEFT JOIN users u ON u.id = m.user_id
    ${productId ? 'WHERE m.product_id = :productId' : ''} ORDER BY m.id DESC LIMIT :limit`, { productId, limit });
  return rows.map((x): Row => ({ ...x, id: Number(x.id), change: Number(x.quantityChange), after: Number(x.quantityAfter), productId: Number(x.productId) }));
}

export type ProductAdminSort = 'product' | 'category' | 'price' | 'stock' | 'flags';
export type ProductAdminFilters = {
  q?: string; categoryId?: number; brandId?: number; status?: string; weekly?: string; page?: number;
  sort?: ProductAdminSort; direction?: 'asc' | 'desc';
};

export async function listProductsAdmin(f: ProductAdminFilters) {
  let where = '';
  const r: Row = { limit: ADMIN_PAGE_SIZE, offset: (page(f.page) - 1) * ADMIN_PAGE_SIZE };
  if (f.categoryId) { where += ' AND p.category_id = :categoryId'; r.categoryId = f.categoryId; }
  if (f.brandId) { where += ' AND p.brand_id = :brandId'; r.brandId = f.brandId; }
  if (f.status === 'active') where += ' AND p.is_active = 1'; else if (f.status === 'inactive') where += ' AND p.is_active = 0';
  if (f.weekly === '1') where += ' AND p.is_weekly_deal = 1';
  if (f.q) { where += ' AND (pe.title LIKE :like OR b.name LIKE :like)'; r.like = `%${escapeLike(f.q.slice(0, 100))}%`; }
  const sort = (['product', 'category', 'price', 'stock', 'flags'] as const).includes(f.sort ?? 'product') ? f.sort : undefined;
  const direction = f.direction === 'desc' ? 'DESC' : 'ASC';
  const orderBy = sort
    ? {
      product: `pe.title ${direction}, p.id DESC`,
      category: `ce.name ${direction}, pe.title ASC, p.id DESC`,
      price: `p.price_cents ${direction}, pe.title ASC, p.id DESC`,
      stock: `i.quantity ${direction}, pe.title ASC, p.id DESC`,
      flags: `p.is_weekly_deal ${direction}, p.is_active ${direction}, pe.title ASC, p.id DESC`,
    }[sort]
    : 'p.id DESC';
  const from = `FROM products p JOIN brands b ON b.id = p.brand_id
    JOIN product_translations pe ON pe.product_id = p.id AND pe.locale = 'en'
    JOIN category_translations ce ON ce.category_id = p.category_id AND ce.locale = 'en'
    JOIN inventory i ON i.product_id = p.id WHERE 1=1 ${where}`;
  const rows = await q(`SELECT p.id, pe.title, b.name AS brand, ce.name AS category, p.price_cents AS priceCents, p.image_url AS imageUrl,
      p.is_weekly_deal AS weeklyDeal, p.is_active AS isActive, i.quantity ${from} ORDER BY ${orderBy} LIMIT :limit OFFSET :offset`, r);
  const [c] = await q(`SELECT COUNT(*) AS n ${from}`, r);
  const total = Number(c?.n ?? 0);
  return { rows: rows.map((x): Row => ({ ...x, id: Number(x.id), priceCents: Number(x.priceCents), weeklyDeal: Boolean(x.weeklyDeal), isActive: Boolean(x.isActive), quantity: Number(x.quantity) })), total, pageCount: pageCount(total) };
}

export async function getProductForEdit(id: number) {
  const { Product, ProductTranslation, Inventory } = getModels();
  const p = await Product.findByPk(id, { include: [{ model: ProductTranslation, as: 'translations' }, { model: Inventory, as: 'inventory' }] });
  if (!p) return null;
  const plain = p.get({ plain: true }) as Row;
  const tr = (l: string) => (plain.translations as Row[]).find((t) => t.locale === l);
  return {
    id: Number(plain.id), brandId: Number(plain.brandId), categoryId: Number(plain.categoryId), priceCents: Number(plain.priceCents),
    imageUrl: (plain.imageUrl as string | null) ?? '', imagePublicId: (plain.imagePublicId as string | null) ?? '',
    weeklyDeal: Boolean(plain.isWeeklyDeal), isActive: Boolean(plain.isActive), quantity: Number(plain.inventory?.quantity ?? 0),
    titles: { en: tr('en')?.title ?? '', sq: tr('sq')?.title ?? '', it: tr('it')?.title ?? '' },
    infos: { en: tr('en')?.info ?? '', sq: tr('sq')?.info ?? '', it: tr('it')?.info ?? '' },
  };
}

export async function listCategoriesAdmin() {
  const rows = await q(`SELECT c.id, c.sort_order AS sortOrder, c.is_active AS isActive,
      MAX(CASE WHEN t.locale='en' THEN t.name END) AS nameEn, MAX(CASE WHEN t.locale='sq' THEN t.name END) AS nameSq,
      MAX(CASE WHEN t.locale='it' THEN t.name END) AS nameIt,
      (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS productCount
    FROM categories c LEFT JOIN category_translations t ON t.category_id = c.id GROUP BY c.id ORDER BY c.sort_order, c.id`);
  return rows.map((x): Row => ({ ...x, id: Number(x.id), sortOrder: Number(x.sortOrder), isActive: Boolean(x.isActive), productCount: Number(x.productCount) }));
}

export async function listBrandsAdmin() {
  const rows = await q(`SELECT b.id, b.name, b.logo_url AS logoUrl, b.logo_public_id AS logoPublicId,
      (SELECT COUNT(*) FROM products p WHERE p.brand_id = b.id) AS productCount FROM brands b ORDER BY b.name`);
  return rows.map((x) => ({
    id: Number(x.id), name: String(x.name), logoUrl: (x.logoUrl as string | null) ?? null,
    logoPublicId: (x.logoPublicId as string | null) ?? null, productCount: Number(x.productCount),
  }));
}

export async function listReviewsAdmin() {
  const { Review, User } = getModels();
  const rows = await Review.findAll({ include: [{ model: User, attributes: ['id', 'name', 'email'] }], order: [['createdAt', 'DESC']], limit: 200 });
  const [s] = await q('SELECT COUNT(*) AS n, COALESCE(AVG(rating), 0) AS avg FROM reviews');
  return {
    count: Number(s?.n ?? 0), average: Number(s?.avg ?? 0),
    rows: rows.map((r) => {
      const p = r.get({ plain: true }) as Row;
      return { id: Number(p.id), rating: Number(p.rating), comment: String(p.comment), createdAt: p.createdAt as Date, userName: String(p.User.name), userEmail: String(p.User.email) };
    }),
  };
}

export async function listMessagesAdmin() {
  const rows = await getModels().ContactMessage.findAll({ order: [['createdAt', 'DESC']], limit: 200 });
  return rows.map((r) => {
    const p = r.get({ plain: true }) as Row;
    return { id: Number(p.id), name: String(p.name), email: String(p.email), message: String(p.message), createdAt: p.createdAt as Date };
  });
}
