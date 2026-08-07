import { useEffect, useMemo, useState } from 'react';
import {Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';

const BACKEND_URL =
  import.meta.env.VITE_BACKEND_URL || window.location.origin;
const PLACEHOLDER_IMAGE =
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80';

function formatSeconds(totalSeconds) {
  const seconds = Math.max(0, Number(totalSeconds || 0));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;}

function formatPrice(value) {
  return new Intl.NumberFormat('ru-RU').format(Number(value || 0)) + ' ₽';}

function formatShortPrice(value) {
  return `${Math.round(Number(value || 0) / 1_000_000)}M`;}

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',});}

function getTelegramUser() {
  return window.Telegram?.WebApp?.initDataUnsafe?.user || null;}

function validateContacts(name, phone) {
  const cleanName = String(name || '').trim();
  const cleanPhone = String(phone || '').trim();
  const phoneDigits = cleanPhone.replace(/\D/g, '');
  if (cleanName.length < 2) {return 'Введите имя. Минимум 2 символа.'}
  if (!cleanPhone) {return 'Введите номер телефона.'}
  if (phoneDigits.length < 10) {return 'Введите корректный номер телефона.'} return '';}

function getImages(auction) {
  const images = auction?.apartment?.images;
  return Array.isArray(images) && images.length ? images : [PLACEHOLDER_IMAGE];}

function buildPriceHistory(auction) {
  if (!auction) return [];
  const startTime = new Date(auction.startedAt).getTime();
  const intervalMs = Number(auction.decreaseIntervalSeconds || 300) * 1000;
  const step = Number(auction.priceStep || 0);
  const minPrice = Number(auction.minPrice || 0);
  const startPrice = Number(auction.startPrice || 0);
  const stepsPassed = Math.max(Number(auction.stepsPassed || 0), 5);
  const items = Array.from({ length: 6 }).map((_, index) => {
    const stepIndex = Math.max(0, stepsPassed - 5 + index);
    const price = Math.max(minPrice, startPrice - stepIndex * step);
    return {label: formatTime(startTime + stepIndex * intervalMs),price}});
  items[items.length - 1] = {label: 'сейчас', price: Number(auction.currentPrice || items[items.length - 1].price)};
  return items;}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <span>{label}</span>
      <b>{formatPrice(payload[0].value)}</b>
    </div>)}

function PriceHistoryScreen({ auction, secondsLeft, onBack }) {
  const history = buildPriceHistory(auction);
  return (
    <div className="page chart-page">
      <header className="history-header">
        <button className="ghost-button" onClick={onBack}>
          ← Назад
        </button>
        <span className="status">live</span>
      </header>
      <section className="history-hero">
        <p className="eyebrow">График снижения цены</p>
        <h1>{auction.currentPriceFormatted}</h1>
        <p>
          Цена объекта снижается по таймеру. График показывает последние изменения стоимости
          выбранной квартиры.
        </p>
      </section>
      <section className="card chart-card">
        <div className="chart-card-head">
          <div>
            <p className="label">История цены</p>
            <h2>{auction.apartment.title}</h2>
          </div>
          <div className="mini-timer">
            <span>следующее снижение</span>
            <b>{formatSeconds(secondsLeft)}</b>
          </div>
        </div>
        <div className="chart-box">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={history} margin={{ top: 16, right: 4, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="priceOrange" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ff8a2a" stopOpacity={0.42} />
                  <stop offset="70%" stopColor="#ff8a2a" stopOpacity={0.08} />
                  <stop offset="100%" stopColor="#ff8a2a" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.07)" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#8ea3c8', fontSize: 11, fontWeight: 700 }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#8ea3c8', fontSize: 11, fontWeight: 700 }}
                tickFormatter={formatShortPrice}
                width={48}
                domain={['dataMin - 100000', 'dataMax + 100000']}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="price"
                stroke="#ff8a2a"
                strokeWidth={4}
                fill="url(#priceOrange)"
                dot={{ r: 5, strokeWidth: 3, stroke: '#10192f', fill: '#ff8a2a' }}
                activeDot={{ r: 7, strokeWidth: 3, stroke: '#ffffff', fill: '#ff8a2a' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="card history-list-card">
        <div className="list-title">Последние изменения</div>
        {history.slice().reverse().map((item, index) => (
          <div className="history-row" key={`${item.label}-${index}`}>
            <span>{item.label}</span>
            <b>{formatPrice(item.price)}</b>
          </div>
        ))}
      </section>
      <button className="buy-button sticky-action" onClick={onBack}>
        Вернуться к квартирам
      </button>
    </div>
  );
}
function SuccessScreen({ auction, request, onBack }) {
  return (
    <div className="page success-page">
      <section className="success-hero-card">
        <div className="success-glow"></div>
        <div className="success-icon">
          <span>✓</span>
        </div>
        <p className="eyebrow">Заявка принята</p>
        <h1>Цена зафиксирована</h1>
        <div className="fixed-price-box">
          <span>Стоимость на момент заявки</span>
          <b>{request?.priceAtMomentFormatted || auction.currentPriceFormatted}</b>
        </div>
        <p className="success-text">
          Менеджер получил уведомление в админ-боте и свяжется с вами для подтверждения покупки.
        </p>
      </section>
      <section className="card success-object-card">
        <div className="section-title-row">
          <h3>Объект</h3>
          <span>Активная заявка</span>
        </div>
        <div className="success-object">
          <img src={getImages(auction)[0]} alt={auction.apartment.title} />
          <div>
            <p>{auction.apartment.complexName}</p>
            <h4>{auction.apartment.title}</h4>
            <span>
              {auction.apartment.rooms} комн. · {auction.apartment.area} м² · {auction.apartment.floor}/{auction.apartment.totalFloors} этаж
            </span>
          </div>
        </div>
      </section>
      <section className="card success-steps-card">
        <div className="list-title">Что дальше</div>
        <div className="success-step">
          <span>01</span>
          <div>
            <b>Заявка ушла менеджеру</b>
            <p>Администратор уже видит вашу заявку в Telegram.</p>
          </div>
        </div>
        <div className="success-step">
          <span>02</span>
          <div>
            <b>Цена зафиксирована</b>
            <p>Стоимость сохранена на момент нажатия кнопки покупки.</p>
          </div>
        </div>
        <div className="success-step">
          <span>03</span>
          <div>
            <b>С вами свяжутся</b>
            <p>Менеджер уточнит детали и дальнейшие шаги.</p>
          </div>
        </div>
      </section>
      <button className="buy-button success-main-button" onClick={onBack}>
        Вернуться к квартирам
      </button>
    </div>
  );
}

function PurchaseConfirmScreen({ auction, secondsLeft, name, phone, sending, onConfirm, onCancel, onEditContacts }) {
  return (
    <div className="page purchase-page">
      <header className="purchase-header">
        <button onClick={onCancel}>‹ Назад</button>
        <div>
          <b>Покупка</b>
          <span>подтверждение</span>
        </div>
        <button onClick={onCancel}>×</button>
      </header>
      <section className="purchase-confirm-card">
        <div className="purchase-glow"></div>
        <div className="purchase-bag-icon">
          <span>▣</span>
        </div>
        <p className="eyebrow">Покупка по текущей цене</p>
        <h1>{auction.currentPriceFormatted}</h1>
        <div className="purchase-object-mini">
          <img src={getImages(auction)[0]} alt={auction.apartment.title} />
          <div>
            <p>{auction.apartment.complexName}</p>
            <b>{auction.apartment.title}</b>
            <span>
              {auction.apartment.rooms} комн. · {auction.apartment.area} м² · {auction.apartment.floor}/{auction.apartment.totalFloors} этаж
            </span>
          </div>
        </div>
      </section>
      <section className="card purchase-rules-card">
        <div className="purchase-rule">
          <span>₽</span>
          <div>
            <b>Цена будет зафиксирована</b>
            <p>После подтверждения заявка уйдёт менеджеру с текущей стоимостью объекта.</p>
          </div>
        </div>
        <div className="purchase-rule">
          <span>⏱</span>
          <div>
            <b>До следующего снижения</b>
            <p>Осталось {formatSeconds(secondsLeft)}. После таймера цена может измениться.</p>
          </div>
        </div>
        <div className="purchase-rule">
          <span>☎</span>
          <div>
            <b>Связь с менеджером</b>
            <p>Менеджер получит заявку в Telegram и свяжется для подтверждения.</p>
          </div>
        </div>
      </section>
      <section className="card purchase-summary-card">
        <div className="purchase-summary-row">
          <span>Имя</span>
          <b>{name}</b>
        </div>
        <div className="purchase-summary-row">
          <span>Телефон</span>
          <b>{phone}</b>
        </div>
        <div className="purchase-summary-row">
          <span>Квартира</span>
          <b>{auction.apartment.title}</b>
        </div>
        <div className="purchase-summary-row">
          <span>Текущая цена</span>
          <b>{auction.currentPriceFormatted}</b>
        </div>
        <div className="purchase-summary-row">
          <span>Шаг снижения</span>
          <b>{formatPrice(auction.priceStep)}</b>
        </div>
      </section>
      <div className="purchase-actions">
        <button className="buy-button purchase-confirm-button" onClick={onConfirm} disabled={sending}>
          {sending ? 'Отправляем заявку...' : 'Подтвердить покупку'}
        </button>
        <button className="purchase-edit-button" onClick={onEditContacts}>
          Изменить контакты
        </button>
        <button className="purchase-cancel-button" onClick={onCancel}>
          Отмена
        </button>
      </div>
    </div>
  );
}

function ObjectScreen({ auction, onBack, onBuyClick }) {
  const images = getImages(auction);
  const [tab, setTab] = useState('photo');
  const [imageIndex, setImageIndex] = useState(0);
  const activeImage = images[Math.min(imageIndex, images.length - 1)] || PLACEHOLDER_IMAGE;
  useEffect(() => {
    setImageIndex(0);
    setTab('photo');
  }, [auction.id]);
  return (
    <div className="page object-page">
      <header className="object-header">
        <button className="object-back-button" onClick={onBack}>
          ‹ Назад
        </button>
        <div className="object-header-title">
          <b>О квартире</b>
          <span>фото и планировка</span>
        </div>
        <div className="object-header-spacer" aria-hidden="true" />
      </header>
      <section className="object-gallery-card object-gallery-card-pro">
        <div className="object-main-media">
          {tab === 'photo' ? <img src={activeImage} alt={auction.apartment.title} /> : null}
          {tab === 'plan' ? (
            <div className="plan-preview">
              <div className="plan-room plan-living">Гостиная</div>
              <div className="plan-room plan-bedroom">Спальня</div>
              <div className="plan-room plan-kitchen">Кухня</div>
              <div className="plan-room plan-bath">С/У</div>
              <div className="plan-room plan-hall">Холл</div>
            </div>
          ) : null}
        </div>
        <div className="object-thumbs object-thumbs-scroll">
          {images.map((image, index) => (
            <button
              key={`${image}-${index}`}
              className={tab === 'photo' && imageIndex === index ? 'active' : ''}
              onClick={() => {
                setTab('photo');
                setImageIndex(index);
              }}
            >
              <img src={image} alt={`Фото ${index + 1}`} />
            </button>
          ))}
          <button className={tab === 'plan' ? 'active' : ''} onClick={() => setTab('plan')}>
            <span>ПЛ</span>
          </button>
        </div>
        <div className="object-tabs">
          <button className={tab === 'photo' ? 'active' : ''} onClick={() => setTab('photo')}>
            Фото · {images.length}
          </button>
          <button className={tab === 'plan' ? 'active' : ''} onClick={() => setTab('plan')}>
            Планировка
          </button>
        </div>
      </section>
      <section className="object-title-block">
        <p>{auction.apartment.complexName}</p>
        <h1>{auction.apartment.title}</h1>
        <span>{auction.apartment.description}</span>
      </section>
      <section className="object-main-specs">
        <div>
          <b>{auction.apartment.area}</b>
          <span>м²</span>
        </div>
        <div>
          <b>{auction.apartment.rooms}</b>
          <span>комн.</span>
        </div>
        <div>
          <b>{auction.apartment.floor}/{auction.apartment.totalFloors}</b>
          <span>этаж</span>
        </div>
      </section>
      <section className="card object-spec-card">
        <div className="section-title-row">
          <h3>Характеристики</h3>
          <span>Лот</span>
        </div>
        <div className="object-spec-row">
          <span>Площадь</span>
          <b>{auction.apartment.area} м²</b>
        </div>
        <div className="object-spec-row">
          <span>Комнаты</span>
          <b>{auction.apartment.rooms}</b>
        </div>
        <div className="object-spec-row">
          <span>Этаж</span>
          <b>{auction.apartment.floor} из {auction.apartment.totalFloors}</b>
        </div>
        <div className="object-spec-row">
          <span>Отделка</span>
          <b>{auction.apartment.finishType || 'не указано'}</b>
        </div>
        <div className="object-spec-row">
          <span>Фото</span>
          <b>{images.length}</b>
        </div>
      </section>
      <section className="card object-accordion-card">
        <details open>
          <summary>Описание</summary>
          <p>{auction.apartment.description || 'Описание пока не указано.'}</p>
        </details>
        <details>
          <summary>Расположение</summary>
          <p>{auction.apartment.address || 'Адрес пока не указан.'}</p>
        </details>
        <details>
          <summary>Условия аукциона</summary>
          <p>
            Цена снижается по таймеру. Покупатель может зафиксировать текущую цену,
            отправив заявку через Mini App.
          </p>
        </details>
      </section>
      <button className="buy-button object-buy-button" onClick={onBuyClick}>
        Перейти к покупке
      </button>
    </div>
  );
}
function ApartmentCard({ auction, active, onSelect, onOpenObject, onOpenHistory, onBuy }) {
  const image = getImages(auction)[0];
  return (
    <article className={`apartment-card ${active ? 'active' : ''}`} onClick={onSelect}>
      <div className="apartment-card-media">
        <img src={image} alt={auction.apartment.title} />
        <div className="apartment-card-gradient"></div>
        <div className="apartment-card-badges">
          <span>{auction.apartment.complexName || 'ЖК'}</span>
          <span>{auction.status}</span>
        </div>
        <div className="apartment-card-title">
          <p>Лот аукциона</p>
          <h2>{auction.apartment.title}</h2>
        </div>
      </div>
      <div className="apartment-card-specs">
        <div>
          <b>{auction.apartment.rooms}</b>
          <span>комнаты</span>
        </div>
        <div>
          <b>{auction.apartment.area}</b>
          <span>м²</span>
        </div>
        <div>
          <b>{auction.apartment.floor}/{auction.apartment.totalFloors}</b>
          <span>этаж</span>
        </div>
      </div>
      <div className="apartment-card-price">
        <span>Текущая цена</span>
        <b>{auction.currentPriceFormatted}</b>
      </div>
      <div className="apartment-card-actions" onClick={(event) => event.stopPropagation()}>
        <button className="premium-action-button premium-action-button-primary" onClick={onOpenObject}>
          <span className="premium-action-icon">👀</span>
          <span className="premium-action-text">
            <span>Смотреть</span>
            <span>квартиру</span>
          </span>
        </button>
        <button className="premium-action-button" onClick={onOpenHistory}>
          <span className="premium-action-icon">📉</span>
          <span className="premium-action-text">
            <span>График</span>
            <span>цены</span>
          </span>
        </button>
      </div>
      <button className="apartment-select-button" onClick={(event) => { event.stopPropagation(); onBuy(); }}>
        Выбрать для заявки
      </button>
    </article>
  );
}
export default function App() {
  const [auctions, setAuctions] = useState([]);
  const [selectedAuctionId, setSelectedAuctionId] = useState(null);
  const [screen, setScreen] = useState('list');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedRequest, setSubmittedRequest] = useState(null);
  const telegramUser = useMemo(() => getTelegramUser(), []);
  const selectedAuction = auctions.find((item) => item.id === selectedAuctionId) || auctions[0] || null;
  const secondsLeft = selectedAuction?.secondsToNextDecrease || 0;
  async function loadAuctions() {
    try {
      setError('');
      const response = await fetch(`${BACKEND_URL}/api/apartments`);
      const data = await response.json();
      if (!response.ok || !data.ok) {throw new Error(data.error || 'Не удалось загрузить квартиры');}
      const items = data.items || data.auctions || [];
      setAuctions(items);
      setSelectedAuctionId((current) => {
        if (current && items.some((item) => item.id === current)) return current;
        return items[0]?.id || null;});} catch (err) {setError(err.message || 'Ошибка загрузки');} finally {setLoading(false)}}
  useEffect(() => {
    window.Telegram?.WebApp?.ready?.();
    window.Telegram?.WebApp?.expand?.();
    loadAuctions();
    const refreshInterval = setInterval(loadAuctions, 15000);
    return () => clearInterval(refreshInterval)}, []);

  function selectAuction(auction) {
    setSelectedAuctionId(auction.id)}

  function openObject(auction) {
    selectAuction(auction);
    setScreen('object')}

  function openHistory(auction) {
    selectAuction(auction);
    setScreen('history')}

  function scrollToForm(auction) {
    selectAuction(auction);
    setScreen('list');
    setTimeout(() => {
      document.querySelector('.premium-form-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}, 80)}

  function openConfirmScreen() {
    const validationError = validateContacts(name, phone);
    if (!selectedAuction) {
      setFormError('Сначала выберите квартиру.');
      return}
    if (validationError) {
      setFormError(validationError);
      setError('');
      window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.('error');
      setTimeout(() => {
        document.querySelector('.premium-form-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}, 80);
      return;}
    setFormError('');
    setError('');
    setScreen('confirm');}

  async function handleBuy() {
    const validationError = validateContacts(name, phone);
    if (validationError) {
      setFormError(validationError);
      setError('');
      setScreen('list');
      setTimeout(() => {
        document.querySelector('.premium-form-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}, 80);
      return;}
    try {
      setSending(true);
      setError('');
      setFormError('');
      const response = await fetch(`${BACKEND_URL}/api/purchase-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          telegramUser,
          auctionId: selectedAuction?.id,
          apartmentId: selectedAuction?.apartment?.id})});
      const data = await response.json();
      if (!response.ok || !data.ok) {
        throw new Error(data.error || 'Не удалось отправить заявку')}
      setSubmittedRequest(data.request);
      setScreen('success');
      window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.('success')} catch (err) {
      setError(err.message);
      window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.('error')} finally {setSending(false)}}
  if (loading) {
    return (
      <div className="page">
        <div className="card">Загрузка квартир...</div>
      </div>)}
  if (!auctions.length) {
    return (
      <div className="page">
        <div className="card error-card">
          <h1>Квартиры не найдены</h1>
          <p>{error || 'Добавьте квартиры через админ-бот или запустите seedDb.'}</p>
          <button onClick={loadAuctions}>Повторить</button>
        </div>
      </div>)}
  if (screen === 'confirm' && selectedAuction) {
    return (
      <PurchaseConfirmScreen
        auction={selectedAuction}
        secondsLeft={secondsLeft}
        name={name}
        phone={phone}
        sending={sending}
        onConfirm={handleBuy}
        onCancel={() => setScreen('list')}
        onEditContacts={() => {
          setScreen('list');
          setTimeout(() => {
            document.querySelector('.premium-form-card')?.scrollIntoView({ behavior: 'smooth' })}, 80)}}/>);}
  if (screen === 'object' && selectedAuction) {
    return (
      <ObjectScreen
        auction={selectedAuction}
        onBack={() => setScreen('list')}
        onBuyClick={() => scrollToForm(selectedAuction)}/>)}
  if (screen === 'success' && selectedAuction) {
    return (
      <SuccessScreen
        auction={selectedAuction}
        request={submittedRequest}
        onBack={() => setScreen('list')}/>)}
  if (screen === 'history' && selectedAuction) {
    return (
      <PriceHistoryScreen
        auction={selectedAuction}
        secondsLeft={secondsLeft}
        onBack={() => setScreen('list')}/>);}
  return (
    <div className="page premium-page apartment-list-page">
      <header className="premium-topbar">
        <div>
          <p className="eyebrow">Telegram Mini App</p>
          <h1>Аукцион недвижимости</h1>
        </div>
        <div className="live-pill">
          <span></span>
          LIVE
        </div>
      </header>
      {error ? <div className="alert alert-error">{error}</div> : null}
      <section className="apartments-intro-card">
        <p className="eyebrow">Доступные лоты</p>
        <h2>Выберите квартиру</h2>
        <span>
          Сейчас в аукционе {auctions.length} {auctions.length === 1 ? 'квартира' : 'квартиры'}.
          Новые квартиры, добавленные менеджером в админ-боте, автоматически появятся здесь.
        </span>
      </section>
      <section className="apartment-list">
        {auctions.map((auction) => (
          <ApartmentCard
            key={auction.id}
            auction={auction}
            active={auction.id === selectedAuction?.id}
            onSelect={() => selectAuction(auction)}
            onOpenObject={() => openObject(auction)}
            onOpenHistory={() => openHistory(auction)}
            onBuy={() => scrollToForm(auction)}
          />
        ))}
      </section>
      <section className="card premium-form-card">
        <div className="section-title-row">
          <h3>Заявка на покупку</h3>
          <span>Фиксация цены</span>
        </div>
        <div className="selected-apartment-box">
          <span>Выбранная квартира</span>
          <b>{selectedAuction?.apartment?.title}</b>
          <p>{selectedAuction?.currentPriceFormatted}</p>
        </div>
        <p>Оставьте контакты. Менеджер получит заявку в админ-боте, а цена будет зафиксирована на момент отправки.</p>
        {formError ? <div className="form-error">{formError}</div> : null}
        <label>
          Имя
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setFormError('');
            }}
            placeholder="Иван"
          />
        </label>
        <label>
          Телефон
          <input
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setFormError('');
            }}
            placeholder="+7 999 000-00-00"
          />
        </label>
        <button className="buy-button premium-buy-button" onClick={openConfirmScreen} disabled={sending}>
          Перейти к подтверждению
        </button>
      </section>
      <nav className="bottom-nav bottom-nav-four">
        <button className="active" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          Лоты
        </button>
        <button onClick={() => selectedAuction && openObject(selectedAuction)}>
          Объект
        </button>
        <button onClick={() => selectedAuction && openHistory(selectedAuction)}>
          График
        </button>
        <button onClick={() => document.querySelector('.premium-form-card')?.scrollIntoView({ behavior: 'smooth' })}>
          Заявка
        </button>
      </nav>
    </div>
  );
}
