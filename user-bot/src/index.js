import { Bot, InlineKeyboard } from 'grammy';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();
const token = process.env.USER_BOT_TOKEN;
const miniAppUrl = process.env.MINI_APP_URL || 'http://localhost:5173';
const managerUrl = process.env.MANAGER_URL || 'https://t.me/your_manager_username';

if (!token || token.includes('PASTE_')) {
  console.error('USER_BOT_TOKEN не указан. Создай бота в @BotFather и вставь токен в .env');
  process.exit(1);}

const bot = new Bot(token);

bot.api.setMyCommands([
  { command: 'start', description: 'Запустить бота' },
  { command: 'auction', description: 'Открыть текущий аукцион' },
  { command: 'help', description: 'Помощь' },]);

function mainKeyboard() {
  return new InlineKeyboard()
    .webApp('🏠 Открыть аукцион', miniAppUrl)
    .row()
    .url('💬 Связаться с менеджером', managerUrl)
    .row()
    .text('🆔 Мой Telegram ID', 'my_id');}

bot.command('start', async (ctx) => {
  await ctx.reply(
    [
      'Здравствуйте! Это демо-бот аукциона недвижимости.',
      '',
      'Нажмите кнопку ниже, чтобы открыть Mini App с текущим аукционом.',
    ].join('\n'),
    { reply_markup: mainKeyboard() },);});

bot.command('auction', async (ctx) => {
  await ctx.reply('Откройте текущий аукцион:', { reply_markup: mainKeyboard() });});

bot.command('help', async (ctx) => {
  await ctx.reply(
    ['Команды:',
      '/start — главное меню',
      '/auction — открыть аукцион',
      '',
      'Если кнопка Mini App не открывается внутри Telegram, проверьте, что MINI_APP_URL — это HTTPS-ссылка.',].join('\n'),);});

bot.callbackQuery('my_id', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply(`Ваш Telegram ID: ${ctx.from.id}`);});

bot.catch((err) => {
  console.error('User bot error:', err);});
bot.start();
console.log('User bot started');
console.log('Mini App URL:', miniAppUrl);
