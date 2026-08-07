import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './data.js';
import { query, testPostgresConnection } from './postgres.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();
async function upsertApartmentAndAuction(auction) {
  const apartment = auction.apartment;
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
        images
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (id)
      DO UPDATE SET
        title = EXCLUDED.title,
        complex_name = EXCLUDED.complex_name,
        address = EXCLUDED.address,
        rooms = EXCLUDED.rooms,
        area = EXCLUDED.area,
        floor = EXCLUDED.floor,
        total_floors = EXCLUDED.total_floors,
        finish_type = EXCLUDED.finish_type,
        description = EXCLUDED.description,
        images = EXCLUDED.images`,
    [
      apartment.id,
      apartment.title,
      apartment.complexName,
      apartment.address,
      apartment.rooms,
      apartment.area,
      apartment.floor,
      apartment.totalFloors,
      apartment.finishType,
      apartment.description,
      JSON.stringify(apartment.images || [])]);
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
        updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (id)
      DO UPDATE SET
        apartment_id = EXCLUDED.apartment_id,
        status = EXCLUDED.status,
        start_price = EXCLUDED.start_price,
        min_price = EXCLUDED.min_price,
        price_step = EXCLUDED.price_step,
        decrease_interval_seconds = EXCLUDED.decrease_interval_seconds,
        started_at = EXCLUDED.started_at,
        manual_current_price = EXCLUDED.manual_current_price,
        updated_at = EXCLUDED.updated_at`,
    [
      auction.id,
      apartment.id,
      auction.status,
      auction.startPrice,
      auction.minPrice,
      auction.priceStep,
      auction.decreaseIntervalSeconds,
      auction.startedAt,
      auction.manualCurrentPrice,
      auction.updatedAt,],);}
async function seedDb() {
  await testPostgresConnection();
  const auctions = Array.isArray(db.auctions) ? db.auctions : [db.auction];
  for (const auction of auctions) {
    await upsertApartmentAndAuction(auction);}
  for (const item of db.priceHistory) {
    const historyCount = await query(
      `
        SELECT COUNT(*)::int AS count
        FROM price_history
        WHERE auction_id = $1
      `,
      [item.auctionId]);
    if (Number(historyCount.rows[0]?.count || 0) === 0) {
      await query(
        `
          INSERT INTO price_history (
            auction_id,
            price,
            reason,
            created_at)
          VALUES ($1, $2, $3, $4)
        `,
        [
          item.auctionId,
          item.price,
          item.reason,
          item.createdAt])}}
  console.log('Демо-квартиры, аукционы и история цены загружены в PostgreSQL.')}
seedDb()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Ошибка загрузки стартовых данных в PostgreSQL:');
    console.error(error);
    process.exit(1)});
