import { Bot } from 'grammy';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();
const token = process.env.ADMIN_BOT_TOKEN;
const backendUrl =
  process.env.ADMIN_BACKEND_URL ||
  process.env.BACKEND_PUBLIC_URL ||
  'http://localhost:4000';
const adminApiKey = process.env.ADMIN_API_KEY?.trim();
const adminIds = (process.env.ADMIN_IDS || '')
  .split(',')
  .map((id) => id.trim())
  .filter(Boolean);
if (!token || token.includes('PASTE_')) {
  console.error('ADMIN_BOT_TOKEN не указан. Создай админ-бота в @BotFather и вставь токен в .env');
  process.exit(1)}
if (
  !adminApiKey ||
  adminApiKey === 'change-me-super-secret' ||
  adminApiKey.startsWith('CHANGE_')) {
  console.error(
    'ADMIN_API_KEY не указан или содержит небезопасное тестовое значение',);
  process.exit(1)}
if (
  adminIds.length === 0 ||
  adminIds.some((id) => !/^\d+$/.test(id))) {
  console.error(
    'ADMIN_IDS не указан или содержит некорректный Telegram ID');
  process.exit(1)}
const bot = new Bot(token);
const awaitingPriceUserIds = new Set();
const pendingActions = new Map()
const STATUS_LABELS = {
  new: 'Новая',
  work: 'В работе',
  closed: 'Закрыта',
  rejected: 'Отклонена'};
const FIELD_LABELS = {
  title: 'Название',
  complexName: 'ЖК',
  address: 'Адрес',
  rooms: 'Комнат',
  area: 'Площадь',
  floor: 'Этаж',
  totalFloors: 'Всего этажей',
  finishType: 'Отделка',
  description: 'Описание',
  status: 'Статус',
  startPrice: 'Стартовая цена',
  minPrice: 'Минимальная цена',
  priceStep: 'Шаг снижения',
  manualCurrentPrice: 'Текущая ручная цена',
  decreaseIntervalMinutes: 'Интервал снижения, минут'};

function isAdmin(ctx) {
  return adminIds.includes(String(ctx.from?.id));}

async function onlyAdmin(ctx) {
  if (!isAdmin(ctx)) {
    await ctx.reply('Нет доступа к админ-боту.');
    return false}
  return true}

function formatPrice(value) {
  return new Intl.NumberFormat('ru-RU').format(Number(value || 0)) + ' ₽'}

function statusLabel(status) {
  return STATUS_LABELS[status] || status || 'Новая'}

function mainMenuKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '📥 Заявки', callback_data: 'menu:requests' },
        { text: '🏠 Аукцион', callback_data: 'menu:auction' }],
      [
        { text: '🏢 Квартиры', callback_data: 'menu:apartments' },
        { text: '💰 Изменить цену', callback_data: 'menu:price' }],
      [
        { text: '📊 История цены', callback_data: 'menu:history' },
        { text: '🔄 Перезапуск', callback_data: 'menu:restart_confirm' }]]}}

function backToMenuKeyboard() {
  return { inline_keyboard: [[{ text: '⬅️ В главное меню', callback_data: 'menu:main' }]]}}

function auctionKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '💰 Изменить цену', callback_data: 'menu:price' },
        { text: '📊 История цены', callback_data: 'menu:history' }],
      [{ text: '🏢 Квартиры', callback_data: 'menu:apartments' }],
      [{ text: '🔄 Перезапустить аукцион', callback_data: 'menu:restart_confirm' }],
      [{ text: '⬅️ В главное меню', callback_data: 'menu:main' }]]}}

function restartConfirmKeyboard() {
  return {
    inline_keyboard: [
      [{ text: '✅ Да, перезапустить', callback_data: 'auction:restart' }],
      [{ text: '❌ Отмена', callback_data: 'menu:auction' }]]}}

function priceInputKeyboard() {
  return { inline_keyboard: [[{ text: '❌ Отмена', callback_data: 'menu:main' }]]}}

function requestKeyboard(id) {
  return {
    inline_keyboard: [
      [
        { text: 'В работу', callback_data: `request_status:${id}:work` },
        { text: 'Закрыть', callback_data: `request_status:${id}:closed` }],
      [
        { text: 'Отклонить', callback_data: `request_status:${id}:rejected` },
        { text: 'Сделать новой', callback_data: `request_status:${id}:new` }],
      [
        { text: '⬅️ К заявкам', callback_data: 'menu:requests' },
        { text: '🏠 Меню', callback_data: 'menu:main' }]]}}

function requestsKeyboard(items) {
  const buttons = items.slice(0, 10).map((r) => {
    const label = `#${r.id} · ${r.name || 'Без имени'} · ${r.statusLabel || statusLabel(r.status)}`;
    return [{text: label.slice(0, 60), callback_data: `request:open:${r.id}`}]})
  buttons.push([{ text: '⬅️ В главное меню', callback_data: 'menu:main' }]);
  return { inline_keyboard: buttons }}

function apartmentsKeyboard(items) {
  const buttons = items.slice(0, 20).map((item, index) => {
    const title = item.apartment?.title || `Квартира ${index + 1}`;
    const price = item.currentPriceFormatted || formatPrice(item.currentPrice);
    return [{text: `${index + 1}. ${title} · ${price}`.slice(0, 60), callback_data: `apt:open:${item.apartment.id}`}]})
  buttons.push([{ text: '➕ Добавить квартиру', callback_data: 'apt:add' }]);
  buttons.push([{ text: '⬅️ В главное меню', callback_data: 'menu:main' }]);
  return { inline_keyboard: buttons }}

function apartmentKeyboard(id) {
  return {
    inline_keyboard: [
      [
        { text: '✏️ Основные данные', callback_data: `apt:edit:${id}:main` },
        { text: '💰 Цены', callback_data: `apt:edit:${id}:price` }],
      [{ text: '🖼 Фото', callback_data: `apt:photos:${id}` }],
      [
        { text: '🗑 Удалить', callback_data: `apt:delete_confirm:${id}` },
        { text: '⬅️ К квартирам', callback_data: 'menu:apartments' }],
      [{ text: '🏠 Главное меню', callback_data: 'menu:main' }]]};}

function apartmentEditMainKeyboard(id) {
  return {
    inline_keyboard: [
      [
        { text: 'Название', callback_data: `apt:field:${id}:title` },
        { text: 'ЖК', callback_data: `apt:field:${id}:complexName` },
      ],
      [
        { text: 'Адрес', callback_data: `apt:field:${id}:address` },
        { text: 'Описание', callback_data: `apt:field:${id}:description` },
      ],
      [
        { text: 'Комнат', callback_data: `apt:field:${id}:rooms` },
        { text: 'Площадь', callback_data: `apt:field:${id}:area` },
      ],
      [
        { text: 'Этаж', callback_data: `apt:field:${id}:floor` },
        { text: 'Всего этажей', callback_data: `apt:field:${id}:totalFloors` },
      ],
      [{ text: 'Отделка', callback_data: `apt:field:${id}:finishType` }],
      [{ text: '⬅️ Назад', callback_data: `apt:open:${id}` }]]}}

function apartmentEditPriceKeyboard(id) {
  return {
    inline_keyboard: [
      [
        { text: 'Стартовая цена', callback_data: `apt:field:${id}:startPrice` },
        { text: 'Мин. цена', callback_data: `apt:field:${id}:minPrice` },
      ],
      [
        { text: 'Шаг снижения', callback_data: `apt:field:${id}:priceStep` },
        { text: 'Текущая цена', callback_data: `apt:field:${id}:manualCurrentPrice` },
      ],
      [
        { text: 'Интервал, минут', callback_data: `apt:field:${id}:decreaseIntervalMinutes` },
        { text: 'Статус', callback_data: `apt:field:${id}:status` },
      ],
      [{ text: '⬅️ Назад', callback_data: `apt:open:${id}` }]]}}

function apartmentPhotosKeyboard(id, images = []) {
  const buttons = []
  buttons.push([{ text: '➕ Добавить фото ссылками', callback_data: `apt:photos_add:${id}` }])
  images.slice(0, 8).forEach((_, index) => {
    buttons.push([{ text: `Удалить фото №${index + 1}`, callback_data: `apt:imgdel:${id}:${index}` }])})
  if (images.length) {
    buttons.push([{ text: '🧹 Очистить все фото', callback_data: `apt:photos_clear:${id}` }])}
  buttons.push([{ text: '⬅️ Назад', callback_data: `apt:open:${id}` }]);
  return { inline_keyboard: buttons }}

function deleteConfirmKeyboard(id) {
  return {
    inline_keyboard: [
      [{ text: '🗑 Да, удалить квартиру', callback_data: `apt:delete:${id}` }],
      [{ text: '❌ Отмена', callback_data: `apt:open:${id}` }]]}}

function formatRequestMessage(r) {
  const username = r.telegramUser?.username ? `@${r.telegramUser.username}` : 'не указан'
  const telegramId = r.telegramUser?.id ? String(r.telegramUser.id) : 'не указан'
  return [
    `🔥 Заявка #${r.id}`,
    '',
    `Статус: ${r.statusLabel || statusLabel(r.status)}`,
    '',
    `Объект: ${r.apartmentTitle || 'Аукцион недвижимости'}`,
    `Цена: ${r.priceAtMomentFormatted || formatPrice(r.priceAtMoment)}`,
    '',
    `Имя: ${r.name || 'не указано'}`,
    `Телефон: ${r.phone || 'не указан'}`,
    `Telegram: ${username}`,
    `Telegram ID: ${telegramId}`,
    '',
    `Создана: ${r.createdAt || 'не указано'}`,
    r.updatedAt ? `Обновлена: ${r.updatedAt}` : null]
    .filter(Boolean)
    .join('\n')}

function formatAuctionMessage(a) {
  return [
    '🏠 Текущий аукцион',
    '',
    `Объект: ${a.apartment.title}`,
    `ЖК: ${a.apartment.complexName || 'не указан'}`,
    `Адрес: ${a.apartment.address || 'не указан'}`,
    '',
    `Статус: ${a.status}`,
    `Текущая цена: ${formatPrice(a.currentPrice)}`,
    `Стартовая цена: ${formatPrice(a.startPrice)}`,
    `Мин. цена: ${formatPrice(a.minPrice)}`,
    `Шаг снижения: ${formatPrice(a.priceStep)}`,
    `До следующего снижения: ${a.secondsToNextDecrease} сек.`,
  ].join('\n')}

function formatApartmentMessage(a) {
  const apartment = a.apartment;
  const images = apartment.images || []
  return [
    `🏢 ${apartment.title || 'Квартира'}`,
    '',
    `ЖК: ${apartment.complexName || 'не указан'}`,
    `Адрес: ${apartment.address || 'не указан'}`,
    '',
    `Комнат: ${apartment.rooms || 'не указано'}`,
    `Площадь: ${apartment.area || 'не указано'} м²`,
    `Этаж: ${apartment.floor || 'не указано'} из ${apartment.totalFloors || 'не указано'}`,
    `Отделка: ${apartment.finishType || 'не указано'}`,
    `Фото: ${images.length}`,
    '',
    `Текущая цена: ${formatPrice(a.currentPrice)}`,
    `Стартовая цена: ${formatPrice(a.startPrice)}`,
    `Мин. цена: ${formatPrice(a.minPrice)}`,
    `Шаг снижения: ${formatPrice(a.priceStep)}`,
    `Интервал: ${Math.round(Number(a.decreaseIntervalSeconds || 0) / 60)} мин.`,
    `Статус: ${a.status}`,
    '',
    `Описание:`,
    apartment.description || 'Описание не указано',
  ].join('\n')}

function formatPhotosMessage(a) {
  const images = a.apartment.images || [];
  if (!images.length) {
    return `🖼 Фото квартиры «${a.apartment.title}»\n\nФото пока не добавлены.`}
  const rows = images.map((image, index) => `${index + 1}. ${image}`).join('\n');
  return [`🖼 Фото квартиры «${a.apartment.title}»`, '', rows].join('\n')}

function formatHistoryMessage(items) {
  if (!items.length) {
    return 'История цены пока пустая.'}
  const rows = items.slice(0, 10).map((item, index) => {
    const reasonLabel =
      item.reason === 'restart'
        ? 'перезапуск'
        : item.reason === 'manual_admin_update'
          ? 'ручное изменение'
          : item.reason || 'изменение';
    return [`${index + 1}. ${formatPrice(item.price)}`, `${reasonLabel} · ${item.createdAt || 'время не указано'}`].join('\n')});
  return ['📊 История цены', '', ...rows].join('\n\n')}

async function adminFetch(pathname, options = {}) {
  const response = await fetch(`${backendUrl}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-admin-key': adminApiKey,
      ...(options.headers || {})}});
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(json?.error || `Backend error: ${response.status}`)}
  return json}

async function replyOrEdit(ctx, text, options = {}) {
  if (ctx.callbackQuery?.message) {
    try {
      await ctx.editMessageText(text, options);
      return;
    } catch (error) {}}
  await ctx.reply(text, options);}

function clearUserState(ctx) {
  const userId = String(ctx.from?.id);
  awaitingPriceUserIds.delete(userId);
  pendingActions.delete(userId);}

async function showMainMenu(ctx) {
  clearUserState(ctx);
  await replyOrEdit(
    ctx,
    ['⚙️ Админ-меню аукциона', '', 'Выбери действие кнопками ниже.'].join('\n'),
    { reply_markup: mainMenuKeyboard() })}

async function showAuction(ctx) {
  const data = await adminFetch('/api/admin/auction');
  const auction = data.auction
  await replyOrEdit(ctx, formatAuctionMessage(auction), { reply_markup: auctionKeyboard() })}

async function showApartments(ctx) {
  const data = await adminFetch('/api/admin/apartments');
  const items = data.items || data.apartments || [];
  if (!items.length) {
    await replyOrEdit(ctx, 'Квартир пока нет. Добавь первую квартиру.', {
      reply_markup: apartmentsKeyboard([])});
    return}
  const text = items
    .map((item, index) => `${index + 1}. ${item.apartment.title} · ${item.currentPriceFormatted || formatPrice(item.currentPrice)}`)
    .join('\n');
  await replyOrEdit(ctx, `🏢 Квартиры\n\n${text}`, { reply_markup: apartmentsKeyboard(items) });}

async function showApartment(ctx, id) {
  const data = await adminFetch(`/api/admin/apartments/${id}`);
  const apartment = data.apartment;
  await replyOrEdit(ctx, formatApartmentMessage(apartment), { reply_markup: apartmentKeyboard(id) })}

async function showApartmentPhotos(ctx, id) {
  const data = await adminFetch(`/api/admin/apartments/${id}`);
  const apartment = data.apartment;
  await replyOrEdit(ctx, formatPhotosMessage(apartment), {
    reply_markup: apartmentPhotosKeyboard(id, apartment.apartment.images || [])})}

async function showRequests(ctx) {
  const data = await adminFetch('/api/admin/requests');
  const items = data.items || data.requests || [];
  if (items.length === 0) {
    await replyOrEdit(ctx, 'Заявок пока нет.', { reply_markup: backToMenuKeyboard() });
    return}
  const text = items
    .slice(0, 10)
    .map((r) => {
      return [
        `#${r.id} — ${r.statusLabel || statusLabel(r.status)}`,
        `${r.name || 'Без имени'} · ${r.phone || 'без телефона'}`,
        `${r.apartmentTitle || 'объект не указан'} · ${r.priceAtMomentFormatted || formatPrice(r.priceAtMoment)}`,
      ].join('\n')})
    .join('\n\n');
  await replyOrEdit(ctx, `📥 Последние заявки:\n\n${text}`, { reply_markup: requestsKeyboard(items)})}

async function showRequest(ctx, id) {
  const data = await adminFetch(`/api/admin/requests/${id}`);
  const request = data.request;
  await replyOrEdit(ctx, formatRequestMessage(request), { reply_markup: requestKeyboard(request.id)})}

async function showPriceHistory(ctx) {
  const data = await adminFetch('/api/auction/price-history');
  const items = data.items || [];
  await replyOrEdit(ctx, formatHistoryMessage(items), { reply_markup: backToMenuKeyboard()})}

async function askNewPrice(ctx) {
  awaitingPriceUserIds.add(String(ctx.from.id));
  await replyOrEdit(
    ctx,
    [
      '💰 Изменение цены',
      '',
      'Отправь новую цену одним сообщением.',
      '',
      'Пример:',
      '116500000',
      '',
      'Можно написать с пробелами:',
      '116 500 000',
    ].join('\n'),
    { reply_markup: priceInputKeyboard()})}

async function updatePriceFromText(ctx, text) {
  const value = text.replace(/\D/g, '');
  if (!value) {
    await ctx.reply('Не понял цену. Отправь только число, например: 116500000');
    return}
  const data = await adminFetch('/api/admin/update-price', {
    method: 'POST',
    body: JSON.stringify({ price: Number(value) })});
  awaitingPriceUserIds.delete(String(ctx.from.id));
  await ctx.reply(`Цена обновлена: ${formatPrice(data.auction.currentPrice)}`, {
    reply_markup: auctionKeyboard()})}

function splitUrls(text) {
  return String(text || '')
    .split(/[\n,\s]+/)
    .map((x) => x.trim())
    .filter((x) => /^https?:\/\//i.test(x))}

function cleanNumberText(text) {
  return String(text || '').replace(',', '.').replace(/[^0-9.]/g, '')}

function parseApartmentBlock(text) {
  const result = {};
  const lines = String(text || '').split('\n');
  const aliases = {
    'название': 'title',
    'квартира': 'title',
    'жк': 'complexName',
    'комплекс': 'complexName',
    'адрес': 'address',
    'комнат': 'rooms',
    'комнаты': 'rooms',
    'площадь': 'area',
    'этаж': 'floor',
    'всего этажей': 'totalFloors',
    'этажей': 'totalFloors',
    'отделка': 'finishType',
    'описание': 'description',
    'фото': 'images',
    'фотографии': 'images',
    'стартовая цена': 'startPrice',
    'старт': 'startPrice',
    'минимальная цена': 'minPrice',
    'мин цена': 'minPrice',
    'шаг снижения': 'priceStep',
    'шаг': 'priceStep',
    'интервал минут': 'decreaseIntervalMinutes',
    'интервал': 'decreaseIntervalMinutes'};

  for (const line of lines) {
    const separatorIndex = line.indexOf(':');
    if (separatorIndex === -1) continue;
    const key = line.slice(0, separatorIndex).trim().toLowerCase();
    const value = line.slice(separatorIndex + 1).trim();
    const field = aliases[key];
    if (!field) continue;
    if (field === 'images') {
      result.images = splitUrls(value);
    } else {
      result[field] = value}}
  return result}

function createApartmentInstruction() {
  return [
    '➕ Добавление квартиры',
    '',
    'Отправь данные одним сообщением в таком формате:',
    '',
    'Название: Квартира №4',
    'ЖК: Prime Park',
    'Адрес: Москва, примерный адрес',
    'Комнат: 2',
    'Площадь: 65.5',
    'Этаж: 8',
    'Всего этажей: 24',
    'Отделка: White box',
    'Описание: Краткое описание квартиры',
    'Фото: https://site.ru/1.jpg, https://site.ru/2.jpg',
    'Стартовая цена: 95000000',
    'Минимальная цена: 87000000',
    'Шаг снижения: 100000',
    'Интервал минут: 5',
    '',
    'Минимально достаточно строки Название, остальные поля можно потом отредактировать кнопками.',
  ].join('\n')}

async function handlePendingAction(ctx, text) {
  const userId = String(ctx.from?.id);
  const action = pendingActions.get(userId);
  if (!action) return false;
  if (!(await onlyAdmin(ctx))) return true;
  try {
    if (action.type === 'createApartment') {
      const payload = parseApartmentBlock(text);
      if (!payload.title) {
        payload.title = text.trim().split('\n')[0]?.trim()}
      if (!payload.title) {
        await ctx.reply('Не вижу название квартиры. Отправь хотя бы: Название: Квартира №4');
        return true}
      const result = await adminFetch('/api/admin/apartments', {
        method: 'POST',
        body: JSON.stringify(payload)});
      pendingActions.delete(userId);
      await ctx.reply(`✅ Квартира добавлена:\n${formatApartmentMessage(result.apartment)}`, {
        reply_markup: apartmentKeyboard(result.apartment.apartment.id)});
      return true}
    if (action.type === 'field') {
      const payload = {};
      if (action.field === 'decreaseIntervalMinutes') {
        payload[action.field] = Number(cleanNumberText(text));
      } else if (['rooms', 'area', 'floor', 'totalFloors', 'startPrice', 'minPrice', 'priceStep', 'manualCurrentPrice'].includes(action.field)) {
        payload[action.field] = cleanNumberText(text);
      } else {
        payload[action.field] = text.trim()}
      const result = await adminFetch(`/api/admin/apartments/${action.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)});
      pendingActions.delete(userId);
      await ctx.reply(`✅ Поле обновлено: ${FIELD_LABELS[action.field] || action.field}\n\n${formatApartmentMessage(result.apartment)}`, {
        reply_markup: apartmentKeyboard(action.id)});
      return true}
    if (action.type === 'addImages') {
      const images = splitUrls(text);
      if (!images.length) {
        await ctx.reply('Не вижу ссылок на фото. Отправь одну или несколько ссылок, каждая должна начинаться с http или https.');
        return true}
      const result = await adminFetch(`/api/admin/apartments/${action.id}/images`, {
        method: 'POST',
        body: JSON.stringify({ images })});
      pendingActions.delete(userId);
      await ctx.reply(`✅ Добавлено фото: ${images.length}. Всего фото: ${result.apartment.apartment.images.length}`, {
        reply_markup: apartmentPhotosKeyboard(action.id, result.apartment.apartment.images || []),
      });
      return true;
    }
  } catch (error) {
    await ctx.reply(`Ошибка: ${error.message}`);
    return true}
  return false}

bot.api.setMyCommands([
  { command: 'start', description: 'Админ-меню' },
  { command: 'id', description: 'Узнать свой Telegram ID' },
  { command: 'apartments', description: 'Квартиры' },
  { command: 'auction', description: 'Текущий аукцион' },
  { command: 'requests', description: 'Последние заявки' },
  { command: 'request', description: 'Открыть заявку: /request 1' },
  { command: 'status', description: 'Статус заявки: /status 1 work' },
  { command: 'price', description: 'Изменить цену: /price 116500000' }]);

bot.on('message:text', async (ctx, next) => {
  const userId = String(ctx.from?.id);
  const text = ctx.message.text.trim();
  if (text.startsWith('/')) {
    pendingActions.delete(userId);
    awaitingPriceUserIds.delete(userId);
    return next()}
  if (await handlePendingAction(ctx, text)) return;
  if (!awaitingPriceUserIds.has(userId)) {
    return next()}
  if (!(await onlyAdmin(ctx))) return;
  try {
    await updatePriceFromText(ctx, text);
  } catch (error) {
    await ctx.reply(`Ошибка: ${error.message}`)}});
bot.command('start', async (ctx) => {
  if (!(await onlyAdmin(ctx))) return;
  await showMainMenu(ctx)});
bot.command('id', async (ctx) => {
  await ctx.reply(`Ваш Telegram ID: ${ctx.from.id}`)});
bot.command('apartments', async (ctx) => {
  if (!(await onlyAdmin(ctx))) return;
  try {
    await showApartments(ctx);
  } catch (error) {
    await ctx.reply(`Ошибка: ${error.message}`)}});

bot.command('auction', async (ctx) => {
  if (!(await onlyAdmin(ctx))) return;
  try {
    await showAuction(ctx);
  } catch (error) {
    await ctx.reply(`Ошибка: ${error.message}`)}});

bot.command('requests', async (ctx) => {
  if (!(await onlyAdmin(ctx))) return;
  try {
    await showRequests(ctx);
  } catch (error) {
    await ctx.reply(`Ошибка: ${error.message}`);
  }})

bot.command('request', async (ctx) => {
  if (!(await onlyAdmin(ctx))) return;
  const id = Number(ctx.message.text.split(' ')[1]);
  if (!id) {
    await ctx.reply('Укажи номер заявки. Пример: /request 1');
    return}
  try {
    await showRequest(ctx, id);
  } catch (error) {
    await ctx.reply(`Ошибка: ${error.message}`)}});

bot.command('status', async (ctx) => {
  if (!(await onlyAdmin(ctx))) return;
  const parts = ctx.message.text.split(' ').filter(Boolean);
  const id = Number(parts[1]);
  const status = parts[2];
  if (!id || !status) {
    await ctx.reply(
      ['Формат:', '/status 1 work', '', 'Статусы:', 'new — новая', 'work — в работе', 'closed — закрыта', 'rejected — отклонена'].join('\n'),
    );
    return}

  try {
    const data = await adminFetch(`/api/admin/requests/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });

    const request = data.request;
    await ctx.reply(`Статус обновлён: заявка #${request.id} → ${request.statusLabel || statusLabel(request.status)}`);
  } catch (error) {
    await ctx.reply(`Ошибка: ${error.message}`)}});
bot.command('price', async (ctx) => {
  if (!(await onlyAdmin(ctx))) return;
  const value = ctx.message.text.split(' ').slice(1).join('').replace(/\D/g, '');
  if (!value) {
    await askNewPrice(ctx);
    return}
  try {
    await updatePriceFromText(ctx, value);
  } catch (error) {
    await ctx.reply(`Ошибка: ${error.message}`);
  }});
bot.on('callback_query:data', async (ctx) => {
  if (!isAdmin(ctx)) {
    await ctx.answerCallbackQuery({ text: 'Нет доступа' });
    return}
  const data = ctx.callbackQuery.data || '';
  const userId = String(ctx.from?.id);
  try {
    if (data !== 'menu:price') {
      awaitingPriceUserIds.delete(userId)}
    if (!data.startsWith('apt:')) {
      pendingActions.delete(userId)}
    if (data === 'menu:main') {
      await ctx.answerCallbackQuery();
      await showMainMenu(ctx);
      return}
    if (data === 'menu:auction') {
      await ctx.answerCallbackQuery();
      await showAuction(ctx);
      return}
    if (data === 'menu:apartments' || data === 'menu:object') {
      await ctx.answerCallbackQuery();
      await showApartments(ctx);
      return}
    if (data === 'menu:requests') {
      await ctx.answerCallbackQuery();
      await showRequests(ctx);
      return}
    if (data === 'menu:history') {
      await ctx.answerCallbackQuery();
      await showPriceHistory(ctx);
      return}
    if (data === 'menu:price') {
      await ctx.answerCallbackQuery();
      await askNewPrice(ctx);
      return}
    if (data === 'menu:restart_confirm') {
      await ctx.answerCallbackQuery();
      await replyOrEdit(
        ctx,
        ['🔄 Перезапуск аукциона', '', 'После перезапуска:', '— таймер начнётся заново', '— ручная цена сбросится', '— цена вернётся к стартовой', '', 'Подтвердить перезапуск?'].join('\n'),
        { reply_markup: restartConfirmKeyboard() });
      return}
    if (data === 'auction:restart') {
      await ctx.answerCallbackQuery({ text: 'Перезапускаю...' });
      const result = await adminFetch('/api/admin/restart-auction', {
        method: 'POST',
        body: JSON.stringify({})});
      await replyOrEdit(ctx, ['✅ Аукцион перезапущен', '', `Текущая цена: ${formatPrice(result.auction.currentPrice)}`].join('\n'), {
        reply_markup: auctionKeyboard()});
      return}
    if (data === 'apt:add') {
      await ctx.answerCallbackQuery();
      pendingActions.set(userId, { type: 'createApartment' });
      await replyOrEdit(ctx, createApartmentInstruction(), {
        reply_markup: backToMenuKeyboard(),
      });
      return;}
    const openApartmentMatch = data.match(/^apt:open:(.+)$/);
    if (openApartmentMatch) {
      await ctx.answerCallbackQuery();
      await showApartment(ctx, openApartmentMatch[1]);
      return}
    const editApartmentMatch = data.match(/^apt:edit:(.+):(main|price)$/);
    if (editApartmentMatch) {
      await ctx.answerCallbackQuery();
      const id = editApartmentMatch[1];
      const mode = editApartmentMatch[2];
      await replyOrEdit(ctx, mode === 'main' ? '✏️ Что изменить в квартире?' : '💰 Что изменить в ценах/аукционе?', {
        reply_markup: mode === 'main' ? apartmentEditMainKeyboard(id) : apartmentEditPriceKeyboard(id)});
      return}
    const fieldMatch = data.match(/^apt:field:(.+):([A-Za-z]+)$/);
    if (fieldMatch) {
      await ctx.answerCallbackQuery();
      const id = fieldMatch[1];
      const field = fieldMatch[2];
      pendingActions.set(userId, { type: 'field', id, field });
      await replyOrEdit(
        ctx,
        [`✏️ Редактирование поля: ${FIELD_LABELS[field] || field}`, '', 'Отправь новое значение одним сообщением.', field === 'manualCurrentPrice' ? 'Чтобы сбросить ручную цену, отправь пустой текст нельзя — отправь 0, а потом перезапусти аукцион при необходимости.' : null].filter(Boolean).join('\n'),
        { reply_markup: apartmentKeyboard(id) });
      return}
    const photosMatch = data.match(/^apt:photos:(.+)$/);
    if (photosMatch) {
      await ctx.answerCallbackQuery();
      await showApartmentPhotos(ctx, photosMatch[1]);
      return}
    const photosAddMatch = data.match(/^apt:photos_add:(.+)$/);
    if (photosAddMatch) {
      await ctx.answerCallbackQuery();
      const id = photosAddMatch[1];
      pendingActions.set(userId, { type: 'addImages', id });
      await replyOrEdit(ctx, ['➕ Добавление фото', '', 'Отправь одну или несколько ссылок на фото.', 'Можно через пробел, запятую или каждую с новой строки.'].join('\n'), {
        reply_markup: apartmentPhotosKeyboard(id, [])});
      return}
    const imageDeleteMatch = data.match(/^apt:imgdel:(.+):(\d+)$/);
    if (imageDeleteMatch) {
      await ctx.answerCallbackQuery({ text: 'Удаляю фото...' });
      const id = imageDeleteMatch[1];
      const index = Number(imageDeleteMatch[2]);
      const result = await adminFetch(`/api/admin/apartments/${id}/images/${index}`, { method: 'DELETE' });
      await replyOrEdit(ctx, `✅ Фото №${index + 1} удалено.`, {
        reply_markup: apartmentPhotosKeyboard(id, result.apartment.apartment.images || [])});
      return}
    const photosClearMatch = data.match(/^apt:photos_clear:(.+)$/);
    if (photosClearMatch) {
      await ctx.answerCallbackQuery({ text: 'Очищаю фото...' });
      const id = photosClearMatch[1];
      const result = await adminFetch(`/api/admin/apartments/${id}/images`, { method: 'DELETE' });
      await replyOrEdit(ctx, '✅ Все фото удалены.', {
        reply_markup: apartmentPhotosKeyboard(id, result.apartment.apartment.images || [])});
      return}
    const deleteConfirmMatch = data.match(/^apt:delete_confirm:(.+)$/);
    if (deleteConfirmMatch) {
      await ctx.answerCallbackQuery();
      const id = deleteConfirmMatch[1];
      await replyOrEdit(ctx, '🗑 Точно удалить квартиру? Удалятся также её аукцион, заявки и история цены.', {
        reply_markup: deleteConfirmKeyboard(id)});
      return}
    const deleteMatch = data.match(/^apt:delete:(.+)$/);
    if (deleteMatch) {
      await ctx.answerCallbackQuery({ text: 'Удаляю...' });
      const id = deleteMatch[1];
      await adminFetch(`/api/admin/apartments/${id}`, { method: 'DELETE' });
      await replyOrEdit(ctx, '✅ Квартира удалена.', { reply_markup: backToMenuKeyboard() });
      return}
    const openRequestMatch = data.match(/^request:open:(\d+)$/);
    if (openRequestMatch) {
      await ctx.answerCallbackQuery();
      await showRequest(ctx, Number(openRequestMatch[1]));
      return}
    const statusMatch = data.match(/^request_status:(\d+):(new|work|closed|rejected)$/);
    if (statusMatch) {
      const id = Number(statusMatch[1]);
      const status = statusMatch[2];
      const result = await adminFetch(`/api/admin/requests/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })});
      const request = result.request;
      await ctx.answerCallbackQuery({ text: `Статус: ${request.statusLabel || statusLabel(request.status)}` });
      await replyOrEdit(ctx, formatRequestMessage(request), { reply_markup: requestKeyboard(request.id) });
      return}
    await ctx.answerCallbackQuery({ text: 'Неизвестная кнопка' });
  } catch (error) {
    await ctx.answerCallbackQuery({ text: 'Ошибка' }).catch(() => {});
    await ctx.reply(`Ошибка: ${error.message}`)}});
bot.catch((err) => {
  console.error('Admin bot error:', err)})
bot.start();
console.log('Admin bot started')
console.log('Backend URL:', backendUrl)

