import 'server-only';
import { getSequelize } from '@/lib/db';
import { getModels } from '@/lib/db/models';
import { DomainError } from './errors';

/**
 * Manual stock change by an admin (restock, correction, damaged goods...). Locks the row, refuses to go below zero,
 * and always writes a movement so the history explains every number.
 */
export async function adjustStock(p: { productId: number; delta: number; note: string; actorId: number }) {
  const m = getModels();
  return getSequelize().transaction(async (t) => {
    const inv = await m.Inventory.findOne({ where: { productId: p.productId }, transaction: t, lock: t.LOCK.UPDATE });
    if (!inv) throw new DomainError('NOT_FOUND');
    const before = Number(inv.get('quantity'));
    const after = before + p.delta;
    if (after < 0) throw new DomainError('STOCK_NEGATIVE', { available: before });
    await inv.update({ quantity: after }, { transaction: t });
    await m.InventoryMovement.create({
      productId: p.productId, userId: p.actorId, type: p.delta > 0 ? 'restock' : 'adjustment',
      quantityChange: p.delta, quantityAfter: after, note: p.note || null,
    }, { transaction: t });
    const threshold = Number(inv.get('lowStockThreshold'));
    return { before, after, threshold, crossedLow: before > threshold && after <= threshold };
  });
}

export async function setLowStockThreshold(productId: number, threshold: number) {
  const [count] = await getModels().Inventory.update({ lowStockThreshold: threshold }, { where: { productId } });
  if (!count) throw new DomainError('NOT_FOUND');
}
