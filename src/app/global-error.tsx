'use client';

// Last-resort boundary (replaces the root layout when even the layout crashes).
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', display: 'grid', placeItems: 'center', minHeight: '100vh', margin: 0, textAlign: 'center' }}>
        <div>
          <h1>Something went wrong</h1>
          <p>Please try again in a moment.</p>
          <button onClick={reset} style={{ background: '#000', color: '#fff', border: 0, padding: '10px 18px', cursor: 'pointer' }}>Try again</button>
        </div>
      </body>
    </html>
  );
}
