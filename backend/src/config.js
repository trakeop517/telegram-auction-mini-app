import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();
const adminApiKey = process.env.ADMIN_API_KEY?.trim();
if (
  !adminApiKey ||
  adminApiKey === 'change-me-super-secret' ||
  adminApiKey.startsWith('CHANGE_')) {
  throw new Error(
    'ADMIN_API_KEY не указан или содержит небезопасное тестовое значение');}
export const config = {
  port: Number(process.env.PORT || process.env.BACKEND_PORT || 4000),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  adminApiKey,
  adminBotToken: process.env.ADMIN_BOT_TOKEN || '',
  adminChatId: process.env.ADMIN_CHAT_ID || ''};