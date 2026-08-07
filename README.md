# Telegram Auction MVP

![Node.js](https://img.shields.io/badge/Node.js-20+-green)
![React](https://img.shields.io/badge/React-Vite-blue)
![Telegram](https://img.shields.io/badge/Telegram-Mini%20App-2CA5E0)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-blue)
![Status](https://img.shields.io/badge/status-MVP-orange)

## О проекте

Этот проект — MVP Telegram Mini App и связки ботов для продажи квартир через механику аукциона со снижением цены.

> Важно: проект разрабатывался **на заказ для клиента**.
> В публичную версию вынесен код и общая архитектура без рабочих токенов, приватных данных и чувствительных настроек.

Сценарий работы такой:

- пользователь открывает Telegram Mini App;
- просматривает лоты;
- заходит в карточку квартиры;
- видит характеристики и историю изменения цены;
- оставляет заявку на фиксацию текущей цены;
- менеджер получает заявку через админскую часть.

---

## Что реализовано

- Telegram Mini App для просмотра квартир;
- карточка объекта с параметрами и описанием;
- экран графика снижения цены;
- форма заявки на покупку;
- backend API для выдачи лотов и обработки заявок;
- PostgreSQL для хранения квартир, аукционов и истории цен;
- отдельная логика для пользовательского и административного бота;
- seed-данные для локального запуска и демонстрации.

---

## Основные возможности

### Для пользователя
- просмотр списка активных лотов;
- просмотр карточки квартиры;
- просмотр характеристик объекта;
- просмотр истории изменения цены;
- отправка заявки на фиксацию текущей цены.

### Для менеджера / администратора
- получение заявок от пользователей;
- передача данных из Mini App в backend;
- административная обработка заявок через отдельную логику бота.

---

## Стек технологий

- **Node.js**
- **React**
- **Vite**
- **Telegram Mini App**
- **Telegram Bot API**
- **PostgreSQL**
- **Express / backend API**
- **dotenv**
- **Docker** (для локальной БД)
- **npm workspaces**

---

## Почему выбрана такая архитектура

Архитектура простая и прикладная, без лишнего усложнения:

- **Telegram Mini App** используется как основной пользовательский интерфейс прямо внутри Telegram;
- **backend API** отделён от фронтенда, чтобы отдельно обрабатывать бизнес-логику, заявки и доступ к данным;
- **PostgreSQL** используется для хранения квартир, аукционов и истории изменения цены;
- **разделение на user-bot / admin-bot / backend / mini-app** упрощает поддержку и даёт более понятные зоны ответственности;
- **.env + .env.example** позволяют безопасно публиковать проект без рабочих токенов и паролей.

---

## Скриншоты

### Список лотов
![Список лотов](./screenshots/01-lots.png)

### Карточка квартиры — верхняя часть
![Карточка квартиры верх](./screenshots/02-apartment-top.png)

### Карточка квартиры — нижняя часть
![Карточка квартиры низ](./screenshots/03-apartment-bottom.png)

### Форма заявки
![Форма заявки](./screenshots/04-request-form.png)

### История цены
![История цены](./screenshots/05-price-history.png)

---

## Структура проекта

```text
admin-bot/   # логика административного бота
backend/     # API, работа с БД, seed-данные
mini-app/    # Telegram Mini App на React/Vite
```

## Локальный запуск

### Требования

Для запуска проекта потребуются:

- Node.js 20 или новее;
- npm;
- Docker;
- Telegram-аккаунт — только для запуска ботов.

### 1. Клонирование репозитория

```bash
git clone https://github.com/trakeop517/telegram-auction-mvp.git
cd telegram-auction-mvp
```

### 2. Настройка переменных окружения

Создайте локальный файл `.env` на основе шаблона:

```bash
cp .env.example .env
```

Для Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Откройте `.env` и укажите необходимые параметры.

Для запуска интерфейса и backend достаточно настроить локальное подключение к PostgreSQL:

```dotenv
DATABASE_URL=postgresql://postgres:postgres@localhost:5434/telegram_auction
BACKEND_PORT=4000
BACKEND_PUBLIC_URL=http://localhost:4000
ADMIN_BACKEND_URL=http://localhost:4000
CORS_ORIGIN=http://localhost:5173
MINI_APP_URL=http://localhost:5173
VITE_BACKEND_URL=http://localhost:4000
ADMIN_API_KEY=CHANGE_TO_LONG_RANDOM_SECRET
```

Для запуска Telegram-ботов дополнительно потребуются собственные токены и Telegram ID:

```dotenv
USER_BOT_TOKEN=PASTE_USER_BOT_TOKEN_HERE
ADMIN_BOT_TOKEN=PASTE_ADMIN_BOT_TOKEN_HERE
ADMIN_CHAT_ID=PASTE_TELEGRAM_ID_HERE
ADMIN_IDS=PASTE_TELEGRAM_ID_HERE
```

Рабочие токены и настройки клиентского окружения в репозитории не хранятся.

### 3. Запуск PostgreSQL

Создайте локальный контейнер PostgreSQL:

```powershell
docker run `
  --name telegram-auction-postgres `
  -e POSTGRES_USER=postgres `
  -e POSTGRES_PASSWORD=postgres `
  -e POSTGRES_DB=telegram_auction `
  -p 127.0.0.1:5434:5432 `
  -d postgres:15
```

При повторном запуске существующего контейнера:

```powershell
docker start telegram-auction-postgres
```

### 4. Установка зависимостей

```bash
npm install
```

### 5. Инициализация базы данных

```bash
npm run db:init -w backend
```

### 6. Загрузка демонстрационных данных

```bash
node backend/src/seedDb.js
```

Скрипт добавит тестовые квартиры, аукционы и историю изменения цен.

### 7. Запуск приложения

```bash
npm run dev
```

После запуска будут доступны:

| Компонент | Адрес |
|---|---|
| Mini App | `http://localhost:5173` |
| Backend API | `http://localhost:4000` |

Telegram-боты не запустятся без собственных токенов. Это не мешает локально проверить Mini App и backend.