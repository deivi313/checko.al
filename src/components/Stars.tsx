export function Stars({ rating, size = 'text-base' }: { rating: number; size?: string }) {
  const full = Math.round(rating);
  return (
    <span className={size} role="img" aria-label={`${rating.toFixed(1)} / 5`}>
      {'★'.repeat(full)}<span className="text-neutral-300">{'★'.repeat(5 - full)}</span>
    </span>
  );
}
