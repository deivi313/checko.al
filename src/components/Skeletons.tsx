export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card">
          <div className="skeleton aspect-square w-full" />
          <div className="space-y-2 p-3"><div className="skeleton h-3 w-1/3" /><div className="skeleton h-4 w-full" /><div className="skeleton h-5 w-1/2" /><div className="skeleton h-8 w-full" /></div>
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-8 w-1/3" />
      <div className="skeleton h-40 w-full" />
      <ProductGridSkeleton count={4} />
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-8 w-48" />
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton h-10 w-full" />)}
    </div>
  );
}
