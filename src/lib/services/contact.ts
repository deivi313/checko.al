import 'server-only';
import crypto from 'node:crypto';
import { QueryTypes, type Transaction } from 'sequelize';
import { getSequelize } from '@/lib/db';
import { getModels } from '@/lib/db/models';

const CONTACT_MESSAGE_LIMIT = 2;

function emailLockKey(email: string) {
  return `contact-message:${crypto.createHash('sha256').update(email).digest('hex')}`;
}

async function lockContactEmail(email: string, transaction: Transaction) {
  const sequelize = getSequelize();
  const key = emailLockKey(email);
  await sequelize.query(
    `INSERT INTO rate_limits (bucket_key, hits, reset_at)
     VALUES (:key, 0, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY))
     ON DUPLICATE KEY UPDATE reset_at = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY)`,
    { replacements: { key }, transaction },
  );
  await sequelize.query(
    'SELECT bucket_key FROM rate_limits WHERE bucket_key = :key FOR UPDATE',
    { replacements: { key }, type: QueryTypes.SELECT, transaction },
  );
}

/** Saves a contact message and limits each email address to two messages per rolling day. */
export async function createContactMessage(input: {
  name: string;
  email: string;
  message: string;
  ip: string | null;
}): Promise<boolean> {
  const sequelize = getSequelize();
  const email = input.email.trim().toLowerCase();

  return sequelize.transaction(async (transaction) => {
    await lockContactEmail(email, transaction);

    const [row] = await sequelize.query<{ messageCount: number }>(
      `SELECT COUNT(*) AS messageCount FROM contact_messages
       WHERE email = :email AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)`,
      { replacements: { email }, type: QueryTypes.SELECT, transaction },
    );
    if (Number(row?.messageCount ?? 0) >= CONTACT_MESSAGE_LIMIT) return false;

    await getModels().ContactMessage.create({
      ...input,
      email,
    }, { transaction });
    return true;
  });
}
