// Signed session token helpers. Deliberately free of DB / 'server-only' imports so proxy.ts can use them.
import { SignJWT, jwtVerify } from 'jose';

// "__Host-" prefix: browser only accepts it with Secure + Path=/ + no Domain => cannot be overwritten by subdomains.
export const SESSION_COOKIE = process.env.NODE_ENV === 'production' ? '__Host-session' : 'session';
export const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7; // 7 days

export type Role = 'user' | 'admin';
export type SessionClaims = { sid: string; uid: number; role: Role };

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be set and at least 32 characters long');
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(claims: SessionClaims): Promise<string> {
  return new SignJWT({ sid: claims.sid, uid: claims.uid, role: claims.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setIssuer('shop')
    .setAudience('shop')
    .setExpirationTime(`${SESSION_MAX_AGE_SEC}s`)
    .sign(secretKey());
}

/** Verifies signature + expiry only. This is an *optimistic* check: the DB is still the source of truth. */
export async function verifySessionToken(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ['HS256'], issuer: 'shop', audience: 'shop' });
    const { sid, uid, role } = payload as Record<string, unknown>;
    if (typeof sid !== 'string' || typeof uid !== 'number' || (role !== 'user' && role !== 'admin')) return null;
    return { sid, uid, role };
  } catch {
    return null;
  }
}
