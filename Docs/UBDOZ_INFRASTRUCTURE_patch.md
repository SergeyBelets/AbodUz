# UBDOZ_INFRASTRUCTURE.md — Патч обновлений (26 апреля 2026)

Замените следующие секции в UBDOZ_INFRASTRUCTURE.md.

---

## Секция 6 (замените целиком):

## 6. API — рабочие эндпоинты

Все эндпоинты: `https://api.ubdoz.unilayer.solutions`. API ID: `avxad9i0r6`, Stage: `v1`.

**13 Lambda-функций, 13 маршрутов (верифицировано 23 апреля 2026).**

### Публичные (без auth)

| Метод | Путь | Lambda | Описание |
|-------|------|--------|----------|
| GET | `/health` | ubdoz-dev-health | Health check + DB ping |
| POST | `/listings/query` | ubdoz-dev-listings-query | Поиск с фильтрами. Поддерживает: propertyType, listingType, priceUSD (min/max), bedrooms (min), location.citySlug/district, **status** (active по умолчанию, `*` для всех, `moderation` для очереди), **ownerId** (для кабинета). Сортировка: price_asc/desc, created_at_asc/desc, area_desc. Возвращает owner_name, media_count. |
| GET | `/listings/{id}` | ubdoz-dev-listings-get | Полная карточка с JOIN на media, listing_poi, listing_external_areas |

### Auth required (Cognito JWT)

| Метод | Путь | Lambda | Описание |
|-------|------|--------|----------|
| POST | `/listings` | ubdoz-dev-listings-create | Создание объекта → status: moderation. owner_id = claims.sub |
| PUT | `/listings/{id}` | ubdoz-dev-listings-update | Редактирование + смена статуса. Владелец: авторедакт → moderation. Админ: смена статуса (approve/reject) |
| DELETE | `/listings/{id}` | ubdoz-dev-listings-delete | Мягкое удаление → status: archived. Только владелец |
| POST | `/media/upload` | ubdoz-dev-media-upload | Presigned S3 URL. Проверяет MIME, лимит 50, размер 500 МБ |
| PUT | `/media/{id}` | ubdoz-dev-media-manage | Установка is_primary, sort_order, caption. Владелец или админ |
| DELETE | `/media/{id}` | ubdoz-dev-media-manage | Удаление медиа из S3 + БД. Владелец или админ |
| POST | `/auth/sync` | ubdoz-dev-users-sync | Синхронизация Cognito → PostgreSQL users (INSERT ON CONFLICT). Вызывается после логина |

### Admin only (Cognito JWT, custom:role = admin)

| Метод | Путь | Lambda | Описание |
|-------|------|--------|----------|
| GET | `/admin/users` | ubdoz-dev-users-list | Список пользователей с фильтрами (role, search, blocked, verified), пагинация, JOIN listings для подсчёта объявлений |
| PUT | `/admin/users/{id}` | ubdoz-dev-users-update | Редактирование: role, name, phone, verified, blocked, locale |
| GET | `/admin/stats` | ubdoz-dev-admin-stats | Агрегированная статистика: счётчики по статусам, по ролям, новые за 7 дней, медиа |

### Внешние API (фронтенд)

| Сервис | Ключ | Назначение |
|--------|------|------------|
| Gemini Flash (Google) | AIzaSyBEJ0G6D240Kpgsk6fZX2B9_QlnswVx5Hk | AI-разбор поисковых запросов на естественном языке → фильтры |
| Google Maps JS API | AIzaSyA2E4EsPWp1tfS2isORQtCduUbsZXjaFP8 | Карта в карточке объекта, геокодинг адреса |
| Google Geocoding API | AIzaSyA2E4EsPWp1tfS2isORQtCduUbsZXjaFP8 | Тот же ключ |

---

## Секция 7 (замените целиком):

## 7. Фронтенд

Vanilla HTML/CSS/JS SPA, раздаётся через CloudFront из S3. **Две точки входа**: публичный портал и админ-панель.

### Структура файлов

```
frontend/
├── index.html                — публичный портал: поиск, карточки, AI-подсказки
├── admin.html                — админка: логин, дашборд, модерация, пользователи, wizard
├── css/
│   ├── style.css             — стили публичного портала
│   └── admin.css             — стили админки (sidebar, таблицы, wizard, модалки)
└── js/
    ├── app.js                — логика портала: Gemini AI search, галерея с листалкой, Google Maps
    ├── admin.js              — логика админки: Cognito auth, CRUD, медиа-загрузка, модерация
    ├── i18n.js               — мультиязычность: словарь RU/UZ/EN/TG, функция t(), applyTranslations()
    └── aws-sdk-2.1693.0.min.js — AWS SDK v2 (CognitoIdentityServiceProvider)
```

### Публичный портал (index.html)

- Поиск с фильтрами (тип, сделка, цена, комнаты, сортировка)
- **Gemini AI поиск**: ввод на естественном языке → автоматический разбор в фильтры
- Grid карточек с фото, ценой, метаданными
- Детальный просмотр: планировка (если есть) → галерея фото с листалкой (стрелки ‹ ›, клавиши ← →) → характеристики → описание → **Google Maps** с маркером
- Переключатель языка RU | UZ | EN | TG

### Админ-панель (admin.html)

- **Auth**: Cognito через AWS SDK v2 (initiateAuth, signUp, confirmSignUp, globalSignOut). Токен в sessionStorage. Автологин при обновлении страницы
- **Дашборд**: статистика из GET /admin/stats (модерация, активные, пользователи, объекты), графики по ролям/статусам, последние объекты
- **Модерация**: очередь объектов со статусом moderation. Одобрение/отклонение через PUT /listings/{id}. Поиск дубликатов
- **Пользователи**: таблица с фильтрами по ролям, поиск, блокировка/верификация, редактирование в модалке. Admin only
- **Объекты**: таблица всех объектов, фильтрация по статусам. **Агент видит только свои** (фильтр ownerId). Редактирование в модалке с загрузкой фото
- **Wizard**: 6 шагов (тип → адрес → характеристики → удобства → медиа → цена). После публикации → загрузка фото
- **Медиа**: загрузка фото/видео через presigned URL, установка primary, удаление, **планировка** (отдельный тип), **paste из буфера** (Ctrl+V)
- **i18n**: все строки через t(), переключатель на странице логина и в topbar, сайдбар рендерится на выбранном языке
- **Настройки**: AI-провайдеры, health check, информация о текущем пользователе

### Мультиязычность (i18n.js)

- 4 языка: русский, узбекский (латиница), английский, таджикский
- ~160 ключей перевода (auth, навигация, типы, статусы, характеристики, wizard, медиа)
- Механизм: `data-t` атрибуты в HTML → `applyTranslations()` обходит DOM; `t('key')` в JS-рендере
- Язык хранится в `localStorage.ubdoz_lang`, по умолчанию `ru`
- При переключении — все страницы перерисовываются

### Дизайн-система

Primary #2D4A3E, accent #4A8C6F, bg #F0F5F2. Адаптивный (mobile-first). Sidebar collapsible.

---

## Секция 9 (замените целиком):

## 9. Что сделано и что осталось

### Сделано (Фаза 1+)

| Компонент | Статус | Детали |
|-----------|--------|--------|
| Aurora PostgreSQL + RDS Proxy | ✅ | 10 таблиц, 15 ENUM, 25+ индексов |
| Cognito User Pool | ✅ | email+password, custom:role, 2 пользователя |
| Lambda CRUD (listings) | ✅ | create, query (v2 с status), get, update, delete |
| Lambda медиа | ✅ | upload (presigned), manage (primary/delete) |
| Lambda админ | ✅ | users-list, users-update, admin-stats, users-sync |
| API Gateway | ✅ | 13 маршрутов, Cognito authorizer, CORS |
| Фронтенд: портал | ✅ | Поиск, фильтры, карточки, галерея, Google Maps |
| Фронтенд: админка | ✅ | Auth, дашборд, модерация, пользователи, объекты, wizard |
| Gemini AI поиск | ✅ | Разбор NL-запросов → фильтры |
| Мультиязычность | ✅ | RU/UZ/EN/TG, 160 ключей |
| Загрузка фото | ✅ | Presigned URL, primary, paste, планировка |
| Seed Data | ✅ Частично | 20 объектов спарсено с OLX.uz |
| Пользователи | ✅ | admin (sb@unilayer.solutions), agent (sergey.belets@mail.ru) |

### Не сделано

| Этап | Статус | Что нужно |
|------|--------|-----------|
| AI автоперевод контента | ⬜ | Gemini → title_uz/en, description_uz/en при создании |
| AI Search (Фаза 2) | ⬜ | Embeddings, pgvector, GLM/Kimi интеграция |
| Мониторинг | ⬜ | CloudWatch Dashboard, SNS алерты |
| pgvector + PostGIS | ⬜ | CREATE EXTENSION в Aurora |
| CI/CD | ⬜ | GitHub Actions |
| Staging | ⬜ | staging.ubdoz.unilayer.solutions |
| Media thumbnails | ⬜ | Lambda на S3 trigger для генерации thumbnail |
| CMS застройщика | ⬜ | Фаза 3 |

---

## Секция 11 (замените целиком):

## 11. Структура проекта

### Backend (Lambda, 13 функций)

```
Lambda Functions (ubdoz-dev-*):
├── health              — GET /health
├── listings-create     — POST /listings
├── listings-query      — POST /listings/query (v2: status, ownerId)
├── listings-get        — GET /listings/{id}
├── listings-update     — PUT /listings/{id}
├── listings-delete     — DELETE /listings/{id}
├── media-upload        — POST /media/upload
├── media-manage        — PUT/DELETE /media/{id}
├── users-sync          — POST /auth/sync
├── users-list          — GET /admin/users
├── users-update        — PUT /admin/users/{id}
├── admin-stats         — GET /admin/stats
└── migrate             — SQL migrations

Common Layer:
├── nodejs/utils/db.mjs        — PostgreSQL через RDS Proxy + Secrets Manager
├── nodejs/utils/response.mjs  — CORS response helpers (ok/err)
└── nodejs/node_modules/       — pg, @aws-sdk/*
```

### Frontend (S3 → CloudFront)

```
s3://ubdoz-dev-frontend/
├── index.html                — публичный портал
├── admin.html                — админ-панель
├── css/
│   ├── style.css             — стили портала (302 строки)
│   └── admin.css             — стили админки (532 строки)
└── js/
    ├── app.js                — портал: Gemini AI, галерея, Maps (~155 строк)
    ├── admin.js              — админка: auth, CRUD, медиа (~470 строк)
    ├── i18n.js               — переводы 4 языка (~250 строк)
    └── aws-sdk-2.1693.0.min.js — AWS SDK v2
```

---

*Документ обновлён: 26 апреля 2026 | Версия: 2.0*
*13 Lambda, 13 API-маршрутов, 2 пользователя, 20 объектов, 4 языка*
