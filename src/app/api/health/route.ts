import { NextResponse } from 'next/server';
import { getSequelize } from '@/lib/db';

export const dynamic = 'force-dynamic';

// For uptime monitors / load balancers. Reveals nothing beyond up/down.
export async function GET() {
  try {
    await getSequelize().query('SELECT 1');
    return NextResponse.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ status: 'down' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
