import { getTranslations } from 'next-intl/server';
import type { OrderStatus } from '@/lib/constants';

const STYLE: Record<OrderStatus, string> = {
  pending: 'border-yellow-300 bg-yellow-100 text-yellow-900',
  confirmed: 'bg-neutral-200 text-black',
  delivered: 'border-green-300 bg-green-100 text-green-900',
  cancelled: 'border-red-300 bg-red-100 text-red-900',
};

export async function StatusBadge({ status, size = 'default' }: { status: OrderStatus; size?: 'default' | 'large' }) {
  const t = await getTranslations('status');
  const sizeClass = size === 'large'
    ? 'inline-flex min-h-9 items-center px-[29px] py-[7px] text-base'
    : 'inline-flex items-center px-[15px] py-[7px]';
  return <span className={`badge ${STYLE[status]} ${sizeClass}`}>{t(status)}</span>;
}
