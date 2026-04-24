# UBDOZ — Описание развёрнутого решения

**Проект:** UYA.UZ (dev-окружение: ubdoz.unilayer.solutions)
**Дата развёртывания:** 21 апреля 2026
**Регион AWS:** eu-north-1 (Stockholm)
**Аккаунт:** 026243802561

---

## 1. Что это

UBDOZ — тестовый портал недвижимости Узбекистана с AI-поиском на естественном языке. Пользователь описывает желаемое жильё обычными словами на русском, узбекском или английском — и получает релевантные результаты вместо сотен нерелевантных объявлений.

Текущий деплой — это Фаза 1 (фундамент): полностью рабочий CRUD-API для объявлений, аутентификация, медиа-хранилище и SPA-фронтенд. AI-поиск (Фаза 2) будет добавлен поверх этой инфраструктуры.

---

## 2. Точки входа

| Адрес | Назначение | Статус |
|-------|------------|--------|
| https://ubdoz.unilayer.solutions | Фронтенд (SPA) | ✅ Работает |
| https://api.ubdoz.unilayer.solutions | REST API (v1) | ✅ Работает |
| https://cdn.ubdoz.unilayer.solutions | CDN для медиа (фото/видео) | ✅ Работает |

---

## 3. Архитектура — обзор

```
┌──────────────┐     ┌──────────────────┐     ┌──────────────────┐
│   Браузер    │────▶│  CloudFront CDN  │────▶│  S3: Frontend    │
│  (SPA)       │     │  ubdoz.unilayer  │     │  ubdoz-dev-      │
└──────┬───────┘     └──────────────────┘     │  frontend        │
       │                                       └──────────────────┘
       │ API calls
       ▼
┌──────────────────┐     ┌──────────────────┐
│  API Gateway     │────▶│  Lambda (VPC)    │
│  api.ubdoz.      │     │  6 функций       │
│  unilayer.       │     │  + Common Layer  │
└──────────────────┘     └────────┬─────────┘
                                  │
                    ┌─────────────┼─────────────┐
                    ▼             ▼             ▼
             ┌───────────┐ ┌───────────┐ ┌───────────┐
             │ RDS Proxy │ │ Secrets   │ │ S3 Media  │
             │           │ │ Manager   │ │ ubdoz-dev │
             └─────┬─────┘ └───────────┘ │ -media    │
                   ▼                      └─────┬─────┘
             ┌───────────┐                      │
             │  Aurora    │               ┌─────▼─────┐
             │PostgreSQL  │               │CloudFront │
             │Serverless  │               │cdn.ubdoz. │
             │  v2        │               └───────────┘
             └───────────┘
             ┌───────────┐
             │ DynamoDB   │
             │ Sessions   │
             └───────────┘
             ┌───────────┐
             │ Cognito    │
             │ User Pool  │
             └───────────┘
```

---

## 4. CDK-стеки — что задеплоено

Инфраструктура управляется через AWS CDK (TypeScript). Всего 8 стеков:

### 4.1 UbdozDnsCertStack

Два SSL-сертификата для HTTPS:

| Сертификат | Регион | Домены | ARN |
|------------|--------|--------|-----|
| API Certificate | eu-north-1 | api.ubdoz.unilayer.solutions | arn:aws:acm:eu-north-1:026243802561:certificate/5f6d17a7-7119-4536-be72-3baf0779bd28 |
| CloudFront Certificate | us-east-1 | ubdoz.unilayer.solutions, *.ubdoz.unilayer.solutions | arn:aws:acm:us-east-1:026243802561:certificate/4c79c4db-d511-4f66-9ff1-5e8861c75209 |

DNS-записи создаются в существующей hosted zone `unilayer.solutions` (Z00693831JQTSF224MF4I) — вариант B из плана (записи напрямую, без делегирования NS).

### 4.2 UbdozNetworkStack

| Ресурс | Значение |
|--------|----------|
| VPC | vpc-0d63a5b250e807487, 2 AZ |
| Public subnets (2) | Для NAT Gateway, ALB |
| Private subnets with egress (2) | Для Lambda (доступ к интернету через NAT) |
| Private isolated subnets (2) | Для Aurora (без доступа к интернету) |
| NAT Gateway | 1 шт. (dev — экономия, prod — 2) |
| Security Group: Lambda | sg-0fa861ae034a2d570 |
| VPC Endpoints | S3 (gateway), DynamoDB (gateway), Secrets Manager (interface) |

VPC Endpoints экономят на NAT-трафике: обращения к S3, DynamoDB и Secrets Manager идут внутри AWS, минуя NAT Gateway.

### 4.3 UbdozDatabaseStack

**Aurora PostgreSQL Serverless v2:**

| Параметр | Значение |
|----------|----------|
| Engine | Aurora PostgreSQL 16.6 |
| Min ACU | 0.5 (~$45/мес при простое) |
| Max ACU | 4 (dev-ограничение; prod: 16) |
| Cluster endpoint | ubdozdatabasestack-auroracluster23d869c0-jpmss1qfzibd.cluster-cdq0228ei64g.eu-north-1.rds.amazonaws.com |
| Database name | ubdoz_dev |
| Credentials | Secrets Manager: ubdoz-dev-aurora-credentials |

**RDS Proxy:**

| Параметр | Значение |
|----------|----------|
| Endpoint | ubdoz-dev-proxy.proxy-cdq0228ei64g.eu-north-1.rds.amazonaws.com |
| TLS | Required |
| Назначение | Connection pooling для Lambda (избегаем исчерпания соединений) |

**DynamoDB:**

| Параметр | Значение |
|----------|----------|
| Table | ubdoz-dev-sessions |
| Partition key | sessionId (String) |
| Billing | PAY_PER_REQUEST |
| TTL | expiresAt (для автоочистки сессий AI-чата) |

### 4.4 UbdozAuthStack

| Параметр | Значение |
|----------|----------|
| User Pool ID | eu-north-1_wmN5OAbun |
| Client ID | 56qp1102ceigujq0vsi121h61k |
| Self-signup | Enabled |
| Sign-in | Email + Phone |
| Password policy | min 8, lowercase + digit |
| Token TTL | Access/ID: 1 час, Refresh: 30 дней |
| Custom attributes | role (buyer/agent/developer/admin), locale (uz/ru/en) |
| OAuth callbacks | https://ubdoz.unilayer.solutions/auth/callback, http://localhost:3000/auth/callback |

### 4.5 UbdozMediaStack

| Ресурс | Значение |
|--------|----------|
| S3 Bucket | ubdoz-dev-media |
| CloudFront | d2qap53fj3bf55.cloudfront.net → cdn.ubdoz.unilayer.solutions |
| CORS | PUT/POST с ubdoz.unilayer.solutions и localhost:3000 |
| Access | Origin Access Control (OAC) — бакет закрыт, доступ только через CloudFront |

### 4.6 UbdozApiStack

**6 Lambda-функций** — все в VPC (private-lambda subnets), с общим Lambda Layer (pg, aws-sdk):

| Функция | Метод | Путь | Auth | Описание |
|---------|-------|------|------|----------|
| ubdoz-dev-health | GET | /health | — | Health check, проверяет подключение к Aurora |
| ubdoz-dev-listings-get | GET | /listings/{id} | — | Полная карточка с media, POI, external areas (JOINs) |
| ubdoz-dev-listings-query | POST | /listings/query | — | Поиск с фильтрами, сортировкой, пагинацией |
| ubdoz-dev-listings-create | POST | /listings | Cognito | Создание объявления (status: moderation) |
| ubdoz-dev-listings-delete | DELETE | /listings/{id} | Cognito | Мягкое удаление (status: archived) |
| ubdoz-dev-media-upload | POST | /media/upload | Cognito | Presigned URL для загрузки фото/видео в S3 |

**Lambda Layer** (`CommonLayer`): pg@8.13, @aws-sdk/client-secrets-manager, @aws-sdk/client-s3, @aws-sdk/s3-request-presigner + утилиты db.mjs (пул соединений через Secrets Manager) и response.mjs (CORS-обёртки).

**API Gateway:**

| Параметр | Значение |
|----------|----------|
| API ID | avxad9i0r6 |
| Stage | v1 |
| Execute URL | https://avxad9i0r6.execute-api.eu-north-1.amazonaws.com/v1/ |
| Custom domain | https://api.ubdoz.unilayer.solutions |
| Throttling | 100 req/sec, burst 200 |
| CORS | ubdoz.unilayer.solutions, localhost:3000 |
| Authorizer | Cognito (для POST /listings, DELETE /listings/{id}, POST /media/upload) |

### 4.7 UbdozFrontendStack

| Ресурс | Значение |
|--------|----------|
| S3 Bucket | ubdoz-dev-frontend |
| CloudFront Distribution | E18BQ62908VJBY |
| Domain | https://ubdoz.unilayer.solutions |
| SPA fallback | 403/404 → /index.html (200) |

Деплой фронтенда вручную:
```bash
aws s3 sync ./frontend/ s3://ubdoz-dev-frontend/ --delete
aws cloudfront create-invalidation --distribution-id E18BQ62908VJBY --paths "/*"
```

### 4.8 UbdozMigrateStack

Вспомогательная Lambda `ubdoz-dev-migrate` для применения SQL-миграций к Aurora через RDS Proxy. Миграция 001_init.sql выполнена успешно (39 SQL-выражений, 0 ошибок).

---

## 5. Схема базы данных

Миграция создала следующие таблицы и объекты:

**ENUM-типы:** listing_status, listing_type, property_type, address_type, building_type, condition_type, finish_type, heating_type, hot_water_type, lobby_type, media_type, user_role, currency_type, developer_plan, analytics_event_type.

**Таблицы:**

| Таблица | Назначение | Ключевые поля |
|---------|------------|---------------|
| users | Пользователи (= Cognito sub) | user_id, role, email, phone, name, locale |
| developers | Застройщики | developer_id, name_ru/uz/en, plan, verified |
| listings | Объявления (главная) | listing_id, status, listing_type, property_type, owner_id, title_ru/uz/en, price_usd/som, city_slug, district, bedrooms, area_total, floor_current/total, и 30+ полей характеристик |
| listing_external_areas | Балконы, террасы, паркинг | listing_id, type, area_sqm, enclosed |
| listing_floors | Поэтажные планы | listing_id, floor_number, area_sqm, floor_plan_url |
| listing_poi | Точки интереса рядом | listing_id, poi_type, name, distance_m |
| media | Фото/видео | media_id, listing_id, type, url, s3_key, is_primary, sort_order |
| favorites | Избранное | user_id + listing_id (PK) |
| analytics | События | event_type (view/contact/search/favorite), listing_id, metadata JSONB |
| translation_cache | Кеш переводов UI | cache_key, source/target locale, translated_text, expires_at |

**Индексы:**

- `idx_listings_search` — составной (city_slug, property_type, listing_type, price_usd, bedrooms) WHERE status='active'
- `idx_listings_moderation` — очередь модерации
- `idx_media_listing` — медиа по listing + sort_order
- `idx_analytics_listing`, `idx_analytics_developer` — для агрегации аналитики
- и 10+ вспомогательных индексов

---

## 6. API — рабочие эндпоинты

Все эндпоинты отвечают на базовом URL `https://api.ubdoz.unilayer.solutions`.

### GET /health
Возвращает статус API и подключение к БД.

### POST /listings/query
Поиск объявлений с фильтрами. Поддерживает: propertyType, listingType, priceUSD (min/max), bedrooms (min), location.citySlug, location.district. Сортировка: price_asc/desc, created_at_asc/desc, area_desc. Пагинация: page + limit.

### GET /listings/{id}
Полная карточка объявления с JOIN на media, listing_poi, listing_external_areas.

### POST /listings (auth required)
Создание объявления. Принимает все поля listings. Статус — moderation. Возвращает listing_id.

### DELETE /listings/{id} (auth required)
Мягкое удаление — status → archived. Только владелец.

### POST /media/upload (auth required)
Генерирует presigned S3 URL для загрузки файла. Проверяет лимит 50 файлов на объявление, MIME-тип (jpeg, png, webp, mp4), размер (до 500 МБ).

---

## 7. Фронтенд

Статический SPA (vanilla HTML/CSS/JS), раздаётся через CloudFront из S3. Структура:

```
frontend/
├── index.html      — главная страница с поиском
├── css/style.css   — стили (дизайн-система из pitch deck)
└── js/app.js       — логика: поиск, фильтры, карточки, модалка деталей
```

Функциональность: поиск с фильтрами (тип, сделка, цена, комнаты, сортировка), grid карточек, детальный просмотр в модалке, пагинация, индикатор статуса API.

Дизайн-система: primary #2D4A3E, accent #4A8C6F, bg #F0F5F2. Адаптивный (mobile-first).

---

## 8. Оценка стоимости (ежемесячно)

| Ресурс | Оценка | Комментарий |
|--------|--------|-------------|
| Aurora Serverless v2 (0.5 ACU idle) | ~$45 | Основная статья при простое |
| RDS Proxy | ~$15 | Фиксированная |
| NAT Gateway | ~$32 + трафик | 1 AZ; самая дорогая статья |
| DynamoDB (on-demand) | ~$1 | Минимальная нагрузка |
| S3 (media + frontend) | ~$5 | Seed data |
| CloudFront (3 distributions) | ~$5 | Минимальный трафик |
| Lambda | ~$1 | Dev нагрузка |
| Cognito | $0 | Free tier |
| Secrets Manager | ~$2 | 1 секрет |
| Route 53 | ~$1 | Записи в существующей зоне |
| ACM | $0 | Сертификаты бесплатны |
| **Итого** | **~$107/мес** | |

---

## 9. Что ещё не сделано (из плана)

| Этап | Статус | Что нужно |
|------|--------|-----------|
| Мониторинг (Этап 8) | ⬜ Не начат | CloudWatch Dashboard, SNS алерты |
| Seed Data (Этап 9) | ⬜ Не начат | 500 листингов, 20 агентов, placeholder-фото |
| pgvector + PostGIS | ⬜ Не включены | Расширения в Aurora (CREATE EXTENSION) |
| AI Search (Фаза 2) | ⬜ Не начат | Интеграция GLM/Kimi/MiniMax, embeddings |
| CI/CD | ⬜ Не начат | GitHub Actions для автодеплоя |
| Staging окружение | ⬜ Не начат | staging.ubdoz.unilayer.solutions |

---

## 10. Как продолжить работу

### Деплой фронтенда

```bash
aws s3 sync ./frontend/ s3://ubdoz-dev-frontend/ --delete
aws cloudfront create-invalidation --distribution-id E18BQ62908VJBY --paths "/*"
```

### Обновить Lambda-код

```bash
cd ~/ubdoz/infra
npm run build && cdk deploy UbdozApiStack
```

### Применить новую миграцию

```bash
# Обновить файл ~/ubdoz/backend/lambda/migrate/002_xxx.sql
# Пересобрать MigrateStack
cdk deploy UbdozMigrateStack
# Запустить
aws lambda invoke --function-name ubdoz-dev-migrate --payload '{}' /tmp/result.json --region eu-north-1
cat /tmp/result.json
```

### Полный редеплой всей инфраструктуры

```bash
cd ~/ubdoz/infra
npm run build && cdk deploy --all --require-approval broadening
```

### Удалить всё

```bash
cd ~/ubdoz/infra
cdk destroy --all
```

---

## 11. Структура проекта на диске (CloudShell)

```
~/ubdoz/
├── infra/                          # CDK-проект (TypeScript)
│   ├── bin/infra.ts                # Entry point — все стеки
│   ├── lib/
│   │   ├── dns-cert-stack.ts       # SSL-сертификаты
│   │   ├── network-stack.ts        # VPC, subnets, NAT, endpoints
│   │   ├── database-stack.ts       # Aurora, RDS Proxy, DynamoDB
│   │   ├── auth-stack.ts           # Cognito User Pool
│   │   ├── media-stack.ts          # S3 media + CloudFront CDN
│   │   ├── api-stack.ts            # Lambda + API Gateway
│   │   ├── frontend-stack.ts       # S3 frontend + CloudFront
│   │   └── migrate-helper.ts       # Lambda для SQL-миграций
│   ├── package.json
│   └── tsconfig.json
├── backend/
│   ├── lambda/
│   │   ├── health/index.mjs
│   │   ├── listings-get/index.mjs
│   │   ├── listings-query/index.mjs
│   │   ├── listings-create/index.mjs
│   │   ├── listings-delete/index.mjs
│   │   ├── media-upload/index.mjs
│   │   └── migrate/index.mjs + 001_init.sql
│   ├── layers/common/nodejs/
│   │   ├── utils/db.mjs            # DB connection pool через Secrets Manager
│   │   ├── utils/response.mjs      # CORS response helpers
│   │   ├── package.json
│   │   └── node_modules/           # pg, aws-sdk
│   └── migrations/
│       └── 001_init.sql            # Полная схема БД
└── frontend/
    ├── index.html
    ├── css/style.css
    └── js/app.js
```

---

*Документ сгенерирован: 21 апреля 2026 | Версия инфраструктуры: 1.0*
*Основан на: 14_DEPLOYMENT_PLAN.md, фактические значения из AWS CloudFormation outputs*
