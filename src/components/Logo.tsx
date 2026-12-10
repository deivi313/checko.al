import { SITE_NAME } from '@/lib/seo';

/**
 * DEFAULT LOGO (placeholder). When your real logo is ready, replace the contents of this component, e.g.:
 *   import Image from 'next/image';
 *   return <Image src="/logo.svg" alt={SITE_NAME} width={140} height={36} priority />;
 * and put the file in /public. Every place that shows the logo (navbar, footer) uses this one component.
 */
export function Logo({ tone = 'light', className = '' }: { tone?: 'light' | 'dark'; className?: string }) {
  const [name, ...tld] = SITE_NAME.split('.');
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" className="shrink-0">
        <rect width="34" height="34" rx="9" fill="#FF6B5A" />
        <path d="M9.5 17.5l5 5 10-11" fill="none" stroke="#0A2F46" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={`text-xl font-extrabold tracking-tight ${tone === 'light' ? 'text-white' : 'text-brand'}`}>
        {name}{tld.length > 0 && <span className="text-accent">.{tld.join('.')}</span>}
      </span>
    </span>
  );
}
