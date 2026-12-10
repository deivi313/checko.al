'use server';

import { getModels } from '@/lib/db/models';
import { getCurrentUser } from '@/lib/auth/dal';
import { rateLimit } from '@/lib/security/rate-limit';
import { reviewSchema } from '@/lib/validation/schemas';
import { parseForm, type FormState } from '@/lib/form';

/** One review per user: submitting again edits the existing one. Optional feature, never required for anything. */
export async function submitReviewAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: 'login_required' };
  const limited = await rateLimit('review', String(user.id), { limit: 5, windowSec: 3600 });
  if (!limited.ok) return { error: 'rate_limited' };

  const parsed = parseForm(reviewSchema, fd);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };

  const { Review } = getModels();
  const existing = await Review.findOne({ where: { userId: user.id } });
  if (existing) await existing.update(parsed.data);
  else await Review.create({ userId: user.id, ...parsed.data });
  return { ok: true };
}
