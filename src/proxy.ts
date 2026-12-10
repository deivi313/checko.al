import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { SESSION_COOKIE, verifySessionToken } from './lib/auth/token';
import { UNSAFE_METHODS, isSameOrigin } from './lib/security/origin';

/**
 * Next.js 16 "proxy" (formerly middleware). It is the FIRST layer only:
 *   1. CSRF: state-changing /api requests must come from our own origin.
 *   2. Admin gate: the signed session cookie must be valid AND carry role=admin (cheap, no DB).
 *   3. Language: first visit to "/" defaults to Albanian, then next-intl handles /en /sq /it routing.
 * The REAL authorization runs on the server: admin layout/pages call requireAdmin() and every admin Server Action
 * re-reads the user's role from MySQL. Never rely on this file alone.
 */
const handleI18nRouting = createMiddleware(routing);

const LOCALE_PREFIX = /^\/(en|sq|it)(?=\/|$)/;
const ADMIN_PATH = /^(?:\/(?:en|sq|it))?\/admin(?:\/|$)/;

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1) API routes: CSRF origin check on unsafe methods
  if (pathname.startsWith('/api/')) {
    if (UNSAFE_METHODS.has(request.method) && !isSameOrigin(request.headers)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    return NextResponse.next();
  }

  const locale = LOCALE_PREFIX.exec(pathname)?.[1] ?? routing.defaultLocale;

  // 2) Admin area
  if (ADMIN_PATH.test(pathname)) {
    const claims = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
    if (!claims) {
      const login = new URL(`/${locale}/login`, request.url);
      login.searchParams.set('next', pathname.replace(LOCALE_PREFIX, '') || '/admin');
      return NextResponse.redirect(login);
    }
    if (claims.role !== 'admin') {
      // Signed in but not an admin: behave as if the page does not exist.
      return NextResponse.rewrite(new URL(`/${locale}/not-found`, request.url));
    }
    const response = handleI18nRouting(request);
    response.headers.set('Cache-Control', 'private, no-store');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return response;
  }

  // First visit to the bare domain defaults to Albanian; next-intl remembers later selections.
  if (pathname === '/' && !request.cookies.has('NEXT_LOCALE')) {
    return NextResponse.redirect(new URL(`/${routing.defaultLocale}`, request.url));
  }

  return handleI18nRouting(request);
}

export const config = {
  // Everything except Next internals and files with an extension (sitemap.xml, robots.txt, sw.js, icons ...)
  matcher: ['/((?!_next|_vercel|.*\\..*).*)'],
};
