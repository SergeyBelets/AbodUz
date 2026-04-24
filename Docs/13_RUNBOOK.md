# 13. Runbook — Операционные процедуры

> **Изменения v2.0:** Процедуры обновлены для Aurora PostgreSQL. DynamoDB-процедуры сохранены только для таблицы sessions.

## Контакты on-call

| Роль | Имя | Канал |
|------|-----|-------|
| Tech Lead | Сергей Белец | Telegram / телефон |
| COO | Antti Tobanen | Telegram |
| AWS Account Owner | TBD | Email |

## Инцидент: Все AI-провайдеры недоступны

**Severity: P1** | **Время реакции: < 15 мин**

### Симптомы
- Алерт «All AI Providers Down»
- 503 ошибки на /search
- Пользователи не могут искать через AI

### Диагностика
```bash
# Проверить статус каждого провайдера
curl -X POST https://api.abod.uz/v1/health/ai
# Ответ покажет статус каждого провайдера

# Проверить CloudWatch логи ai-search Lambda
aws logs filter-log-events \
  --log-group-name /aws/lambda/abod-prod-ai-search \
  --filter-pattern "ERROR" \
  --start-time $(date -d '30 minutes ago' +%s)000
```

### Действия
1. **Включить fallback-режим «классический поиск»** — если AI недоступен > 5 мин, фронтенд переключается на классические фильтры (SQL WHERE работает без AI)
2. **Проверить API-ключи** — не истекли ли, не отозваны ли
3. **Проверить сеть** — Lambda может не иметь доступа к внешним API (VPC / NAT Gateway)
4. **Ротировать ключи** если есть подозрение на компрометацию (см. ниже)
5. **Уведомить команду** в Telegram

### Временное решение
В админке: Настройки AI → Включить «Только классический поиск» → Save. Это отключает AI и переключает фронтенд на SQL-фильтры.

---

## Инцидент: Высокий Error Rate (5xx > 5%)

**Severity: P1** | **Время реакции: < 15 мин**

### Диагностика
```bash
# Какие Lambda генерируют ошибки
aws cloudwatch get-metric-data \
  --metric-data-queries '[...]' \
  --start-time ... --end-time ...

# Топ ошибок за последний час
aws logs filter-log-events \
  --log-group-name /aws/lambda/abod-prod-* \
  --filter-pattern "ERROR" \
  --start-time $(date -d '1 hour ago' +%s)000

# Проверить состояние Aurora
aws rds describe-db-clusters \
  --db-cluster-identifier abod-prod-cluster
```

### Частые причины и решения

| Причина | Проверка | Решение |
|---------|----------|---------|
| Lambda throttling | CloudWatch: Throttles > 0 | Запросить увеличение concurrent executions (текущий лимит: 50) |
| Aurora connections exhausted | RDS Proxy: connections near max | Проверить connection leaks в Lambda; увеличить Proxy max connections |
| Aurora ACU ceiling | RDS: ACUUtilization = 100% | Увеличить max ACU в CDK; оптимизировать медленные запросы |
| Slow SQL queries | RDS Performance Insights | Добавить индексы; EXPLAIN ANALYZE проблемных запросов |
| Out of memory (Lambda) | Lambda logs: «Runtime exited» | Увеличить memory Lambda |
| Таймаут Lambda | Duration > timeout | Увеличить timeout или оптимизировать SQL |
| RDS Proxy timeout | Proxy logs: «Connection timed out» | Проверить Security Group; Lambda и Proxy в одной VPC/подсети |

---

## Инцидент: Aurora PostgreSQL недоступна

**Severity: P1** | **Время реакции: < 15 мин**

### Симптомы
- Все Lambda с SQL-запросами возвращают 500
- Алерт «Aurora Cluster Unavailable»

### Диагностика
```bash
# Статус кластера
aws rds describe-db-clusters \
  --db-cluster-identifier abod-prod-cluster \
  --query 'DBClusters[0].Status'

# Статус RDS Proxy
aws rds describe-db-proxies \
  --db-proxy-name abod-prod-proxy

# Проверить Security Groups
aws ec2 describe-security-groups \
  --group-ids sg-xxxx
```

### Действия
1. Проверить статус кластера (available / modifying / failing-over)
2. Если failover — дождаться завершения (обычно < 30 сек для Serverless v2)
3. Если maintenance — проверить maintenance window
4. Проверить connectivity: Lambda SG → RDS SG → порт 5432
5. Проверить RDS Proxy — может быть в состоянии «creating» после обновления CDK

### Временное решение
Если Aurora полностью недоступна > 10 мин — восстановить из snapshot (см. процедуру ниже).

---

## Инцидент: Медленные SQL-запросы

**Severity: P2** | **Время реакции: < 30 мин**

### Диагностика
```bash
# Подключиться через RDS Proxy (требует IAM auth или пароль)
psql -h abod-prod-proxy.proxy-xxxx.rds.amazonaws.com -U abod_app -d abod_prod

# Найти медленные запросы
SELECT query, calls, mean_exec_time, total_exec_time
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 20;

# Проверить заблокированные запросы
SELECT pid, now() - pg_stat_activity.query_start AS duration, query, state
FROM pg_stat_activity
WHERE state != 'idle'
ORDER BY duration DESC;

# Проверить размер таблиц и индексов
SELECT schemaname, tablename,
       pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS total_size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

### Действия
1. `EXPLAIN ANALYZE` на проблемном запросе
2. Проверить, используются ли индексы (Seq Scan на больших таблицах = проблема)
3. Добавить недостающий индекс
4. `VACUUM ANALYZE` если давно не запускался
5. Проверить, не вырос ли ACU до максимума

---

## Инцидент: Media Upload не работает

**Severity: P2** | **Время реакции: < 30 мин**

### Диагностика
```bash
# Проверить Lambda media-upload
aws logs filter-log-events \
  --log-group-name /aws/lambda/abod-prod-media-upload \
  --filter-pattern "ERROR"

# Проверить S3
aws s3 ls s3://abod-prod-media/ --summarize
```

### Частые причины

| Причина | Решение |
|---------|---------|
| Presigned URL expired | Проверить TTL (должен быть 15 мин) |
| S3 permissions | Проверить IAM-роль Lambda |
| CORS | Проверить CORS-конфигурацию S3 бакета |
| Размер файла > 500MB | Клиентская валидация должна была поймать |
| media count >= 50 | Проверить SELECT COUNT(*) FROM media WHERE listing_id = ... |

---

## Процедура: Откат деплоя

### Lambda

```bash
# Список версий
aws lambda list-versions-by-function \
  --function-name abod-prod-<function-name>

# Переключить alias на предыдущую версию
aws lambda update-alias \
  --function-name abod-prod-<function-name> \
  --name live \
  --function-version <previous-version>
```

### Фронтенд

```bash
# Деплой предыдущего билда
# В GitHub Actions: перезапустить последний успешный workflow на предыдущем коммите

# Или вручную:
aws s3 sync s3://abod-prod-frontend-backup/ s3://abod-prod-frontend/
aws cloudfront create-invalidation --distribution-id XXXXX --paths "/*"
```

### PostgreSQL (схема)

Откат DDL-миграций — через новую forward-миграцию:
1. Не удалять колонки/таблицы напрямую — deprecate, потом удалить
2. Откатить код Lambda на предыдущую версию, совместимую с текущей схемой
3. Создать новую миграцию, отменяющую изменения
4. Ручная миграция данных при необходимости

---

## Процедура: Ротация API-ключей AI

### Когда ротировать
- По запросу провайдера
- При подозрении на компрометацию
- Плановая ротация (ежегодно)

### Шаги

```bash
# 1. Получить новый ключ от провайдера (веб-интерфейс провайдера)

# 2. Обновить в Secrets Manager
aws secretsmanager update-secret \
  --secret-id abod-prod-ai-keys \
  --secret-string '{"glm":"NEW_KEY","kimi":"...","minimax":"...","openai":"..."}'

# 3. Lambda автоматически подхватит новый ключ при следующем cold start
# Для немедленного эффекта — обновить Lambda:
aws lambda update-function-configuration \
  --function-name abod-prod-ai-search \
  --description "Key rotation $(date +%Y-%m-%d)"

# 4. Проверить работоспособность
curl -X POST https://api.abod.uz/v1/search \
  -H "Content-Type: application/json" \
  -d '{"query":"тест","limit":1}'

# 5. Отозвать старый ключ у провайдера
```

---

## Процедура: Восстановление Aurora из бэкапа

### Point-in-Time Recovery

```bash
# Восстановить кластер на момент времени
aws rds restore-db-cluster-to-point-in-time \
  --source-db-cluster-identifier abod-prod-cluster \
  --db-cluster-identifier abod-prod-cluster-restored \
  --restore-to-time "2026-04-14T10:00:00Z" \
  --engine aurora-postgresql \
  --serverless-v2-scaling-configuration MinCapacity=0.5,MaxCapacity=16

# Создать instance в восстановленном кластере
aws rds create-db-instance \
  --db-instance-identifier abod-prod-restored-instance \
  --db-cluster-identifier abod-prod-cluster-restored \
  --db-instance-class db.serverless \
  --engine aurora-postgresql

# После проверки данных — переключить RDS Proxy на новый кластер
# или переименовать кластеры
```

### Из Snapshot

```bash
# Список снапшотов
aws rds describe-db-cluster-snapshots \
  --db-cluster-identifier abod-prod-cluster

# Восстановить из снапшота
aws rds restore-db-cluster-from-snapshot \
  --db-cluster-identifier abod-prod-cluster-restored \
  --snapshot-identifier abod-prod-weekly-2026-04-13 \
  --engine aurora-postgresql \
  --serverless-v2-scaling-configuration MinCapacity=0.5,MaxCapacity=16
```

---

## Процедура: Блокировка пользователя (спам / fraud)

1. Найти userId в админке (uya.uz/admin/) или через SQL:
```sql
SELECT user_id, email, name, role FROM users WHERE email = 'spam@example.com';
```
2. Заблокировать:
```sql
UPDATE users SET verified = FALSE, blocked = TRUE, updated_at = NOW() WHERE user_id = 'UUID';
```
3. Cognito: отключить аккаунт
```bash
aws cognito-idp admin-disable-user \
  --user-pool-id POOL_ID \
  --username USER_EMAIL
```
4. Архивировать все объявления пользователя:
```sql
UPDATE listings SET status = 'archived', updated_at = NOW()
WHERE owner_id = 'UUID' AND status IN ('active', 'moderation', 'draft');
```
5. Зафиксировать причину в комментарии к пользователю в админке

---

## Плановые операции

| Операция | Частота | Ответственный | Автоматизация |
|----------|---------|---------------|---------------|
| Aurora snapshot | Еженедельно (вс 03:00) | CloudWatch Event → Lambda | Автоматически |
| pg_dump → S3 | Еженедельно | Скрипт | Полуавтоматически |
| VACUUM ANALYZE | Ежедневно (ночь) | pg_cron или Lambda | Автоматически |
| Cognito user export | Еженедельно | Скрипт | Полуавтоматически |
| Проверка SSL-сертификатов | Ежемесячно | Алерт за 14 дней | Автоматически (ACM) |
| Ревью AI-стоимости | Еженедельно | Tech Lead | Вручную |
| Очистка просроченных сессий | Автоматически (TTL) | DynamoDB TTL | Автоматически |
| Очистка старой аналитики | Ежемесячно (> 90 дней) | SQL DELETE или партиции | Полуавтоматически |
| Очистка translation_cache | Автоматически (expires_at) | Cron Lambda | Автоматически |
| S3 Lifecycle (Glacier) | 180 дней для архивных | S3 Lifecycle Rule | Автоматически |
| pg_stat_statements reset | Еженедельно | Lambda | Автоматически |

---
*Источники: ТЗ v2.0 (разделы 2, 7), 08_DEVOPS.md, спроектировано для Aurora PostgreSQL*
