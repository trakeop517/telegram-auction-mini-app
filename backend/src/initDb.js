import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query, testPostgresConnection } from './postgres.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();
async function initDb() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL не указан в .env')}
  await testPostgresConnection();
  await query(`
    CREATE TABLE IF NOT EXISTS apartments (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      complex_name TEXT,
      description TEXT,
      rooms INTEGER,
      area NUMERIC,
      floor INTEGER,
      total_floors INTEGER,
      images JSONB DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ DEFAULT NOW());
  `);
  await query(`
    ALTER TABLE apartments
    ADD COLUMN IF NOT EXISTS address TEXT;
  `);

  await query(`
    ALTER TABLE apartments
    ADD COLUMN IF NOT EXISTS finish_type TEXT;
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS auctions (
      id TEXT PRIMARY KEY,
      apartment_id TEXT REFERENCES apartments(id),
      status TEXT DEFAULT 'active',
      start_price BIGINT NOT NULL,
      min_price BIGINT NOT NULL,
      price_step BIGINT NOT NULL,
      decrease_interval_seconds INTEGER NOT NULL,
      started_at BIGINT NOT NULL,
      manual_current_price BIGINT,
      updated_at BIGINT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS purchase_requests (
      id BIGSERIAL PRIMARY KEY,
      auction_id TEXT,
      apartment_title TEXT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      telegram_user JSONB,
      price_at_moment BIGINT NOT NULL,
      status TEXT DEFAULT 'new',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ
    );
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS price_history (
      id BIGSERIAL PRIMARY KEY,
      auction_id TEXT,
      price BIGINT NOT NULL,
      reason TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  console.log('PostgreSQL подключён.');
  console.log('Таблицы созданы или уже существуют.');}
initDb()
  .then(() => {
    process.exit(0)})
  .catch((error) => {
    console.error('Ошибка инициализации PostgreSQL:');
    console.error(error);
    process.exit(1)});