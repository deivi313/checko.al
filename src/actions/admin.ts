'use server';

import { notFound } from 'next/navigation';
import { after } from 'next/server';
import { getLocale } from 'next-intl/server';
import { ForeignKeyConstraintError, Op, UniqueConstraintError } from 'sequelize';
import { redirect } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getSequelize } from '@/lib/db';
import { getModels } from '@/lib/db/models';
import { getCurrentUser } from '@/lib/auth/dal';
import { destroyUserSessions } from '@/lib/auth/session';
import { slugify } from '@/lib/slug';
import { parseForm, type FormState } from '@/lib/form';
import {
  brandSchema, cancellationReviewSchema, categorySchema, idOnlySchema, inventoryAdjustSchema, orderStatusSchema, productCreateSchema, productSchema, thresholdSchema,
} from '@/lib/validation/schemas';
import { BRAND_FOLDER, deleteCloudinaryImage, isTrustedImage } from '@/lib/cloudinary';
import { DomainError } from '@/lib/services/errors';
import { adjustStock, setLowStockThreshold } from '@/lib/services/inventory';
import {
  cancelOrder, deleteAdminOrder, deleteUserAndOrders, overrideOrderStatus, reviewOrderCancellationRequest, setOrderStatus,
} from '@/lib/services/orders';
import { sendMail } from '@/lib/email/mailer';
import { cancellationDecisionEmail, lowStockEmail } from '@/lib/email/templates';
import { env } from '@/lib/env';

/**
 * EVERY exported action starts with guard(): the role is re-read from the database on each call.
 * proxy.ts and the admin layout are only the first layers; they are never the only check.
 */
async function guard() {
  const user = await getCurrentUser();
  if (!user || user.role !== 'admin') notFound();
  return user;
}

const LOCALES = ['en', 'sq', 'it'] as const;
const optId = (v: FormDataEntryValue | null) => (typeof v === 'string' && /^\d{1,12}$/.test(v) ? Number(v) : undefined);

async function flash(path: string, kind: 'notice' | 'error', code: string): Promise<never> {
  const locale = (await getLocale()) as AppLocale;
  return redirect({ href: `${path}?${kind}=${code}`, locale });
}
const failCode = (e: unknown) => {
  if (e instanceof DomainError) return e.code.toLowerCase();
  throw e;
};

// ======================= categories =======================
export async function saveCategoryAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await guard();
  const id = optId(fd.get('id'));
  const parsed = parseForm(categorySchema, fd);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
  const d = parsed.data;
  const names = { en: d.nameEn, sq: d.nameSq, it: d.nameIt };
  const { Category, CategoryTranslation } = getModels();
  try {
    await getSequelize().transaction(async (t) => {
      let categoryId = id;
      if (id) {
        const [n] = await Category.update({ sortOrder: d.sortOrder, isActive: d.isActive }, { where: { id }, transaction: t });
        if (!n && !(await Category.findByPk(id, { transaction: t }))) throw new DomainError('NOT_FOUND');
      } else {
        const c = await Category.create({ sortOrder: d.sortOrder, isActive: d.isActive }, { transaction: t });
        categoryId = Number(c.get('id'));
      }
      for (const l of LOCALES) {
        const name = names[l];
        if (name) {
          const row = await CategoryTranslation.findOne({ where: { categoryId, locale: l }, transaction: t });
          if (row) await row.update({ name, slug: slugify(name) }, { transaction: t });
          else await CategoryTranslation.create({ categoryId, locale: l, name, slug: slugify(name) }, { transaction: t });
        } else if (l !== 'en') {
          await CategoryTranslation.destroy({ where: { categoryId, locale: l }, transaction: t }); // falls back to English
        }
      }
    });
  } catch (e) {
    if (e instanceof UniqueConstraintError) return { fieldErrors: { nameEn: 'name_taken' }, values: parsed.values };
    if (e instanceof DomainError) return { error: failCode(e) };
    throw e;
  }
  return flash('/admin/categories', 'notice', 'saved');
}

export async function deleteCategoryAction(fd: FormData): Promise<void> {
  await guard();
  const parsed = parseForm(idOnlySchema, fd);
  if (!parsed.ok) return flash('/admin/categories', 'error', 'invalid');
  try {
    if (await getModels().Product.count({ where: { categoryId: parsed.data.id } })) return flash('/admin/categories', 'error', 'in_use');
    await getModels().Category.destroy({ where: { id: parsed.data.id } });
  } catch (e) {
    if (e instanceof ForeignKeyConstraintError) return flash('/admin/categories', 'error', 'in_use');
    throw e;
  }
  return flash('/admin/categories', 'notice', 'deleted');
}

// ======================= brands =======================
export async function saveBrandAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await guard();
  const id = optId(fd.get('id'));
  const parsed = parseForm(brandSchema, fd);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
  const { name, imageUrl, imagePublicId } = parsed.data;
  if ((imageUrl && !isTrustedImage(imageUrl, imagePublicId, BRAND_FOLDER)) || (!imageUrl && imagePublicId)) {
    return { fieldErrors: { image: 'image_invalid' }, values: parsed.values };
  }
  const { Brand } = getModels();
  let oldLogoPublicId: string | null = null;
  const values = {
    name,
    slug: slugify(name),
    logoUrl: imageUrl || null,
    logoPublicId: imagePublicId || null,
  };
  try {
    if (id) {
      const brand = await Brand.findByPk(id);
      if (!brand) return { error: 'not_found' };
      oldLogoPublicId = (brand.get('logoPublicId') as string | null) ?? null;
      await brand.update(values);
    }
    else await Brand.create(values);
  } catch (e) {
    if (e instanceof UniqueConstraintError) return { fieldErrors: { name: 'name_taken' }, values: parsed.values };
    throw e;
  }
  if (oldLogoPublicId && oldLogoPublicId !== values.logoPublicId) after(() => deleteCloudinaryImage(oldLogoPublicId));
  return flash('/admin/brands', 'notice', 'saved');
}

export async function deleteBrandAction(fd: FormData): Promise<void> {
  await guard();
  const parsed = parseForm(idOnlySchema, fd);
  if (!parsed.ok) return flash('/admin/brands', 'error', 'invalid');
  const { Brand, Product } = getModels();
  const brand = await Brand.findByPk(parsed.data.id);
  if (!brand) return flash('/admin/brands', 'error', 'not_found');
  if (await Product.count({ where: { brandId: parsed.data.id } })) return flash('/admin/brands', 'error', 'in_use');
  const logoPublicId = (brand.get('logoPublicId') as string | null) ?? null;
  try {
    await brand.destroy();
  } catch (e) {
    if (e instanceof ForeignKeyConstraintError) return flash('/admin/brands', 'error', 'in_use');
    throw e;
  }
  if (logoPublicId) after(() => deleteCloudinaryImage(logoPublicId));
  return flash('/admin/brands', 'notice', 'deleted');
}

// ======================= products =======================
export async function saveProductAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await guard();
  const id = optId(fd.get('id'));
  const parsed = id ? parseForm(productSchema, fd) : parseForm(productCreateSchema, fd);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
  const d = parsed.data as ReturnType<typeof productCreateSchema.parse>;

  // Images must be in our Cloudinary folder or be a bundled product image; bundled files have no public id.
  const isBundledImage = /^\/images\/products\/[a-z0-9-]+\.webp$/.test(d.imageUrl);
  if (d.imageUrl && !isTrustedImage(d.imageUrl, d.imagePublicId) && !(isBundledImage && !d.imagePublicId)) {
    return { fieldErrors: { image: 'image_invalid' }, values: parsed.values };
  }
  const titles = { en: d.titleEn, sq: d.titleSq, it: d.titleIt };
  const infos = { en: d.infoEn, sq: d.infoSq, it: d.infoIt };
  const { Product, ProductTranslation, Inventory, InventoryMovement } = getModels();
  let oldImage: string | null = null;

  try {
    await getSequelize().transaction(async (t) => {
      const base = {
        categoryId: d.categoryId, brandId: d.brandId, priceCents: d.price, isWeeklyDeal: d.weeklyDeal,
        isActive: d.isActive, imageUrl: d.imageUrl || null, imagePublicId: d.imagePublicId || null,
      };
      let productId = id;
      if (id) {
        const existing = await Product.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
        if (!existing) throw new DomainError('NOT_FOUND');
        const prev = (existing.get('imagePublicId') as string | null) ?? null;
        if (prev && prev !== (d.imagePublicId || null)) oldImage = prev;
        await existing.update(base, { transaction: t });
      } else {
        const p = await Product.create(base, { transaction: t });
        productId = Number(p.get('id'));
      }
      for (const l of LOCALES) {
        const title = titles[l];
        if (title) {
          const row = await ProductTranslation.findOne({ where: { productId, locale: l }, transaction: t });
          const values = { title, slug: slugify(title), info: infos[l] };
          if (row) await row.update(values, { transaction: t });
          else await ProductTranslation.create({ productId, locale: l, ...values }, { transaction: t });
        } else if (l !== 'en') {
          await ProductTranslation.destroy({ where: { productId, locale: l }, transaction: t }); // English fallback
        }
      }
      if (!id) {
        const quantity = (d as { quantity: number }).quantity;
        await Inventory.create({ productId, quantity, lowStockThreshold: 5 }, { transaction: t });
        if (quantity > 0) {
          await InventoryMovement.create({ productId, userId: admin.id, type: 'initial', quantityChange: quantity, quantityAfter: quantity, note: 'Product created' }, { transaction: t });
        }
      }
    });
  } catch (e) {
    if (e instanceof ForeignKeyConstraintError) return { error: 'brand_or_category_missing', values: parsed.values };
    if (e instanceof DomainError) return { error: failCode(e) };
    throw e;
  }
  if (oldImage) after(() => deleteCloudinaryImage(oldImage));
  return flash('/admin/products', 'notice', 'saved');
}

export async function deleteProductAction(fd: FormData): Promise<void> {
  await guard();
  const parsed = parseForm(idOnlySchema, fd);
  if (!parsed.ok) return flash('/admin/products', 'error', 'invalid');
  const { Product, OrderItem } = getModels();
  const product = await Product.findByPk(parsed.data.id);
  if (!product) return flash('/admin/products', 'error', 'not_found');

  // Products that appear in past orders must stay (order history); they are hidden instead.
  const deactivate = async () => { await product.update({ isActive: false }); return flash('/admin/products', 'notice', 'deactivated'); };
  if (await OrderItem.count({ where: { productId: parsed.data.id } })) return deactivate();
  try {
    await product.destroy();
  } catch (e) {
    if (e instanceof ForeignKeyConstraintError) return deactivate();
    throw e;
  }
  const publicId = (product.get('imagePublicId') as string | null) ?? null;
  after(() => deleteCloudinaryImage(publicId));
  return flash('/admin/products', 'notice', 'deleted');
}

// ======================= inventory =======================
export async function adjustStockAction(fd: FormData): Promise<void> {
  const admin = await guard();
  const parsed = parseForm(inventoryAdjustSchema, fd);
  if (!parsed.ok) return flash('/admin/inventory', 'error', 'quantity_invalid');
  let result: Awaited<ReturnType<typeof adjustStock>>;
  try {
    result = await adjustStock({ ...parsed.data, actorId: admin.id });
  } catch (e) {
    return flash('/admin/inventory', 'error', failCode(e));
  }

  try {
    const to = env().ADMIN_ALERT_EMAIL;
    if (to && result.crossedLow) {
      after(async () => {
        try {
          const row = await getModels().ProductTranslation.findOne({ where: { productId: parsed.data.productId, locale: 'en' } });
          await sendMail({
            to,
            ...lowStockEmail([{ title: String(row?.get('title') ?? `#${parsed.data.productId}`), quantity: result.after, threshold: result.threshold }]),
          });
        } catch (e) {
          console.error('[adjustStock] stock updated but low-stock notification failed', e);
        }
      });
    }
  } catch (e) {
    console.error('[adjustStock] stock updated but notification could not be scheduled', e);
  }
  return flash('/admin/inventory', 'notice', 'updated');
}

export async function setThresholdAction(fd: FormData): Promise<void> {
  await guard();
  const parsed = parseForm(thresholdSchema, fd);
  if (!parsed.ok) return flash('/admin/inventory', 'error', 'quantity_invalid');
  try {
    await setLowStockThreshold(parsed.data.productId, parsed.data.threshold);
  } catch (e) {
    return flash('/admin/inventory', 'error', failCode(e));
  }
  return flash('/admin/inventory', 'notice', 'updated');
}

// ======================= orders =======================
export async function updateOrderStatusAction(fd: FormData): Promise<void> {
  const admin = await guard();
  const parsed = parseForm(orderStatusSchema, fd);
  if (!parsed.ok) return flash('/admin/orders', 'error', 'invalid');
  const { orderId, status } = parsed.data;
  try {
    await setOrderStatus({ orderId, next: status, adminId: admin.id });
  } catch (e) {
    return flash(`/admin/orders/${orderId}`, 'error', failCode(e));
  }
  return flash(`/admin/orders/${orderId}`, 'notice', 'updated');
}

export async function overrideOrderStatusAction(fd: FormData): Promise<void> {
  const admin = await guard();
  const parsed = parseForm(orderStatusSchema, fd);
  if (!parsed.ok) return flash('/admin/orders', 'error', 'invalid');
  const { orderId, status } = parsed.data;
  try {
    await overrideOrderStatus({ orderId, next: status, adminId: admin.id });
  } catch (e) {
    return flash(`/admin/orders/${orderId}`, 'error', failCode(e));
  }
  return flash(`/admin/orders/${orderId}`, 'notice', 'updated');
}

export async function archiveOrderAction(fd: FormData): Promise<void> {
  await guard();
  const parsed = parseForm(idOnlySchema, fd);
  if (!parsed.ok) return flash('/admin/orders', 'error', 'invalid');
  const [updated] = await getModels().Order.update(
    { archivedAt: new Date() },
    { where: { id: parsed.data.id, archivedAt: null } },
  );
  if (!updated) {
    const order = await getModels().Order.findByPk(parsed.data.id, { attributes: ['id', 'archivedAt'] });
    if (!order) return flash('/admin/orders', 'error', 'not_found');
  }
  return flash('/admin/orders', 'notice', 'archived');
}

export async function restoreOrderAction(fd: FormData): Promise<void> {
  await guard();
  const parsed = parseForm(idOnlySchema, fd);
  if (!parsed.ok) return flash('/admin/orders', 'error', 'invalid');
  const [updated] = await getModels().Order.update(
    { archivedAt: null },
    { where: { id: parsed.data.id, archivedAt: { [Op.not]: null } } },
  );
  if (!updated) {
    const order = await getModels().Order.findByPk(parsed.data.id);
    if (!order) return flash('/admin/orders', 'error', 'not_found');
  }
  return flash('/admin/orders', 'notice', 'restored');
}

export async function deleteOrderAction(fd: FormData): Promise<void> {
  const admin = await guard();
  const parsed = parseForm(idOnlySchema, fd);
  if (!parsed.ok) return flash('/admin/orders', 'error', 'invalid');
  if (!await deleteAdminOrder(parsed.data.id, admin.id)) return flash('/admin/orders', 'error', 'not_found');
  return flash('/admin/orders', 'notice', 'order_deleted');
}

export async function reviewCancellationRequestAction(fd: FormData): Promise<void> {
  const admin = await guard();
  const parsed = parseForm(cancellationReviewSchema, fd);
  if (!parsed.ok) return flash('/admin/cancellations', 'error', 'invalid');
  let result: Awaited<ReturnType<typeof reviewOrderCancellationRequest>>;
  try {
    result = await reviewOrderCancellationRequest({
      requestId: parsed.data.id, adminId: admin.id, decision: parsed.data.decision,
    });
  } catch (e) {
    return flash('/admin/cancellations', 'error', failCode(e));
  }

  try {
    after(async () => {
      try {
        const customer = await getModels().User.findByPk(result.userId, { attributes: ['email'] });
        if (customer) {
          await sendMail({
            to: String(customer.get('email')),
            ...cancellationDecisionEmail({
              locale: result.locale,
              orderNumber: result.orderNumber,
              approved: result.decision === 'approved',
            }),
          });
        }
      } catch (e) {
        console.error('[reviewCancellationRequest] decision saved but notification failed', e);
      }
    });
  } catch (e) {
    console.error('[reviewCancellationRequest] decision saved but notification could not be scheduled', e);
  }
  return flash('/admin/cancellations', 'notice', result.decision);
}

// ======================= users =======================
export async function toggleUserActiveAction(fd: FormData): Promise<void> {
  const admin = await guard();
  const parsed = parseForm(idOnlySchema, fd);
  if (!parsed.ok) return flash('/admin/users', 'error', 'invalid');
  if (parsed.data.id === admin.id) return flash('/admin/users', 'error', 'cannot_modify_self');
  const user = await getModels().User.findByPk(parsed.data.id);
  if (!user) return flash('/admin/users', 'error', 'not_found');
  const next = !user.get('isActive');
  await user.update({ isActive: next });
  if (!next) await destroyUserSessions(parsed.data.id); // disabled accounts are logged out immediately
  return flash('/admin/users', 'notice', 'updated');
}

export async function setUserRoleAction(fd: FormData): Promise<void> {
  const admin = await guard();
  const parsed = parseForm(idOnlySchema, fd);
  const role = fd.get('role');
  if (!parsed.ok || (role !== 'user' && role !== 'admin')) return flash('/admin/users', 'error', 'invalid');
  if (parsed.data.id === admin.id) return flash('/admin/users', 'error', 'cannot_modify_self'); // an admin always remains
  const user = await getModels().User.findByPk(parsed.data.id);
  if (!user) return flash('/admin/users', 'error', 'not_found');
  await user.update({ role });
  await destroyUserSessions(parsed.data.id); // force a fresh login so the new role is picked up everywhere
  return flash('/admin/users', 'notice', 'updated');
}

export async function deleteUserAction(fd: FormData): Promise<void> {
  const admin = await guard();
  const parsed = parseForm(idOnlySchema, fd);
  if (!parsed.ok) return flash('/admin/users', 'error', 'invalid');
  if (parsed.data.id === admin.id) return flash('/admin/users', 'error', 'cannot_modify_self');
  if (!await deleteUserAndOrders(parsed.data.id, admin.id)) return flash('/admin/users', 'error', 'not_found');
  return flash('/admin/users', 'notice', 'user_deleted');
}

// ======================= reviews =======================
export async function deleteReviewAction(fd: FormData): Promise<void> {
  await guard();
  const parsed = parseForm(idOnlySchema, fd);
  if (!parsed.ok) return flash('/admin/reviews', 'error', 'invalid');
  await getModels().Review.destroy({ where: { id: parsed.data.id } });
  return flash('/admin/reviews', 'notice', 'deleted');
}

// admin cancel is exposed through updateOrderStatusAction(status = 'cancelled'); re-exported for clarity of intent
export async function adminCancelOrderAction(fd: FormData): Promise<void> {
  const admin = await guard();
  const parsed = parseForm(idOnlySchema, fd);
  if (!parsed.ok) return flash('/admin/orders', 'error', 'invalid');
  try {
    await cancelOrder({ orderId: parsed.data.id, actor: { id: admin.id, role: 'admin' } });
  } catch (e) {
    return flash(`/admin/orders/${parsed.data.id}`, 'error', failCode(e));
  }
  return flash(`/admin/orders/${parsed.data.id}`, 'notice', 'updated');
}

// ======================= contact messages =======================
export async function deleteMessageAction(fd: FormData): Promise<void> {
  await guard();
  const parsed = parseForm(idOnlySchema, fd);
  if (!parsed.ok) return flash('/admin/messages', 'error', 'invalid');
  await getModels().ContactMessage.destroy({ where: { id: parsed.data.id } });
  return flash('/admin/messages', 'notice', 'deleted');
}
