import Image from 'next/image';

export function ProductImage({ src, alt, size = 400, priority = false, className = '', sizes = '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw' }: {
  src: string | null; alt: string; size?: number; priority?: boolean; className?: string; sizes?: string;
}) {
  return (
    <Image
      src={src || '/placeholder.svg'}
      alt={alt}
      width={size}
      height={size}
      priority={priority}
      loading={priority ? 'eager' : 'lazy'}
      sizes={sizes}
      quality={75}
      className={`aspect-square h-auto w-full bg-neutral-100 object-contain p-2 ${className}`}
    />
  );
}
