import 'server-only';
import crypto from 'node:crypto';
import { QueryTypes } from 'sequelize';
import { getSequelize } from '@/lib/db';
import { env } from '@/lib/env';

/**
 * Client IP for rate limiting. Headers are only trusted when TRUST_PROXY=true
 * (i.e. you run behind a reverse proxy that sets them); otherwise they are attacker-controlled.
 */
export function getClientIp(h: Headers): string {
  if (env().TRUST_PROXY === 'true') {
    const real = h.get('x-real-ip');
    if (real) return real.trim().slice(0, 45);
    const xff = h.get('x-forwarded-for');
    if (xff) return xff.split(',').at(-1)!.trim().slice(0, 45); // last hop = the one our proxy appended
  }
  return 'unknown';
}

export type RateLimitResult = { ok: boolean; retryAfterSec: number };

/**
 * Fixed-window limiter stored in MySQL, so limits are shared by every server instance.
 * One atomic UPSERT per call; the key is hashed (no emails/IPs stored in clear).
 */
export async function rateLimit(
  bucket: string,
  identity: string,
  opts: { limit: number; windowSec: number },
): Promise<RateLimitResult> {
  const sq = getSequelize();
  const key = `${bucket}:${crypto.createHash('sha256').update(identity).digest('hex').slice(0, 40)}`;

  await sq.query(
    `INSERT INTO rate_limits (bucket_key, hits, reset_at)
     VALUES (?, 1, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? SECOND))
     ON DUPLICATE KEY UPDATE
       hits     = IF(reset_at <= UTC_TIMESTAMP(), 1, hits + 1),
       reset_at = IF(reset_at <= UTC_TIMESTAMP(), DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? SECOND), reset_at)`,
    { replacements: [key, opts.windowSec, opts.windowSec] },
  );
  const rows = await sq.query<{ hits: number; wait: number }>(
    `SELECT hits, GREATEST(TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), reset_at), 1) AS wait FROM rate_limits WHERE bucket_key = ?`,
    { replacements: [key], type: QueryTypes.SELECT },
  );

  if (Math.random() < 0.01) void cleanup(); // opportunistic housekeeping, never blocks the request
  const row = rows[0];
  return { ok: !row || Number(row.hits) <= opts.limit, retryAfterSec: Number(row?.wait ?? 1) };
}

async function cleanup() {
  try {
    const sq = getSequelize();
    await sq.query(`DELETE FROM rate_limits WHERE reset_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)`);
    await sq.query(`DELETE FROM sessions WHERE expires_at < UTC_TIMESTAMP()`);
    await sq.query(`DELETE FROM password_reset_tokens WHERE expires_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)`);
    await sq.query(`DELETE FROM contact_verifications WHERE expires_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)`);
  } catch (e) {
    console.error('[cleanup] failed', e);
  }
}

/**
 * Per-IP limit. If the IP cannot be determined (TRUST_PROXY=false), every visitor would share ONE bucket and a single
 * attacker could lock everybody out, so the limit is relaxed 20x and the per-account limits do the real work.
 */
export function ipRateLimit(bucket: string, ip: string, opts: { limit: number; windowSec: number }) {
  return rateLimit(bucket, ip, ip === 'unknown' ? { ...opts, limit: opts.limit * 20 } : opts);
}
