import { NextResponse } from 'next/server';
import { routing } from '@/i18n/routing';
import { searchSuggestions } from '@/lib/services/catalog';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = url.searchParams.get('q')?.trim() ?? '';
  const locale = routing.locales.find((supported) => supported === url.searchParams.get('locale'));
  if (!locale) return NextResponse.json({ error: 'invalid_locale' }, { status: 400 });
  if (query.length < 2) return NextResponse.json({ products: [], brands: [], categories: [] }, { headers: { 'Cache-Control': 'no-store' } });

  const suggestions = await searchSuggestions(query, locale);
  return NextResponse.json(suggestions, { headers: { 'Cache-Control': 'no-store' } });
}
