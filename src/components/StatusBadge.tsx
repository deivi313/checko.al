import { getTranslations } from 'next-intl/server';
import type { OrderStatus } from '@/lib/constants';

const STYLE: Record<OrderStatus, string> = {
  pending: 'bg-white text-black',
  confirmed: 'bg-neutral-200 text-black',
  delivered: 'bg-black text-white',
  cancelled: 'bg-white text-black line-through',
};

export async function StatusBadge({ status, size = 'default' }: { status: OrderStatus; size?: 'default' | 'large' }) {
  const t = await getTranslations('status');
  const sizeClass = size === 'large' ? 'inline-flex h-9 items-center px-6 text-base' : '';
  return <span className={`badge ${STYLE[status]} ${sizeClass}`}>{t(status)}</span>;
}
