'use client';

import type { ComponentType, SVGProps } from 'react';
import { useSearchParams } from 'next/navigation';
import { Link, usePathname } from '@/i18n/navigation';
import {
  ArchiveIcon,
  BrandsIcon,
  CancellationIcon,
  CategoriesIcon,
  DashboardIcon,
  InventoryIcon,
  MessagesIcon,
  OrdersIcon,
  ProductsIcon,
  QrCodeIcon,
  ReviewsIcon,
  UsersIcon,
} from '@/components/icons';

type AdminIcon = ComponentType<SVGProps<SVGSVGElement>>;

const ITEMS: { href: string; label: string; icon: AdminIcon; exact?: boolean; archived?: boolean }[] = [
  { href: '/admin', label: 'Dashboard', icon: DashboardIcon, exact: true },
  { href: '/admin/orders', label: 'Orders', icon: OrdersIcon },
  { href: '/admin/products', label: 'Products', icon: ProductsIcon },
  { href: '/admin/categories', label: 'Categories', icon: CategoriesIcon },
  { href: '/admin/brands', label: 'Brands', icon: BrandsIcon },
  { href: '/admin/inventory', label: 'Inventory', icon: InventoryIcon },
  { href: '/admin/users', label: 'Users', icon: UsersIcon },
  { href: '/admin/reviews', label: 'Reviews', icon: ReviewsIcon },
  { href: '/admin/messages', label: 'Messages', icon: MessagesIcon },
  { href: '/admin/qr', label: 'QR code', icon: QrCodeIcon },
  { href: '/admin/orders?archived=1', label: 'Archived orders', icon: ArchiveIcon, archived: true },
  { href: '/admin/cancellations', label: 'Cancellation requests', icon: CancellationIcon },
];

export function AdminNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const archivedView = pathname === '/admin/orders' && searchParams.get('archived') === '1';
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
      {ITEMS.map((i) => {
        const active = i.archived
          ? archivedView
          : i.href === '/admin/orders'
            ? pathname.startsWith(i.href) && !archivedView
            : i.exact ? pathname === i.href : pathname.startsWith(i.href);
        const Icon = i.icon;
        return (
          <Link key={i.href} href={i.href} aria-current={active ? 'page' : undefined}
            className={`inline-flex items-center gap-2 whitespace-nowrap border border-black px-3 py-2 text-sm font-medium ${active ? 'bg-black text-white' : 'bg-white hover:bg-neutral-100'}`}>
            <Icon className="h-4 w-4 shrink-0" />
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
