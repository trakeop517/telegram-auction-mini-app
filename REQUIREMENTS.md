# Требования для запуска проекта

Этот проект сделан на Node.js и React. Python и `requirements.txt` здесь не нужны.

## Что установить на Windows

### 1. VS Code
Редактор кода. Установи Visual Studio Code.

### 2. Node.js
Нужен Node.js версии 20 или выше.

После установки проверь в терминале VS Code:

```bash
node -v
npm -v
```

Должно показать версии, например:

```bash
v20.x.x
10.x.x
```

### 3. Git
Желательно установить Git, но для запуска архива он не обязателен.

### 4. Telegram-боты
Нужно создать 2 бота через Telegram-бота `@BotFather`:

1. Бот для покупателей.
2. Бот для админа/менеджера.

BotFather выдаст два токена. Их нужно вставить в файл `.env`.

### 5. HTTPS для Mini App внутри Telegram
Telegram Mini App нормально открывается внутри Telegram только по HTTPS.

Для локальной разработки можно использовать один из вариантов:

- ngrok;
- Cloudflare Tunnel;
- любой VPS/хостинг с HTTPS.

Без HTTPS Mini App можно открыть в обычном браузере по адресу:

```text
http://localhost:5173
```

Но кнопка WebApp в Telegram на `localhost` у других людей работать не будет.

## Node-зависимости проекта

Они описаны в файлах `package.json`:

- `backend/package.json` — Express API;
- `user-bot/package.json` — пользовательский Telegram-бот;
- `admin-bot/package.json` — админ-бот;
- `mini-app/package.json` — React/Vite Mini App.

Установить все зависимости одной командой из корня проекта:

```bash
npm install
```
