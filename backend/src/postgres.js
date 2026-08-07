import pg from 'pg';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();
if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL не указан в .env');}
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL});
export async function query(text, params = []) {
  const result = await pool.query(text, params);
  return result}
export async function testPostgresConnection() {
  const result = await query('SELECT NOW() as now');
  return result.rows[0]}