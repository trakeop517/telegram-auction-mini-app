import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import {
  addApartmentImages,
  clearApartmentImages,
  createApartmentWithAuction,
  createPurchaseRequest,
  deleteApartment,
  formatPrice,
  getComputedAuction,
  getComputedAuctionByApartmentId,
  getPriceHistory,
  getPurchaseRequestById,
  listComputedAuctions,
  listPurchaseRequests,
  removeApartmentImage,
  restartAuction,
  updateApartmentAndAuction,
  updateManualPrice,
  updatePurchaseRequestStatus,
} from './auctionService.js';
import { sendAdminMessage } from './telegramService.js'
const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename)
app.use(cors({ origin: config.corsOrigin === '*' ? '*' : config.corsOrigin }));
app.use(express.json({ limit: '2mb' }));
function requireAdmin(req, res, next) {
  const key = req.header('x-admin-key');
  if (!key || key !== config.adminApiKey) {
    return res.status(401).json({ ok: false, error: 'Нет доступа к admin API' })}
    next();}
const REQUEST_STATUS_LABELS = {
  new: 'Новая',
  work: 'В работе',
  closed: 'Закрыта',
  rejected: 'Отклонена'};

function normalizeRequestStatus(status) {
  const value = String(status || '').trim();
  if (['new', 'work', 'closed', 'rejected'].includes(value)) {
    return value}
  return null}

function getRequestStatusLabel(status) {
  return REQUEST_STATUS_LABELS[status] || status || 'Новая'}

function enrichRequest(request) {
  const status = request.status || 'new';
  return {
    ...request,
    status,
    statusLabel: getRequestStatusLabel(status)}}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, message: 'Backend is running', time: new Date().toISOString() })});

app.get('/api/apartments', async (req, res) => {
  try {
    const items = await listComputedAuctions();
    res.json({ ok: true, items, auctions: items });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message })}})

app.get('/api/apartments/:id/auction', async (req, res) => {
  try {
    res.json({ ok: true, auction: await getComputedAuctionByApartmentId(req.params.id) });
  } catch (error) {
    res.status(404).json({ ok: false, error: error.message })}})

app.get('/api/auction/current', async (req, res) => {
  try {
    const auctionId = req.query.auctionId ? String(req.query.auctionId) : null;
    res.json({ ok: true, auction: await getComputedAuction(auctionId) });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get('/api/auction/price-history', async (req, res) => {
  try {
    const auctionId = req.query.auctionId ? String(req.query.auctionId) : null;
    res.json({ ok: true, items: await getPriceHistory(30, auctionId) });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.post('/api/purchase-request', async (req, res) => {
  try {
    const request = await createPurchaseRequest(req.body || {});

    request.status = request.status || 'new';
    request.updatedAt = request.updatedAt || null;

    const tg = request.telegramUser;
    const username = tg?.username ? `@${tg.username}` : 'не указан';
    const telegramId = tg?.id ? String(tg.id) : 'не указан';

    await sendAdminMessage(
      [
        '🔥 <b>Новая заявка на покупку</b>',
        '',
        `<b>Объект:</b> ${request.apartmentTitle}`,
        `<b>Цена:</b> ${formatPrice(request.priceAtMoment)}`,
        `<b>Имя:</b> ${request.name}`,
        `<b>Телефон:</b> ${request.phone}`,
        `<b>Telegram:</b> ${username}`,
        `<b>Telegram ID:</b> ${telegramId}`,
        `<b>Время:</b> ${request.createdAt}`,
      ].join('\n'),
    );

    res.status(201).json({ ok: true, request });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get('/api/admin/auction', requireAdmin, async (req, res) => {
  try {
    const auctionId = req.query.auctionId ? String(req.query.auctionId) : null;
    res.json({ ok: true, auction: await getComputedAuction(auctionId) });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get('/api/admin/apartments', requireAdmin, async (req, res) => {
  try {
    const items = await listComputedAuctions();
    res.json({ ok: true, items, apartments: items });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get('/api/admin/apartments/:id', requireAdmin, async (req, res) => {
  try {
    res.json({ ok: true, apartment: await getComputedAuctionByApartmentId(req.params.id) });
  } catch (error) {
    res.status(404).json({ ok: false, error: error.message });
  }
});

app.post('/api/admin/apartments', requireAdmin, async (req, res) => {
  try {
    const apartment = await createApartmentWithAuction(req.body || {});
    res.status(201).json({ ok: true, apartment });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.patch('/api/admin/apartments/:id', requireAdmin, async (req, res) => {
  try {
    const apartment = await updateApartmentAndAuction(req.params.id, req.body || {});
    res.json({ ok: true, apartment });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.delete('/api/admin/apartments/:id', requireAdmin, async (req, res) => {
  try {
    const deleted = await deleteApartment(req.params.id);

    if (!deleted) {
      return res.status(404).json({ ok: false, error: 'Квартира не найдена' });
    }

    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.post('/api/admin/apartments/:id/images', requireAdmin, async (req, res) => {
  try {
    const images = req.body?.images || req.body?.urls || req.body?.url || [];
    const apartment = await addApartmentImages(req.params.id, images);
    res.json({ ok: true, apartment });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.delete('/api/admin/apartments/:id/images', requireAdmin, async (req, res) => {
  try {
    const apartment = await clearApartmentImages(req.params.id);
    res.json({ ok: true, apartment });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.delete('/api/admin/apartments/:id/images/:index', requireAdmin, async (req, res) => {
  try {
    const apartment = await removeApartmentImage(req.params.id, Number(req.params.index));
    res.json({ ok: true, apartment });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get('/api/admin/requests', requireAdmin, async (req, res) => {
  try {
    const items = (await listPurchaseRequests(20)).map(enrichRequest);

    res.json({ ok: true, items, requests: items });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get('/api/admin/requests/:id', requireAdmin, async (req, res) => {
  try {
    const request = await getPurchaseRequestById(req.params.id);

    if (!request) {
      return res.status(404).json({ ok: false, error: 'Заявка не найдена' });
    }

    res.json({ ok: true, request: enrichRequest(request) });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.patch('/api/admin/requests/:id/status', requireAdmin, async (req, res) => {
  try {
    const status = normalizeRequestStatus(req.body?.status);

    if (!status) {
      return res.status(400).json({ ok: false, error: 'Некорректный статус' });
    }

    const request = await updatePurchaseRequestStatus(req.params.id, status);

    if (!request) {
      return res.status(404).json({ ok: false, error: 'Заявка не найдена' });
    }

    res.json({ ok: true, request: enrichRequest(request) });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.post('/api/admin/update-price', requireAdmin, async (req, res) => {
  try {
    const auction = await updateManualPrice(req.body?.price, req.body?.auctionId || null);
    res.json({ ok: true, auction });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.post('/api/admin/restart-auction', requireAdmin, async (req, res) => {
  try {
    res.json({ ok: true, auction: await restartAuction(req.body?.auctionId || null) });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

const miniAppDistPath = path.resolve(__dirname, '../../mini-app/dist');

app.use(express.static(miniAppDistPath));

app.get('/', (req, res) => {
  res.sendFile(path.join(miniAppDistPath, 'index.html'));
});

app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next();
  }

  res.sendFile(path.join(miniAppDistPath, 'index.html'));
});

app.listen(config.port, '0.0.0.0', () => {
  console.log(`Backend API started: http://localhost:${config.port}`);
  console.log(`CORS origin: ${config.corsOrigin}`);
});
