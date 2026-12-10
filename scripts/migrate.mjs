// Minimal SQL migration runner: applies db/migrations/*.sql in filename order, once each.
import fs from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';

const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, DB_SSL } = process.env;
if (!DB_HOST || !DB_NAME || !DB_USER) {
  console.error('Missing DB_HOST / DB_NAME / DB_USER. Create .env.local from .env.example first.');
  process.exit(1);
}

const conn = await mysql.createConnection({
  host: DB_HOST,
  port: Number(DB_PORT ?? 3306),
  user: DB_USER,
  password: DB_PASSWORD ?? '',
  database: DB_NAME,
  multipleStatements: true,
  charset: 'utf8mb4',
  timezone: 'Z',
  ssl: DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
});

try {
  await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(190) NOT NULL PRIMARY KEY,
    applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`);
  const [rows] = await conn.query('SELECT name FROM schema_migrations');
  const done = new Set(rows.map((r) => r.name));
  const dir = path.join(process.cwd(), 'db', 'migrations');
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  let applied = 0;
  for (const file of files) {
    if (done.has(file)) continue;
    console.log('Applying', file);
    await conn.query(await fs.readFile(path.join(dir, file), 'utf8'));
    await conn.query('INSERT INTO schema_migrations (name) VALUES (?)', [file]);
    applied++;
  }
  console.log(applied ? `Applied ${applied} migration(s).` : 'Database already up to date.');
} finally {
  await conn.end();
}
