# AbodUz — AI-Powered Real Estate Portal for Uzbekistan

> **abod.uz** · AI-поиск недвижимости на рынке Узбекистана · RU / UZ / EN

---

## 🏠 О проекте

**AbodUz** (abod.uz) — современный портал недвижимости для Узбекистана с AI-поиском на естественном языке. Платформа позволяет покупателям, агентам и застройщикам работать с объявлениями в едином пространстве — от поиска квартиры по фразе «80k уютная с горным видом» до batch-импорта тысяч объектов через CLI.

**Ключевые отличия от OLX.uz, Realtor.uz:**
- 🤖 AI-поиск на русском, узбекском, таджикском и английском
- 📍 Геопоиск через PostGIS — объекты рядом с нужной точкой или станцией метро
- 🏗 CMS для застройщиков с BIM/CAD-интеграцией (roadmap)
- 🌐 Полная мультиязычность (RU / UZ / EN) с AI-переводом

---

## 📊 Рынок

| Показатель | Значение |
|---|---|
| Объём рынка недвижимости Узбекистана | $18.9B |
| Рост YoY | 15.8% |
| Онлайн-проникновение | <20% |
| Население | 36M+ (2025) |

---

## ✨ Функциональность

### Портал (uya.uz / abod.uz)
- Каталог с фильтрами: тип, цена, комнаты, район, метро, POI
- AI-поиск: NL-запрос → структурированные фильтры → SQL + pgvector similarity
- Карта на Yandex Maps / OpenStreetMap с геокластеризацией
- Карточка объекта: медиа, POI, планировки, AI-summary, Schema.org JSON-LD для SEO
- Избранное, аналитика просмотров и конверсий

### Личный кабинет (cabinet)
- 6-шаговый мастер создания объявления
- Drag & drop загрузка медиа (до 50 файлов)
- AI-теги и авто-генерация описаний

### CMS застройщика (developer)
- Управление несколькими объектами и корпусами
- Bulk-импорт через JSON/CSV (drag & drop)
- Аналитика: просмотры, контакты, конверсия

### Admin
- Модерация объявлений
- SQL-аналитика, управление пользователями

### CLI (uya-cli)
```bash
npm install -g uya-cli
uya-cli upload --file objects.json --token API_KEY
uya-cli upload --dir ./listings --recursive
uya-cli status --jobId JOB_UUID
```

---

## 🤖 AI Search

Архитектура AI-поиска:

```
Запрос пользователя
    ↓
Lambda ai-search
    ↓
GLM (z.ai) → структурированные фильтры JSON
    ↓ (fallback: Kimi K2.5 → MiniMax → GPT-4o-mini)
SQL WHERE + pgvector similarity
    ↓ RDS Proxy
Aurora PostgreSQL (pgvector + PostGIS)
    ↓
Результаты + suggestedClarifications
```

**Поддерживаемые модели:** GLM (primary), Kimi K2.5, MiniMax, GPT-4o-mini

---

## 🏗 Архитектура

### Стек

| Слой | Технология |
|---|---|
| Frontend | Vanilla HTML/CSS/JS SPA → React + Next.js (SSR) |
| Backend | AWS Lambda (Node.js 20) |
| База данных | Aurora PostgreSQL 16 Serverless v2 (pgvector, PostGIS) |
| Кэш / сессии | DynamoDB (on-demand, TTL) |
| Хранилище медиа | S3 + CloudFront CDN |
| Аутентификация | AWS Cognito (email, SMS OTP) |
| Инфраструктура | AWS CDK (TypeScript), eu-north-1 (Stockholm) |
| API | AWS API Gateway REST (v1) |

### Эндпоинты

| URL | Назначение |
|---|---|
| `https://ubdoz.unilayer.solutions` | SPA (dev) |
| `https://api.ubdoz.unilayer.solutions` | REST API v1 |
| `https://cdn.ubdoz.unilayer.solutions` | CDN медиа |

### CDK-стеки

| Стек | Описание |
|---|---|
| `UbdozDnsCertStack` | SSL-сертификаты ACM (us-east-1 + eu-north-1) |
| `UbdozNetworkStack` | VPC, суbnets, NAT Gateway, VPC Endpoints |
| `UbdozDatabaseStack` | Aurora PostgreSQL, RDS Proxy, DynamoDB |
| `UbdozAuthStack` | Cognito User Pool |
| `UbdozMediaStack` | S3 media bucket, CloudFront CDN |
| `UbdozApiStack` | Lambda functions, API Gateway |
| `UbdozFrontendStack` | S3 frontend, CloudFront SPA |
| `UbdozMigrateStack` | Lambda-миграция SQL-схемы |

### API Lambda-функции

| Функция | Метод | Маршрут | Описание |
|---|---|---|---|
| `listings-get` | GET | `/listings/:id` | Объявление + медиа + POI |
| `listings-query` | POST | `/listings/query` | Фильтрация и поиск |
| `listings-create` | POST | `/listings` | Создание (Cognito auth) |
| `listings-delete` | DELETE | `/listings/:id` | Архивирование (Cognito auth) |
| `media-upload` | POST | `/media/upload` | Presigned URL для S3 (Cognito auth) |
| `health` | GET | `/health` | Health check + Aurora ping |

---

## 🗄 Схема базы данных

**PostgreSQL расширения:** `uuid-ossp`, `pgvector`, `postgis`

**Основные таблицы:**
- `users` — покупатели, агенты, застройщики, администраторы
- `developers` — застройщики (RU/UZ/EN, логотип, план подписки)
- `listings` — объявления (30+ полей: геопозиция, параметры, AI-summary, embeddings)
- `listing_external_areas` — балконы, террасы, паркинг
- `listing_floors` — поэтажные планы
- `listing_poi` — школы, больницы, ТЦ, мечети рядом
- `media` — фото, видео, виртуальные туры
- `favorites` — избранное пользователей
- `analytics` — события: просмотр, контакт, поиск, избранное
- `translation_cache` — AI-переводы с TTL 30 дней

**DynamoDB:**
- `ubdoz-dev-sessions` — AI-чат сессии (TTL 30 мин)

---

## 📁 Структура проекта

```
ubdoz/
├── infra/                          # AWS CDK (TypeScript)
│   ├── bin/infra.ts
│   └── lib/
│       ├── dns-cert-stack.ts
│       ├── network-stack.ts
│       ├── database-stack.ts
│       ├── auth-stack.ts
│       ├── media-stack.ts
│       ├── api-stack.ts
│       ├── frontend-stack.ts
│       └── migrate-helper.ts
├── backend/
│   └── lambda/
│       ├── health/
│       ├── listings-get/
│       ├── listings-query/
│       ├── listings-create/
│       ├── listings-delete/
│       ├── media-upload/
│       ├── migrate/
│       │   └── migrations/001_init.sql
│       └── layers/common/nodejs/
│           ├── utils/db.mjs
│           └── utils/response.mjs
└── frontend/
    ├── index.html
    ├── css/style.css
    └── js/app.js
```

---

## 🚀 Деплой

### Полный деплой
```bash
cd ubdoz/infra
npm run build
cdk deploy --all --require-approval broadening
```

### Деплой фронтенда
```bash
aws s3 sync ./frontend s3://ubdoz-dev-frontend --delete
aws cloudfront create-invalidation --distribution-id E18BQ62908VJBY --paths "/*"
```

### Деплой Lambda
```bash
cd ubdoz/infra
npm run build
cdk deploy UbdozApiStack
```

### Миграция базы данных
```bash
# Добавить новый .sql файл в migrations/
cdk deploy UbdozMigrateStack
aws lambda invoke \
  --function-name ubdoz-dev-migrate \
  --payload '{}' /tmp/result.json \
  --region eu-north-1
cat /tmp/result.json
```

### Уничтожение стеков
```bash
cdk destroy --all
```

---

## 💰 Ориентировочные расходы AWS (dev)

| Сервис | ~$/мес |
|---|---|
| Aurora Serverless v2 (0.5 ACU idle) | $45 |
| RDS Proxy | $15 |
| NAT Gateway | $32 |
| DynamoDB (on-demand) | $1 |
| S3 (media + frontend) | $5 |
| CloudFront (3 distributions) | $5 |
| Lambda | $1 |
| Cognito | $0 (free tier) |
| Secrets Manager | $2 |
| Route 53 | $1 |
| ACM | $0 |
| **Итого** | **~$107/мес** |

---

## 🗺 Roadmap

| Этап | Период | Цели |
|---|---|---|
| **H1 MVP** | M1–M6 | Портал, кабинет, AI-поиск |
| **H2 Growth** | M6–M18 | 20K объявлений, CMS, мобильное приложение |
| **H3 Scale** | M18+ | BIM/CAD-интеграция, аналитика, MLS |

---

## 🔐 Безопасность

- Cognito JWT для всех защищённых эндпоинтов
- API Gateway rate limiting: 100 req/sec, burst 200
- S3 Presigned URLs с TTL 15 мин
- Aurora: шифрование at-rest (AES-256), TLS in-transit
- RDS Proxy с IAM-аутентификацией
- SQL prepared statements (защита от инъекций)
- MIME-валидация загружаемых файлов

---

## 🌍 Мультиязычность

Поддерживаемые языки: **RU, UZ, EN**

AI-переводы через GLM → кэш в PostgreSQL (`translation_cache`, TTL 30 дней). Все текстовые поля объявлений хранятся в трёх языковых версиях (`title_ru`, `title_uz`, `title_en`).

---

*Версия документа: 1.0 · Апрель 2026*
