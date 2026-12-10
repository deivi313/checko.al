import 'server-only';
import { Sequelize } from 'sequelize';
import mysql2 from 'mysql2';
import { env } from '@/lib/env';

// Keep one pool per Node process (also survives hot reloads in development).
const g = globalThis as unknown as { __sequelize?: Sequelize };

export function getSequelize(): Sequelize {
  if (!g.__sequelize) {
    const e = env();
    g.__sequelize = new Sequelize(e.DB_NAME, e.DB_USER, e.DB_PASSWORD, {
      host: e.DB_HOST,
      port: e.DB_PORT,
      dialect: 'mysql',
      dialectModule: mysql2, // explicit import so the bundler/runtime always finds the driver
      timezone: '+00:00', // everything is stored and compared in UTC
      logging: false,
      pool: { max: 10, min: 0, acquire: 30_000, idle: 10_000 },
      dialectOptions: {
        charset: 'utf8mb4',
        connectTimeout: 10_000,
        ...(e.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: true } } : {}),
      },
      define: { underscored: true, freezeTableName: true },
    });
  }
  return g.__sequelize;
}
