import { query } from './postgres.js';

export function formatPrice(value) {
  return new Intl.NumberFormat('ru-RU').format(Number(value || 0)) + ' ₽';}
function normalizeImages(images) {
  if (Array.isArray(images)) return images.filter(Boolean).map(String);
  if (typeof images === 'string') {
    try {
      const parsed = JSON.parse(images);
      return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
    } catch {
      return images
        .split(/[\n,\s]+/)
        .map((x) => x.trim())
        .filter(Boolean)}}
  return []}

function mapAuctionRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    apartment: {
      id: row.apartment_id,
      title: row.apartment_title,
      complexName: row.complex_name,
      address: row.address,
      rooms: Number(row.rooms || 0),
      area: Number(row.area || 0),
      floor: Number(row.floor || 0),
      totalFloors: Number(row.total_floors || 0),
      finishType: row.finish_type,
      description: row.description,
      images: normalizeImages(row.images),},
    startPrice: Number(row.start_price || 0),
    minPrice: Number(row.min_price || 0),
    priceStep: Number(row.price_step || 0),
    decreaseIntervalSeconds: Number(row.decrease_interval_seconds || 300),
    startedAt: Number(row.started_at || Date.now()),
    manualCurrentPrice: row.manual_current_price === null ? null : Number(row.manual_current_price),
    updatedAt: row.updated_at ? Number(row.updated_at) : Number(row.started_at || Date.now()),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null}}

function mapPurchaseRequestRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    auctionId: row.auction_id,
    apartmentTitle: row.apartment_title,
    priceAtMoment: Number(row.price_at_moment),
    priceAtMomentFormatted: formatPrice(row.price_at_moment),
    name: row.name,
    phone: row.phone,
    telegramUser: row.telegram_user || null,
    status: row.status || 'new',
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null}}

function mapPriceHistoryRow(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    auctionId: row.auction_id,
    price: Number(row.price),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    reason: row.reason,}}

const AUCTION_SELECT = `
  SELECT
    a.id,
    a.status,
    a.start_price,
    a.min_price,
    a.price_step,
    a.decrease_interval_seconds,
    a.started_at,
    a.manual_current_price,
    a.updated_at,
    a.created_at,
    ap.id AS apartment_id,
    ap.title AS apartment_title,
    ap.complex_name,
    ap.address,
    ap.rooms,
    ap.area,
    ap.floor,
    ap.total_floors,
    ap.finish_type,
    ap.description,
    ap.images
  FROM auctions a
  JOIN apartments ap ON ap.id = a.apartment_id`;

async function getBaseAuction({ auctionId, apartmentId } = {}) {
  if (auctionId) {
    const result = await query(`${AUCTION_SELECT} WHERE a.id = $1 LIMIT 1`, [auctionId]);
    return mapAuctionRow(result.rows[0])}
  if (apartmentId) {
    const result = await query(`${AUCTION_SELECT} WHERE ap.id = $1 ORDER BY a.created_at DESC LIMIT 1`, [apartmentId]);
    return mapAuctionRow(result.rows[0])}
  const result = await query(`${AUCTION_SELECT} ORDER BY a.created_at ASC LIMIT 1`);
  return mapAuctionRow(result.rows[0])}

function computeAuction(auction) {
  const now = Date.now();
  let currentPrice;
  let secondsToNextDecrease;
  let stepsPassed;
  if (auction.manualCurrentPrice !== null) {
    currentPrice = auction.manualCurrentPrice;
    stepsPassed = Math.floor((now - auction.startedAt) / (auction.decreaseIntervalSeconds * 1000));
    secondsToNextDecrease = auction.status === 'active' ? auction.decreaseIntervalSeconds : 0;
  } else {
    const elapsedSeconds = Math.max(0, Math.floor((now - auction.startedAt) / 1000));
    stepsPassed = Math.floor(elapsedSeconds / auction.decreaseIntervalSeconds);
    currentPrice = Math.max(
      auction.minPrice,
      auction.startPrice - stepsPassed * auction.priceStep);
    if (currentPrice <= auction.minPrice || auction.status !== 'active') {
      secondsToNextDecrease = 0} else {
      const nextDropAt = auction.startedAt + (stepsPassed + 1) * auction.decreaseIntervalSeconds * 1000;
      secondsToNextDecrease = Math.max(0, Math.ceil((nextDropAt - now) / 1000));}}
  return {
    ...auction,
    currentPrice,
    currentPriceFormatted: formatPrice(currentPrice),
    secondsToNextDecrease,
    stepsPassed,
    startedAt: new Date(auction.startedAt).toISOString(),
    updatedAt: new Date(auction.updatedAt).toISOString(),}}
export async function getComputedAuction(auctionId = null) {
  const auction = await getBaseAuction(auctionId ? { auctionId } : {});
  if (!auction) {
    throw new Error('Аукцион не найден в PostgreSQL. Запусти node src/seedDb.js')}
  return computeAuction(auction)}
export async function getComputedAuctionByApartmentId(apartmentId) {
  const auction = await getBaseAuction({ apartmentId });
  if (!auction) {
    throw new Error('Квартира или аукцион не найдены');}
  return computeAuction(auction)}
export async function listComputedAuctions() {
  const result = await query(`${AUCTION_SELECT} ORDER BY ap.created_at ASC, a.created_at ASC`);
  return result.rows.map(mapAuctionRow).map(computeAuction)}
export async function updateManualPrice(price, auctionId = null) {
  const numericPrice = Number(price);
  if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
    throw new Error('Некорректная цена')}
  const auction = await getBaseAuction(auctionId ? { auctionId } : {});
  if (!auction) {
    throw new Error('Аукцион не найден')}
  const roundedPrice = Math.round(numericPrice);
  const updatedAt = Date.now();
  await query(
    `
      UPDATE auctions
      SET manual_current_price = $2,
          updated_at = $3
      WHERE id = $1
    `,
    [auction.id, roundedPrice, updatedAt],);
  await query(
    `
      INSERT INTO price_history (
        auction_id,
        price,
        reason,
        created_at
      )
      VALUES ($1, $2, $3, NOW())
    `,
    [auction.id, roundedPrice, 'manual_admin_update']);
  return getComputedAuction(auction.id);}
export async function restartAuction(auctionId = null) {
  const auction = await getBaseAuction(auctionId ? { auctionId } : {});
  if (!auction) {
    throw new Error('Аукцион не найден')}
  const now = Date.now();
  await query(
    `
      UPDATE auctions
      SET started_at = $2,
          manual_current_price = NULL,
          updated_at = $2
      WHERE id = $1
    `,
    [auction.id, now]);
  await query(
    `
      INSERT INTO price_history (
        auction_id,
        price,
        reason,
        created_at
      )
      VALUES ($1, $2, $3, NOW())
    `,
    [auction.id, auction.startPrice, 'restart']);
  return getComputedAuction(auction.id);}
export async function getPriceHistory(limit = 30, auctionId = null) {
  const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const result = await query(
    `
      SELECT *
      FROM price_history
      WHERE ($2::text IS NULL OR auction_id = $2)
      ORDER BY created_at DESC
      LIMIT $1
    `,
    [safeLimit, auctionId]);
  return result.rows.map(mapPriceHistoryRow)}
export async function createPurchaseRequest(payload) {
  const auction = payload.auctionId
    ? await getComputedAuction(payload.auctionId)
    : payload.apartmentId
      ? await getComputedAuctionByApartmentId(payload.apartmentId)
      : await getComputedAuction();
  const name = String(payload.name || '').trim() || 'Без имени';
  const phone = String(payload.phone || '').trim() || 'Телефон не указан';
  const telegramUser = payload.telegramUser || null;
  const result = await query(
    `
      INSERT INTO purchase_requests (
        auction_id,
        apartment_title,
        name,
        phone,
        telegram_user,
        price_at_moment,
        status)
      VALUES ($1, $2, $3, $4, $5, $6, 'new')
      RETURNING *
    `,
    [auction.id, auction.apartment.title, name, phone, telegramUser, auction.currentPrice]);
  return mapPurchaseRequestRow(result.rows[0]);}
export async function listPurchaseRequests(limit = 20) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const result = await query(
    `
      SELECT *
      FROM purchase_requests
      ORDER BY created_at DESC
      LIMIT $1
    `
    [safeLimit])
  return result.rows.map(mapPurchaseRequestRow);}
export async function getPurchaseRequestById(id) {
  const result = await query(
    `
      SELECT *
      FROM purchase_requests
      WHERE id = $1
      LIMIT 1
    `,
    [Number(id)],);
  return mapPurchaseRequestRow(result.rows[0]);}
export async function updatePurchaseRequestStatus(id, status) {
  const result = await query(
    `
      UPDATE purchase_requests
      SET status = $2,
          updated_at = NOW()
      WHERE id = $1
      RETURNING *`,
    [Number(id), status],);
  return mapPurchaseRequestRow(result.rows[0])}

function cleanText(value) {
  return String(value ?? '').trim()}

function cleanNumber(value, fallback = 0) {
  const normalized = String(value ?? '').replace(',', '.').replace(/[^0-9.]/g, '');
  const number = Number(normalized);
  return Number.isFinite(number) ? number : fallback}

function cleanInteger(value, fallback = 0) {
  return Math.round(cleanNumber(value, fallback))}

function normalizeApartmentInput(payload = {}) {
  const images = normalizeImages(payload.images || payload.imageUrls || payload.photos)
  return {
    title: cleanText(payload.title) || 'Новая квартира',
    complexName: cleanText(payload.complexName || payload.complex_name) || 'ЖК не указан',
    address: cleanText(payload.address),
    rooms: cleanInteger(payload.rooms, 1),
    area: cleanNumber(payload.area, 0),
    floor: cleanInteger(payload.floor, 1),
    totalFloors: cleanInteger(payload.totalFloors || payload.total_floors, 1),
    finishType: cleanText(payload.finishType || payload.finish_type),
    description: cleanText(payload.description) || 'Описание пока не указано.',
    images}}

function normalizeAuctionInput(payload = {}) {
  const intervalSeconds = payload.decreaseIntervalSeconds
    ? cleanInteger(payload.decreaseIntervalSeconds, 300)
    : payload.decreaseIntervalMinutes
      ? cleanInteger(payload.decreaseIntervalMinutes, 5) * 60
      : 300;

  return {
    status: cleanText(payload.status) || 'active',
    startPrice: cleanInteger(payload.startPrice || payload.start_price, 10_000_000),
    minPrice: cleanInteger(payload.minPrice || payload.min_price, 9_000_000),
    priceStep: cleanInteger(payload.priceStep || payload.price_step, 100_000),
    decreaseIntervalSeconds: Math.max(30, intervalSeconds),
    manualCurrentPrice:
      payload.manualCurrentPrice === undefined && payload.manual_current_price === undefined
        ? null
        : cleanInteger(payload.manualCurrentPrice ?? payload.manual_current_price, 0)}}
export async function createApartmentWithAuction(payload = {}) {
  const apartment = normalizeApartmentInput(payload);
  const auctionInput = normalizeAuctionInput(payload);
  const now = Date.now();
  const suffix = `${now}-${Math.random().toString(36).slice(2, 8)}`;
  const apartmentId = cleanText(payload.id) || `apt-${suffix}`;
  const auctionId = cleanText(payload.auctionId) || `auction-${suffix}`;
  await query(
    `
      INSERT INTO apartments (
        id,
        title,
        complex_name,
        address,
        rooms,
        area,
        floor,
        total_floors,
        finish_type,
        description,
        images)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `,
    [
      apartmentId,
      apartment.title,
      apartment.complexName,
      apartment.address,
      apartment.rooms,
      apartment.area,
      apartment.floor,
      apartment.totalFloors,
      apartment.finishType,
      apartment.description,
      JSON.stringify(apartment.images)],);
  await query(
    `
      INSERT INTO auctions (
        id,
        apartment_id,
        status,
        start_price,
        min_price,
        price_step,
        decrease_interval_seconds,
        started_at,
        manual_current_price,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $8)
    `,
    [
      auctionId,
      apartmentId,
      auctionInput.status,
      auctionInput.startPrice,
      auctionInput.minPrice,
      auctionInput.priceStep,
      auctionInput.decreaseIntervalSeconds,
      now,
      auctionInput.manualCurrentPrice,
    ],
  );

  await query(
    `
      INSERT INTO price_history (auction_id, price, reason, created_at)
      VALUES ($1, $2, 'start', NOW())
    `,
    [auctionId, auctionInput.manualCurrentPrice || auctionInput.startPrice],
  );

  return getComputedAuction(auctionId);
}

export async function updateApartmentAndAuction(apartmentId, payload = {}) {
  const apartmentFields = [];
  const apartmentValues = [];

  const apartmentMap = {
    title: 'title',
    complexName: 'complex_name',
    complex_name: 'complex_name',
    address: 'address',
    rooms: 'rooms',
    area: 'area',
    floor: 'floor',
    totalFloors: 'total_floors',
    total_floors: 'total_floors',
    finishType: 'finish_type',
    finish_type: 'finish_type',
    description: 'description',
    images: 'images',
  };

  for (const [key, column] of Object.entries(apartmentMap)) {
    if (!(key in payload)) continue;

    let value = payload[key];

    if (['rooms', 'floor', 'totalFloors', 'total_floors'].includes(key)) {
      value = cleanInteger(value, 0);
    } else if (key === 'area') {
      value = cleanNumber(value, 0);
    } else if (key === 'images') {
      value = JSON.stringify(normalizeImages(value));
    } else {
      value = cleanText(value);
    }

    apartmentValues.push(value);
    apartmentFields.push(`${column} = $${apartmentValues.length}`);
  }

  if (apartmentFields.length) {
    await query(
      `UPDATE apartments SET ${apartmentFields.join(', ')} WHERE id = $${apartmentValues.length + 1}`,
      [...apartmentValues, apartmentId],
    );
  }

  const auctionFields = [];
  const auctionValues = [];
  const auctionMap = {
    status: 'status',
    startPrice: 'start_price',
    start_price: 'start_price',
    minPrice: 'min_price',
    min_price: 'min_price',
    priceStep: 'price_step',
    price_step: 'price_step',
    decreaseIntervalSeconds: 'decrease_interval_seconds',
    decrease_interval_seconds: 'decrease_interval_seconds',
    manualCurrentPrice: 'manual_current_price',
    manual_current_price: 'manual_current_price',
  };

  if ('decreaseIntervalMinutes' in payload) {
    payload.decreaseIntervalSeconds = cleanInteger(payload.decreaseIntervalMinutes, 5) * 60;
  }

  for (const [key, column] of Object.entries(auctionMap)) {
    if (!(key in payload)) continue;

    let value = payload[key];

    if (column === 'status') {
      value = cleanText(value) || 'active';
    } else if (column === 'manual_current_price') {
      const raw = cleanText(value);
      const numeric = raw ? cleanInteger(raw, 0) : 0;
      value = numeric > 0 ? numeric : null;
    } else {
      value = cleanInteger(value, 0);
    }

    auctionValues.push(value);
    auctionFields.push(`${column} = $${auctionValues.length}`);
  }

  if (auctionFields.length) {
    auctionValues.push(Date.now());
    auctionFields.push(`updated_at = $${auctionValues.length}`);

    await query(
      `UPDATE auctions SET ${auctionFields.join(', ')} WHERE apartment_id = $${auctionValues.length + 1}`,
      [...auctionValues, apartmentId],
    );
  }

  return getComputedAuctionByApartmentId(apartmentId);
}

export async function addApartmentImages(apartmentId, images = []) {
  const cleanImages = normalizeImages(images);

  if (!cleanImages.length) {
    throw new Error('Не переданы ссылки на фото');
  }

  await query(
    `
      UPDATE apartments
      SET images = COALESCE(images, '[]'::jsonb) || $2::jsonb
      WHERE id = $1
    `,
    [apartmentId, JSON.stringify(cleanImages)],
  );

  return getComputedAuctionByApartmentId(apartmentId);
}

export async function removeApartmentImage(apartmentId, index) {
  const auction = await getComputedAuctionByApartmentId(apartmentId);
  const images = auction.apartment.images || [];
  const safeIndex = Number(index);

  if (!Number.isInteger(safeIndex) || safeIndex < 0 || safeIndex >= images.length) {
    throw new Error('Некорректный номер фото');
  }

  images.splice(safeIndex, 1);

  return updateApartmentAndAuction(apartmentId, { images });
}

export async function clearApartmentImages(apartmentId) {
  return updateApartmentAndAuction(apartmentId, { images: [] });
}

export async function deleteApartment(apartmentId) {
  const auctionResult = await query('SELECT id FROM auctions WHERE apartment_id = $1', [apartmentId]);
  const auctionIds = auctionResult.rows.map((row) => row.id);

  for (const auctionId of auctionIds) {
    await query('DELETE FROM price_history WHERE auction_id = $1', [auctionId]);
    await query('DELETE FROM purchase_requests WHERE auction_id = $1', [auctionId]);
  }

  await query('DELETE FROM auctions WHERE apartment_id = $1', [apartmentId]);
  const result = await query('DELETE FROM apartments WHERE id = $1 RETURNING id', [apartmentId]);

  return Boolean(result.rows[0]);
}