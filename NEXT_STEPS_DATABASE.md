# Следующий этап: подключение базы данных

Сейчас проект хранит данные в памяти backend-сервера. Это значит:

```text
перезапустил backend → заявки и ручные изменения цены пропали
```

Для реального проекта надо подключить PostgreSQL.

Нормальные таблицы:

```text
users
apartments
apartment_photos
auctions
price_history
purchase_requests
admins
```

Рекомендуемый стек:

```text
PostgreSQL + Prisma
```

После подключения базы логика будет такая:

```text
Mini App / Bot / Admin Bot
↓
Backend API
↓
Prisma
↓
PostgreSQL
```

То есть админ меняет цену не в коде, а через API, и backend сохраняет это в таблицу `auctions` или `price_history`.
