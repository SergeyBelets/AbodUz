# 12. Метрики и OKR

> **Изменения v2.0:** Инфраструктурные метрики обновлены для Aurora PostgreSQL. Источники данных — SQL-агрегации вместо DynamoDB Streams.

## North Star Metric

**Количество контактов продавец ↔ покупатель в месяц**

Это интегральная метрика, которая отражает: привлечение покупателей (трафик), качество поиска (релевантность AI), наполненность базы (объекты) и ценность для продавцов (лиды).

## Ключевые метрики (KPI)

### Метрики привлечения

| Метрика | Определение | Источник |
|---------|-------------|----------|
| MAU | Monthly Active Users (уникальные за 30 дней) | Analytics (SQL) |
| DAU | Daily Active Users | Analytics (SQL) |
| New Users / мес | Новые регистрации | Cognito / users (SQL) |
| Organic Traffic | Трафик из поиска (Google, Yandex) | GA / аналитика |

### Метрики поиска

| Метрика | Определение | Источник |
|---------|-------------|----------|
| Searches / день | Количество AI-запросов | Analytics (SQL: event_type='search') |
| Search → View Rate | % поисков, после которых открыли хотя бы 1 карточку | Analytics (SQL) |
| AI MRR | Mean Reciprocal Rank (качество AI-выдачи) | AI eval |
| AI Latency (p95) | Время ответа AI-поиска | CloudWatch |
| Clarification Rate | % поисков с уточняющими вопросами от AI | Analytics (SQL) |

### Метрики вовлечения

| Метрика | Определение | Источник |
|---------|-------------|----------|
| View → Contact Rate | % просмотров карточки, закончившихся контактом | Analytics (SQL) |
| Favorites / User | Среднее число объектов в избранном | favorites (SQL) |
| Session Duration | Средняя длительность сессии | Analytics (SQL) |
| Return Rate (7d) | % пользователей, вернувшихся за 7 дней | Analytics (SQL) |

### Метрики предложения (supply)

| Метрика | Определение | Источник |
|---------|-------------|----------|
| Active Listings | Количество объявлений со статусом active | listings (SQL COUNT) |
| New Listings / мес | Новые объявления за месяц | listings (SQL) |
| Listings per Agent | Среднее число объектов на агента | listings JOIN users (SQL) |
| Developer Listings | Объекты от застройщиков | listings (SQL WHERE developer_id IS NOT NULL) |
| Moderation Queue | Размер очереди на модерацию | listings (SQL WHERE status='moderation') |
| Moderation Time | Среднее время от подачи до публикации | listings (SQL: published_at - created_at) |

### Метрики монетизации

| Метрика | Определение | Источник |
|---------|-------------|----------|
| MRR | Monthly Recurring Revenue | Биллинг |
| Paying Developers | Количество платящих застройщиков | developers (SQL WHERE plan != 'free') |
| ARPU (Developer) | Средний доход на застройщика | Биллинг |
| Agent Conversion | % агентов на бесплатном → платный тариф | users + developers (SQL) |
| Churn Rate | % клиентов, отменивших подписку за месяц | Биллинг |

### Инфраструктурные метрики

| Метрика | Определение | Целевое | Источник |
|---------|-------------|---------|----------|
| API Error Rate | % запросов с 5xx | < 0.5% | API Gateway |
| AI Availability | % времени хотя бы 1 провайдер доступен | > 99.9% | CloudWatch |
| Uptime | Доступность портала | > 99.5% | CloudWatch |
| Aurora ACU Utilization | Среднее использование ACU | < 75% max | RDS Metrics |
| DB Query Latency (p95) | Время выполнения SQL | < 100 мс | RDS Performance Insights |
| RDS Proxy Connections | Активные соединения | < 80% max | RDS Proxy Metrics |
| AWS Cost / день | Дневные расходы AWS | < $X | AWS Cost Explorer |

## OKR по фазам

### Фаза 1 (M1–M2): Фундамент

**Objective: Запустить работающий MVP с базовым поиском**

| KR | Метрика | Целевое |
|----|---------|---------|
| KR1 | Active Listings | ≥ 100 (seed + первые застройщики) |
| KR2 | Wizard completion rate | ≥ 70% (начавших wizard заканчивают) |
| KR3 | API Error Rate | < 1% |
| KR4 | Listing Get p95 | < 200 мс |

### Фаза 2 (M2–M3): AI Search

**Objective: AI-поиск выдаёт релевантные результаты на трёх языках**

| KR | Метрика | Целевое |
|----|---------|---------|
| KR1 | AI MRR (золотой набор) | ≥ 0.7 |
| KR2 | AI Search p95 | < 3 сек |
| KR3 | Search → View Rate | ≥ 40% |
| KR4 | AI Fallback success rate | 100% (если primary упал — fallback подхватил) |

### Фаза 3 (M3–M4): CMS и аналитика

**Objective: Застройщики получают ценность от платформы**

| KR | Метрика | Целевое |
|----|---------|---------|
| KR1 | Paying Developers | ≥ 5 |
| KR2 | Developer Listings | ≥ 200 |
| KR3 | View → Contact Rate | ≥ 3% |
| KR4 | Organic Traffic | ≥ 1,000 визитов/мес |

### Фаза 4 (M4+): Масштабирование

**Objective: Выход на операционную безубыточность**

| KR | Метрика | Целевое |
|----|---------|---------|
| KR1 | MRR | ≥ $18,000 |
| KR2 | Paying Developers | ≥ 20 |
| KR3 | MAU | ≥ 10,000 |
| KR4 | Contacts / мес (North Star) | ≥ 500 |

## Дашборды

### Операционный дашборд (ежедневный)

Виджеты: DAU, Searches/день, New Listings, Contacts/день, Error Rate, AI Latency, Aurora ACU, Queue Size.

### Бизнес-дашборд (еженедельный)

Виджеты: MAU тренд, MRR тренд, Paying Developers, Active Listings, Search→View→Contact воронка.

### AI-дашборд (по запросу)

Виджеты: MRR по языкам, Top-50 запросов, Fallback usage, Latency по провайдерам, Cost по провайдерам.

### Инфраструктурный дашборд (ежедневный)

Виджеты: Aurora ACU trend, Query latency p95, Active connections, Slow queries (> 1 сек), Table sizes.

---
*Источники: Pitch deck (слайды 5, 7), ТЗ v2.0 (раздел 1.3), спроектировано*
