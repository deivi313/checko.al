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
import { Logo } from '@/components/Logo';

type AdminIcon = ComponentType<SVGProps<SVGSVGElement>>;

const GROUPS: { label: string; items: { href: string; label: string; icon: AdminIcon; exact?: boolean; archived?: boolean }[] }[] = [
  {
    label: 'Overview',
    items: [{ href: '/admin', label: 'Dashboard', icon: DashboardIcon, exact: true }],
  },
  {
    label: 'Sales',
    items: [
      { href: '/admin/orders', label: 'Orders', icon: OrdersIcon },
      { href: '/admin/cancellations', label: 'Cancellation requests', icon: CancellationIcon },
      { href: '/admin/orders?archived=1', label: 'Archived orders', icon: ArchiveIcon, archived: true },
    ],
  },
  {
    label: 'Catalog',
    items: [
      { href: '/admin/products', label: 'Products', icon: ProductsIcon },
      { href: '/admin/categories', label: 'Categories', icon: CategoriesIcon },
      { href: '/admin/brands', label: 'Brands', icon: BrandsIcon },
      { href: '/admin/inventory', label: 'Inventory', icon: InventoryIcon },
    ],
  },
  {
    label: 'Customers & support',
    items: [
      { href: '/admin/users', label: 'Users', icon: UsersIcon },
      { href: '/admin/reviews', label: 'Reviews', icon: ReviewsIcon },
      { href: '/admin/messages', label: 'Messages', icon: MessagesIcon },
    ],
  },
  {
    label: 'Tools',
    items: [{ href: '/admin/qr', label: 'QR code', icon: QrCodeIcon }],
  },
];

export function AdminNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const archivedView = pathname === '/admin/orders' && searchParams.get('archived') === '1';
  return (
    <div className="card overflow-hidden md:sticky md:top-24">
      <header className="border-b border-line px-5 py-5">
        <Link href="/admin" aria-label="checko.al admin dashboard" className="inline-flex rounded-lg">
          <Logo tone="dark" />
        </Link>
      </header>
      <nav aria-label="Admin" className="flex gap-4 overflow-x-auto p-3 md:block md:space-y-5 md:overflow-visible md:p-4">
        {GROUPS.map((group) => (
          <section key={group.label} className="shrink-0 md:shrink">
            <h2 className="mb-2 hidden px-3 text-xs font-bold uppercase tracking-wider text-neutral-500 md:block">{group.label}</h2>
            <ul className="flex gap-1 md:flex-col">
              {group.items.map((item) => {
                const active = item.archived
                  ? archivedView
                  : item.href === '/admin/orders'
                    ? pathname.startsWith(item.href) && !archivedView
                    : item.exact ? pathname === item.href : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`inline-flex min-h-10 items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors md:w-full ${
                        active ? 'bg-black text-white' : 'text-neutral-700 hover:bg-neutral-100'
                      }`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-neutral-500'}`} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>
    </div>
  );
}
