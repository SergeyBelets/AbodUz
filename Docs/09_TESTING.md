# 09. Тестирование

> **Изменения v2.0:** Тесты адаптированы под PostgreSQL. Unit-тесты используют pg-mem или testcontainers. Integration-тесты работают с реальным Aurora на staging.

## Стратегия

### Пирамида тестирования

```
          ╱ E2E (Cypress/Playwright) ╲         — 10% тестов
         ╱   Integration (API tests)   ╲       — 30% тестов
        ╱     Unit (Jest/Vitest)         ╲     — 60% тестов
```

### Инструменты

| Уровень | Инструмент | Где запускается |
|---------|------------|-----------------|
| Unit (Lambda) | Jest + pg-mem (in-memory PostgreSQL) | CI (все ветки) |
| Unit (Frontend) | Vitest + React Testing Library | CI (все ветки) |
| Integration (API) | Jest + supertest + staging Aurora | CI (staging, prod) |
| E2E | Playwright | CI (staging) + ручной запуск |
| AI Search Quality | Кастомный eval-фреймворк | Вручную + CI (staging) |
| Performance | k6 / Artillery | Перед релизом в prod |
| Accessibility | axe-core + Lighthouse | CI (staging) |
| SQL Migrations | drizzle-kit check + pg-mem | CI (все ветки) |

## Unit-тесты

### Lambda-функции

Каждая Lambda покрывается тестами. SQL-запросы тестируются через pg-mem (in-memory PostgreSQL) или testcontainers (Docker PostgreSQL).

**Пример: ai-search**

| Тест-кейс | Входные данные | Ожидаемый результат |
|-----------|---------------|---------------------|
| Русский запрос | «квартира у метро до $80k» | SQL WHERE с price_usd<=80000, nearest_metro_station IS NOT NULL |
| Узбекский запрос | «uy bog' bilan» | SQL WHERE property_type='house', проверка external_areas |
| Пустой запрос | «» | 400 EMPTY_QUERY |
| AI-провайдер timeout | GLM timeout 5s | Переключение на Kimi |
| Все провайдеры недоступны | Все timeout | 503 AI_UNAVAILABLE |
| SQL injection attempt | «'; DROP TABLE--» | Параметризованный запрос, без ошибок |

**Пример: listing-upsert**

| Тест-кейс | Входные данные | Ожидаемый результат |
|-----------|---------------|---------------------|
| Валидный объект | Полная схема | 201, listingId, status=moderation; запись в listings + media + poi |
| Без обязательных полей | Нет priceUSD | 400 VALIDATION_ERROR |
| Невалидные координаты | lat=999, lng=999 | 400 VALIDATION_ERROR |
| Дубликат (тот же адрес+площадь) | Совпадение | Warning в ответе (SELECT EXISTS проверка) |
| Превышение лимита медиа | 51-й файл | 400 MEDIA_LIMIT_REACHED (SELECT COUNT проверка) |
| Транзакция при ошибке | Ошибка в media INSERT | Вся транзакция откатывается, listing не создан |

**Пример: SQL query builder**

| Тест-кейс | Фильтры | Ожидаемый SQL |
|-----------|---------|---------------|
| Только город | citySlug=tashkent | `WHERE status='active' AND city_slug=$1` |
| Все фильтры | город+тип+цена+комнаты+метро | Корректный WHERE со всеми AND, все параметры в массиве |
| Гео-запрос | радиус 2км от точки | `ST_DWithin(coordinates, ST_MakePoint($1,$2)::geography, $3)` |
| Сортировка | sort=price_asc | `ORDER BY price_usd ASC` |
| Пагинация | page=3, limit=20 | `LIMIT 20 OFFSET 40` |

### Frontend

| Компонент | Что тестируем |
|-----------|---------------|
| SearchBar | Отправка запроса, отображение подсказок, переключение языка |
| ListingCard | Рендеринг данных, обработка отсутствующих полей, клик-события |
| Wizard (каждый шаг) | Валидация полей, навигация между шагами, сохранение состояния |
| MapView | Отображение маркеров, кластеризация, клик на маркер |
| AIChat | Отправка/получение сообщений, streaming, обработка ошибок |

## Integration-тесты

Тесты выполняются на staging-окружении с реальным Aurora PostgreSQL.

| Сценарий | Шаги | Проверки |
|----------|------|----------|
| Full listing lifecycle | Создать → модерировать → опубликовать → найти через AI → архивировать | Статусы в БД, видимость, поисковая выдача |
| Media pipeline | Загрузить фото → дождаться thumbnail → проверить CDN | Presigned URL, thumbnail, CDN URL, запись в таблице media |
| AI fallback chain | Заблокировать GLM → отправить запрос → проверить ответ от Kimi | Результат от fallback-провайдера, latency |
| Batch import | Загрузить 100 объектов через /import → проверить в PostgreSQL | Все записи, корректные связи (media, poi), embeddings |
| Auth flow | Регистрация → верификация → логин → refresh → действие | JWT валиден, роли, permissions |
| Combined filters | Поиск: район + цена + комнаты + метро | SQL использует индекс (EXPLAIN проверка), корректные результаты |
| Geo search | Поиск в радиусе 2км от точки | PostGIS возвращает корректные результаты с расстоянием |
| Analytics aggregation | Записать 100 событий → запросить аналитику | SQL-агрегация корректна |

## E2E-тесты (Playwright)

### Критические сценарии

| # | Сценарий | Роль |
|---|----------|------|
| 1 | Поиск на главной → результаты → карточка → контакт | Анонимный |
| 2 | Регистрация → логин → добавление объекта (wizard) → публикация | Agent |
| 3 | AI-чат: уточняющие вопросы → фильтрация → карта | Анонимный |
| 4 | CMS: bulk-загрузка → таблица объектов → inline-редактирование | Developer |
| 5 | Модерация: очередь → одобрение → проверка видимости | Admin |
| 6 | Мультиязычность: переключение RU/UZ/EN, AI-запрос на узбекском | Анонимный |
| 7 | Мобильный: те же сценарии на viewport 375px | Все |

## AI Search Quality (Eval)

### Методология

1. **Золотой набор запросов** — 100 запросов на RU/UZ/EN с ожидаемыми результатами
2. **Метрики:** Precision@5, Recall@10, Mean Reciprocal Rank (MRR)
3. **Порог качества:** MRR ≥ 0.7, Precision@5 ≥ 0.6
4. **Регрессия:** При изменении system prompt — прогон золотого набора

### Примеры из золотого набора

| Запрос | Язык | Ожидаемые SQL-фильтры |
|--------|------|-----------------------|
| «двушка у метро Чиланзар до $80k» | RU | bedrooms=2, nearest_metro_station='Чиланзар', price_usd<=80000 |
| «uy bog' bilan, bolalar maktab yaqinida» | UZ | property_type='house', external_areas type='garden', poi type='school' |
| «cozy apartment with mountain view» | EN | property_type='apartment', 'mountain'=ANY(view_types) |
| «3-хонали Юнусобод» | UZ | rooms_total=3, district='Юнусобод' |
| «новострой с бассейном, не дороже 100к» | RU | property_type='newbuild', has_pool=true, price_usd<=100000 |

## Performance-тестирование

### Целевые показатели

| Метрика | Целевое значение | Критическое |
|---------|-----------------|-------------|
| AI Search (p95) | < 3 сек | > 5 сек |
| Listing Get (p95) | < 200 мс | > 500 мс |
| Listings Query (p95) | < 500 мс | > 1 сек |
| Geo Query (p95) | < 500 мс | > 1 сек |
| Media Upload (presigned URL) | < 300 мс | > 1 сек |
| Frontend First Contentful Paint | < 1.5 сек | > 3 сек |
| Frontend Time to Interactive | < 3 сек | > 5 сек |

### Нагрузочный профиль

| Сценарий | Параллельных пользователей | Длительность |
|----------|---------------------------|--------------|
| Нормальная нагрузка | 50 | 30 мин |
| Пиковая нагрузка | 200 | 10 мин |
| Стресс-тест | 500 | 5 мин |

## Seed Data (dev/staging)

### Синтетические данные

| Сущность | Количество | Описание |
|----------|-----------|----------|
| Listings | 500 | Разные типы, районы, цены, статусы |
| Users (buyers) | 50 | С историей поиска и избранным |
| Users (agents) | 20 | С объектами |
| Developers | 5 | С разными тарифами |
| Media | 2,000 | Placeholder-фото (Unsplash) |
| POI | 1,500 | 3 POI на листинг в среднем |
| Analytics events | 10,000 | Распределение за 90 дней |
| AI Sessions | 100 | Примеры диалогов (DynamoDB) |

### Генерация

```bash
# Скрипт генерации seed data
node scripts/seed/generate.js --env staging --count 500

# Применяет SQL INSERT-ы в Aurora через RDS Proxy
# Загружает placeholder-медиа в S3
# Создаёт тестовые сессии в DynamoDB
```

## Тестирование миграций

### Проверки перед деплоем

```bash
# Проверить синтаксис миграций
npx drizzle-kit check

# Прогнать миграции на пустой БД (pg-mem)
node scripts/test/test-migrations.js

# Проверить, что rollback-миграция существует для каждого деструктивного изменения
node scripts/test/check-rollbacks.js
```

## Критерии приёмки по фазам

### Фаза 1: Фундамент

- [ ] Aurora PostgreSQL Serverless v2 развёрнута, RDS Proxy настроен
- [ ] Миграции схемы проходят успешно (все таблицы, индексы, расширения)
- [ ] CRUD-операции с листингами работают через API (SQL транзакции)
- [ ] Авторизация Cognito (регистрация, логин, JWT)
- [ ] Media upload pipeline (фото → S3 → thumbnail → CDN → запись в media)
- [ ] Wizard добавления объекта (все 6 шагов)
- [ ] Базовые фильтры на фронтенде (SQL WHERE: город, тип, цена, комнаты)
- [ ] Unit-тесты: покрытие ≥ 70%
- [ ] Performance: Listing Get p95 < 200мс

### Фаза 2: AI Search

- [ ] AI-поиск на RU/UZ/EN → SQL WHERE → релевантные результаты
- [ ] Fallback-цепочка работает при недоступности GLM
- [ ] AI-чат (WebSocket) с сохранением контекста сессии (DynamoDB)
- [ ] Embeddings pipeline (pgvector) обновляется при изменении листинга
- [ ] Vector similarity search работает корректно
- [ ] ui-translate работает с кешем в translation_cache
- [ ] AI Search Quality: MRR ≥ 0.7
- [ ] Performance: AI Search p95 < 3 сек

### Фаза 3: CMS и аналитика

- [ ] CMS застройщика: дашборд, управление объектами, аналитика (SQL-агрегации)
- [ ] CLI (uya-cli): upload, status, template работают
- [ ] Batch-import до 500 объектов (INSERT ON CONFLICT)
- [ ] Карта объектов с PostGIS-кластеризацией
- [ ] SEO: SSR/pre-render, Schema.org JSON-LD
- [ ] E2E: все 7 критических сценариев проходят

### Фаза 4: Масштабирование

- [ ] Админка: модерация, пользователи, AI-настройки
- [ ] A/B тесты AI-промптов
- [ ] Партиционирование таблицы analytics
- [ ] Мобильное приложение (React Native) — установка и базовые сценарии
- [ ] Нагрузочное тестирование: 200 параллельных пользователей без деградации

---
*Источники: ТЗ v2.0 (разделы 1.3, 4, 8), спроектировано для Aurora PostgreSQL*
