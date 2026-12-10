export function slugify(input: string): string {
  const s = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strips accents: ë→e, ç→c, ä→a ...
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
  return s || 'item';
}

/** "12-jack-daniels-70cl" -> { id: 12, slug: "jack-daniels-70cl" }. Only the id is trusted. */
export function parseIdSlug(value: string): { id: number; slug: string } | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }
  const m = /^(\d{1,12})(?:-(.*))?$/.exec(decoded);
  if (!m) return null;
  const id = Number(m[1]);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return { id, slug: m[2] ?? '' };
}

export const idSlug = (id: number, slug: string) => `${id}-${slug}`;
