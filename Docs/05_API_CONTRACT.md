# 05. API-контракт

> **Изменения v2.0:** Пагинация — OFFSET/LIMIT вместо cursor (lastEvaluatedKey). Внутренняя механика запросов — SQL вместо DynamoDB FilterExpression.

## Общие принципы

| Параметр | Значение |
|----------|----------|
| Базовый URL | `https://api.abod.uz/v1` |
| Протокол | REST (HTTPS) + WebSocket (для AI-чата) |
| Авторизация | AWS Cognito JWT в заголовке `Authorization: Bearer <token>` |
| Rate limiting | 100 req/sec per IP (API Gateway) |
| Формат ответа | JSON |
| Пагинация | OFFSET/LIMIT (`page` + `limit`, по умолчанию limit=20) |
| Коды ошибок | Стандартные HTTP + тело `{ "error": "code", "message": "описание" }` |

## Эндпоинты

### POST /search — AI-поиск

Принимает текст на любом языке, возвращает структурированные результаты.

**Request:**
```json
{
  "query": "квартира у метро Чиланзар до $80k с двумя спальнями",
  "sessionId": "UUID | null",
  "locale": "ru | uz | en | auto",
  "limit": 20,
  "page": 1
}
```

**Response 200:**
```json
{
  "results": [
    {
      "listingId": "UUID",
      "title": { "ru": "...", "uz": "...", "en": "..." },
      "shortDescription": { "ru": "...", "uz": "...", "en": "..." },
      "priceUSD": 75000,
      "priceSOM": 975000000,
      "areaTotalSqm": 85.5,
      "bedrooms": 2,
      "floorNumber": 5,
      "totalFloorsInBuilding": 16,
      "location": {
        "city": "Toshkent",
        "district": "Чиланзар",
        "nearestMetro": { "stationName": "Чиланзар", "distanceM": 350 }
      },
      "primaryMediaUrl": "https://cdn.abod.uz/...",
      "aiSearchScore": 0.94,
      "aiTags": ["тихий двор", "рядом метро", "новострой"]
    }
  ],
  "total": 47,
  "page": 1,
  "totalPages": 3,
  "aiIntent": "Ищет 2-комнатную квартиру рядом с метро Чиланзар, бюджет до $80,000",
  "detectedLanguage": "ru",
  "suggestedClarifications": [
    "Вам важен новострой или подойдёт вторичка?",
    "Нужна ли парковка?",
    "Какой этаж предпочитаете?"
  ]
}
```

**Ошибки:**
| Код | error | Описание |
|-----|-------|----------|
| 400 | `EMPTY_QUERY` | Пустой запрос |
| 429 | `RATE_LIMITED` | Превышен лимит запросов |
| 503 | `AI_UNAVAILABLE` | Все AI-провайдеры недоступны |

---

### WebSocket /chat — AI-диалог

**Подключение:** `wss://ws.abod.uz/v1/chat?token=<JWT>`

Сессии хранятся в DynamoDB (TTL 30 мин).

**Клиент → Сервер:**
```json
{
  "action": "message",
  "sessionId": "UUID",
  "content": "А что насчёт парковки?",
  "listingContext": "UUID | null"
}
```

**Сервер → Клиент (streaming):**
```json
{
  "type": "chunk",
  "sessionId": "UUID",
  "content": "В этом ЖК есть подземная парковка...",
  "done": false
}
```

```json
{
  "type": "results",
  "sessionId": "UUID",
  "listings": [ ... ],
  "done": true
}
```

**Сервер → Клиент (ошибка):**
```json
{
  "type": "error",
  "code": "SESSION_EXPIRED",
  "message": "Сессия истекла. Начните новый диалог."
}
```

---

### POST /listings/query — Запрос листингов

**Request:**
```json
{
  "filters": {
    "propertyType": ["apartment"],
    "listingType": "sale",
    "priceUSD": { "min": 50000, "max": 80000 },
    "bedrooms": { "min": 2 },
    "location.citySlug": "tashkent",
    "location.district": "Чиланзар"
  },
  "sort": "price_asc",
  "limit": 20,
  "page": 1
}
```

**Response 200:**
```json
{
  "results": [ /* массив Listing (краткая форма) */ ],
  "total": 134,
  "page": 1,
  "totalPages": 7
}
```

Внутренняя механика: Lambda строит параметризованный SQL WHERE из фильтров и выполняет через RDS Proxy.

---

### GET /listings/{id} — Полная карточка

**Response 200:** Полный объект Listing (все поля) + связанные данные (media, poi, external_areas, floors) через SQL JOIN.

**Ошибки:**
| Код | error | Описание |
|-----|-------|----------|
| 404 | `NOT_FOUND` | Объект не найден или архивирован |

---

### POST /listings — Создание объекта

**Авторизация:** `agent` | `developer`

**Request:** Полный объект Listing без `listingId`, `createdAt`, `updatedAt`, `aiTags`, `aiSummary`.

**Response 201:**
```json
{
  "listingId": "UUID",
  "status": "moderation",
  "createdAt": "ISO8601"
}
```

Внутренняя механика: INSERT в таблицу listings + связанные таблицы (media, poi, external_areas) в транзакции.

---

### PUT /listings/{id} — Редактирование

**Авторизация:** owner / agent / developer / admin

**Request:** Частичное обновление (PATCH-семантика). Только изменённые поля.

**Response 200:**
```json
{
  "listingId": "UUID",
  "updatedAt": "ISO8601",
  "status": "moderation | active"
}
```

---

### DELETE /listings/{id} — Мягкое удаление

**Response 200:**
```json
{
  "listingId": "UUID",
  "status": "archived"
}
```

---

### POST /media/upload — Загрузка медиа

**Request:**
```json
{
  "listingId": "UUID",
  "filename": "photo_01.jpg",
  "contentType": "image/jpeg",
  "size": 2500000
}
```

**Response 200:**
```json
{
  "uploadUrl": "https://s3.amazonaws.com/... (presigned, TTL 15 мин)",
  "mediaId": "UUID",
  "s3Key": "listings/uuid/media/uuid.jpg"
}
```

**Ошибки:**
| Код | error | Описание |
|-----|-------|----------|
| 400 | `INVALID_MIME` | Недопустимый тип файла |
| 400 | `FILE_TOO_LARGE` | Превышен лимит 500 MB |
| 400 | `MEDIA_LIMIT_REACHED` | Уже 50 файлов на объекте (проверяется SELECT COUNT из таблицы media) |

---

### POST /import — Batch-импорт

**Авторизация:** `developer`

**Request:**
```json
{
  "listings": [ /* массив до 500 объектов */ ],
  "mode": "create | upsert"
}
```

**Response 202:**
```json
{
  "jobId": "UUID",
  "accepted": 497,
  "rejected": 3,
  "errors": [
    { "index": 12, "error": "MISSING_FIELD", "field": "priceUSD" },
    { "index": 45, "error": "INVALID_COORDINATES" },
    { "index": 301, "error": "DUPLICATE_LISTING", "existingId": "UUID" }
  ]
}
```

Внутренняя механика: `INSERT ... ON CONFLICT DO UPDATE` в транзакции.

---

### POST /translate — Перевод UI

**Request:**
```json
{
  "strings": { "search_placeholder": "Поиск...", "save": "Сохранить" },
  "targetLocale": "tg"
}
```

**Response 200:**
```json
{
  "strings": { "search_placeholder": "Ҷустуҷӯ...", "save": "Захира кардан" },
  "cached": false,
  "ttl": 2592000
}
```

Кеш: таблица `translation_cache` в PostgreSQL (TTL 30 дней).

---

### POST /auth/* — Авторизация (Cognito wrapper)

| Путь | Описание |
|------|----------|
| POST /auth/register | Регистрация (email + пароль или SMS OTP) |
| POST /auth/login | Вход, возвращает JWT |
| POST /auth/refresh | Обновление токена |
| POST /auth/verify | Подтверждение email / телефона |

---

### GET /analytics/* — Аналитика

**Авторизация:** `developer` | `admin`

| Путь | Описание |
|------|----------|
| GET /analytics/overview?period=30d | SQL-агрегация: просмотры, контакты, AI-упоминания |
| GET /analytics/listings/{id}?period=30d | Статистика конкретного объекта |
| GET /analytics/queries?period=30d&limit=50 | Популярные поисковые запросы (GROUP BY query) |

## Общие коды ошибок

| Код | error | Описание |
|-----|-------|----------|
| 400 | `VALIDATION_ERROR` | Ошибка валидации (Zod/Joi), детали в `details` |
| 401 | `UNAUTHORIZED` | Отсутствует или невалидный JWT |
| 403 | `FORBIDDEN` | Недостаточно прав для операции |
| 404 | `NOT_FOUND` | Ресурс не найден |
| 429 | `RATE_LIMITED` | Превышен лимит запросов |
| 500 | `INTERNAL_ERROR` | Внутренняя ошибка |
| 503 | `SERVICE_UNAVAILABLE` | Сервис временно недоступен |

---
*Источники: ТЗ v2.0 (разделы 2.2, 3, 4), спроектировано на основе модели данных PostgreSQL*
