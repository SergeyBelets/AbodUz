# 08. DevOps и инфраструктура

> **Изменения v2.0:** Aurora PostgreSQL Serverless v2 вместо DynamoDB (основное хранилище). DynamoDB остаётся для AI-сессий. Добавлены: RDS Proxy, миграции схемы, бэкапы PostgreSQL.

## Окружения

| Окружение | URL | Назначение | Данные |
|-----------|-----|------------|--------|
| `dev` | dev.abod.uz | Разработка, эксперименты | Seed data (синтетические) |
| `staging` | staging.abod.uz | Предрелизное тестирование | Копия prod (анонимизированная) |
| `prod` | abod.uz | Продакшен | Реальные данные |

### Изоляция окружений

Каждое окружение — отдельный AWS-аккаунт (или как минимум отдельные ресурсы с префиксами). Aurora кластеры, DynamoDB-таблицы, S3-бакеты, Lambda-функции, Cognito User Pool — всё отдельное.

## CDK-стеки (AWS CDK / TypeScript)

```
abod-cdk/
├── bin/
│   └── app.ts                    # Entry point, окружения
├── lib/
│   ├── database-stack.ts         # Aurora PostgreSQL Serverless v2, RDS Proxy, Security Groups
│   ├── sessions-stack.ts         # DynamoDB: sessions (AI-чат)
│   ├── auth-stack.ts             # Cognito User Pool, клиенты, триггеры
│   ├── api-stack.ts              # API Gateway (REST + WebSocket), маршруты
│   ├── lambda-stack.ts           # Все Lambda-функции, IAM-роли, layers
│   ├── media-stack.ts            # S3 бакет, CloudFront дистрибуция, media-process trigger
│   ├── ai-stack.ts               # Secrets Manager (API-ключи AI), конфигурация fallback
│   ├── monitoring-stack.ts       # CloudWatch dashboards, алерты, SNS topics
│   └── cdn-stack.ts              # CloudFront для фронтенда (SPA), S3 origin
├── lambda/
│   ├── ai-search/
│   ├── ai-chat/
│   ├── listings-query/
│   ├── listing-get/
│   ├── listing-upsert/
│   ├── listing-delete/
│   ├── media-upload/
│   ├── media-process/
│   ├── batch-import/
│   ├── embedding-update/
│   ├── ui-translate/
│   ├── user-auth/
│   ├── analytics-write/
│   └── analytics-query/
├── migrations/                    # SQL-миграции схемы
│   ├── 001_init.sql
│   ├── 002_pgvector.sql
│   ├── 003_postgis.sql
│   └── ...
└── test/
```

### Зависимости между стеками

```
database-stack (Aurora + RDS Proxy)
    ↓
sessions-stack (DynamoDB)
    ↓
auth-stack → lambda-stack → api-stack
    ↓              ↓
media-stack    ai-stack
    ↓
cdn-stack
    ↓
monitoring-stack (зависит от всех)
```

### database-stack: ключевые ресурсы

| Ресурс | Конфигурация |
|--------|-------------|
| Aurora Cluster | PostgreSQL 16, Serverless v2 |
| ACU range | Min: 0.5, Max: 16 (auto-scaling) |
| RDS Proxy | IAM-аутентификация, connection pooling |
| Security Group | Lambda SG → RDS SG (порт 5432) |
| Расширения | pgvector, PostGIS, uuid-ossp |
| Parameter Group | `shared_preload_libraries = 'pg_stat_statements'` |

## Миграции схемы

### Инструмент

Drizzle Kit (или Prisma Migrate, или raw SQL с версионированием).

### Процесс

```bash
# Генерация миграции
npx drizzle-kit generate

# Применение на dev
npx drizzle-kit push --config=drizzle.dev.config.ts

# Применение на staging/prod (через CI/CD)
npx drizzle-kit migrate --config=drizzle.prod.config.ts
```

### Правила миграций

1. Миграции только forward — откат через новую миграцию
2. Никогда не удалять колонки сразу — сначала deprecate (перестать писать), потом удалить через 2 релиза
3. ALTER TABLE с `IF NOT EXISTS` для идемпотентности
4. Большие миграции данных — отдельным скриптом, не в DDL

## CI/CD (GitHub Actions)

### Pipeline

```yaml
# .github/workflows/deploy.yml
trigger:
  push:
    branches: [main, staging, dev]

jobs:
  test:
    - npm run lint
    - npm run test:unit
    - npm run test:integration (только staging/prod)

  migrate:
    - npx drizzle-kit migrate (применение SQL-миграций)
    - Только после успешных тестов
    - На prod — с ручным подтверждением

  build:
    - npm run build (фронтенд)
    - cdk synth

  deploy:
    - dev:     автоматически при push в dev
    - staging: автоматически при push в staging
    - prod:    ручное подтверждение (manual approval)
    
  post-deploy:
    - smoke tests (health check эндпоинтов)
    - e2e tests (только staging)
    - уведомление в Slack/Telegram
```

### Стратегия деплоя

| Компонент | Стратегия | Откат |
|-----------|-----------|-------|
| Lambda | Версионирование + alias (live) | Переключение alias на предыдущую версию |
| Фронтенд | S3 + CloudFront invalidation | Деплой предыдущего билда |
| PostgreSQL схема | Forward-only миграции | Новая миграция-откат |
| API Gateway | Stage deployment | Переключение на предыдущий stage |

### Branching

```
main ────────── prod
  └── staging ── staging
       └── dev ── dev
           └── feature/* ── PR в dev
```

## Мониторинг и алерты

### CloudWatch Dashboards

**Dashboard: abod-overview**

| Виджет | Метрика | Источник |
|--------|---------|----------|
| API Latency (p50/p95/p99) | API Gateway | API Gateway metrics |
| AI Search Latency | ai-search Lambda duration | Lambda metrics |
| Error Rate | 4xx + 5xx / total | API Gateway metrics |
| Lambda Concurrent Executions | Текущее / лимит 50 | Lambda metrics |
| Aurora ACU Utilization | Текущие ACU / макс. 16 | RDS metrics |
| Aurora Connections | Активные / макс. через Proxy | RDS Proxy metrics |
| DB Query Latency (p95) | SELECT/INSERT duration | RDS Performance Insights |
| S3 Storage | Общий объём медиа | S3 metrics |
| AI Provider Health | Успешные / неуспешные вызовы | Custom metric |

### Алерты (SNS → Email / Telegram)

| Алерт | Условие | Severity | Действие |
|-------|---------|----------|----------|
| High Error Rate | 5xx > 5% за 5 мин | P1 | Немедленное расследование |
| AI Search Slow | p95 > 5 сек за 10 мин | P2 | Проверить AI-провайдеров |
| All AI Providers Down | Все 4 провайдера fail | P1 | Включить fallback-режим (см. Runbook) |
| Lambda Throttle | Throttles > 0 за 1 мин | P2 | Запросить увеличение лимита |
| Aurora High ACU | ACU > 12 (75%) за 10 мин | P2 | Проверить медленные запросы |
| Aurora Connections Saturated | Connections > 80% max | P2 | Проверить connection leaks |
| DB Replication Lag | Lag > 1 сек | P2 | Проверить нагрузку на writer |
| Media Upload Fail | Ошибки upload > 10% за 10 мин | P2 | Проверить S3 / presigned URL |
| High AI Cost | Дневной расход > $X | P3 | Ревью AI-использования |
| Certificate Expiry | < 14 дней до истечения | P3 | Обновить сертификат |

## Бэкапы

### Aurora PostgreSQL

| Параметр | Значение |
|----------|----------|
| Automated backups | Включены, retention 7 дней |
| Point-in-time Recovery | Включён (до 5 мин гранулярность) |
| Manual snapshots | Еженедельно (воскресенье 03:00 UTC+5) |
| Cross-region snapshot | Не требуется на MVP (один регион) |
| pg_dump (логический бэкап) | Еженедельно, хранится в S3 |

### DynamoDB (сессии)

| Параметр | Значение |
|----------|----------|
| Point-in-time Recovery | Включён (на всякий случай) |
| Данные эфемерные | TTL 30 мин, потеря некритична |

### S3 (медиа)

| Параметр | Значение |
|----------|----------|
| Versioning | Включён |
| Lifecycle | Переход в S3 Glacier через 180 дней для архивных объектов |
| Cross-region replication | Не требуется на MVP |

### Cognito

| Параметр | Значение |
|----------|----------|
| Бэкап | Экспорт пользователей через Cognito API (еженедельно) |

## Секреты и конфигурация

| Секрет | Хранилище | Ротация |
|--------|-----------|---------|
| AI API ключи (GLM, Kimi, MiniMax, OpenAI) | AWS Secrets Manager | Ручная, по запросу провайдера |
| Aurora master password | AWS Secrets Manager | Автоматическая (через CDK) |
| Cognito App Client Secret | AWS Secrets Manager | При компрометации |
| SES SMTP credentials | AWS Secrets Manager | Ежегодно |

### Переменные окружения Lambda

Хранятся в CDK как `environment` блоки. Не содержат секретов — секреты читаются из Secrets Manager в runtime.

```
DATABASE_PROXY_ENDPOINT=abod-prod-proxy.proxy-xxxx.ap-south-1.rds.amazonaws.com
DATABASE_NAME=abod_prod
DATABASE_SECRETS_ARN=arn:aws:secretsmanager:...
DYNAMODB_TABLE_SESSIONS=abod-prod-sessions
S3_BUCKET_MEDIA=abod-prod-media
AI_SECRETS_ARN=arn:aws:secretsmanager:...
COGNITO_USER_POOL_ID=...
STAGE=prod
```

## Регион AWS

| Параметр | Значение | Причина |
|----------|----------|---------|
| Primary region | `ap-south-1` (Mumbai) | Ближайший к Узбекистану |
| Альтернатива | `eu-central-1` (Frankfurt) | Если задержки из Mumbai неприемлемы |
| CloudFront | Global edge locations | Включая edge в Istanbul, Dubai |

> ⚠️ **ОТКРЫТЫЙ ВОПРОС:** Требования по локализации данных в Узбекистане — нужно ли хранить данные на территории страны? (см. 10_LEGAL.md)

---
*Источники: ТЗ v2.0 (разделы 2, 7, 9), спроектировано на основе стека Aurora PostgreSQL*
