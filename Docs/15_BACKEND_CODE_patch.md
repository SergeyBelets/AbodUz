# 15_BACKEND_CODE.md — Патч обновлений (26 апреля 2026)

Внесите эти изменения в 15_BACKEND_CODE.md:

## 1. Заменить заголовок (строка 3-5):

> **Обновлено:** 26 апреля 2026
> **Источник:** Код извлечён из Lambda + новые функции задеплоены вручную
> **Статус:** 13 Lambda-функций, 13 API-маршрутов — всё работает

## 2. Добавить после секции 2.8 (users-sync) — новая секция:

### 2.12 ubdoz-dev-media-manage — PUT/DELETE /media/{id} (создана 23.04)

```javascript
import { query } from '/opt/nodejs/utils/db.mjs';
import { ok, err } from '/opt/nodejs/utils/response.mjs';
import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';

const s3 = new S3Client({});
const BUCKET = process.env.MEDIA_BUCKET;

export const handler = async (event) => {
  try {
    const claims = event.requestContext?.authorizer?.claims || {};
    const userId = claims.sub;
    const userRole = claims['custom:role'] || 'buyer';
    if (!userId) return err(401, 'UNAUTHORIZED', 'Missing user');

    const mediaId = event.pathParameters?.id;
    if (!mediaId) return err(400, 'VALIDATION_ERROR', 'Missing media id');

    const check = await query(`
      SELECT m.media_id, m.listing_id, m.s3_key, l.owner_id 
      FROM media m JOIN listings l ON l.listing_id = m.listing_id
      WHERE m.media_id = $1
    `, [mediaId]);
    if (check.rows.length === 0) return err(404, 'NOT_FOUND', 'Media not found');
    
    const media = check.rows[0];
    if (media.owner_id !== userId && userRole !== 'admin') return err(403, 'FORBIDDEN', 'Not owner or admin');

    const method = event.httpMethod || event.requestContext?.httpMethod;

    if (method === 'DELETE') {
      try { await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: media.s3_key })); } catch(e) { console.warn('S3 delete:', e); }
      await query('DELETE FROM media WHERE media_id = $1', [mediaId]);
      return ok({ deleted: mediaId });
    }

    if (method === 'PUT') {
      const b = JSON.parse(event.body || '{}');
      if (b.isPrimary === true) {
        await query('UPDATE media SET is_primary = FALSE WHERE listing_id = $1', [media.listing_id]);
        await query('UPDATE media SET is_primary = TRUE WHERE media_id = $1', [mediaId]);
      }
      if (b.sortOrder !== undefined) {
        await query('UPDATE media SET sort_order = $1 WHERE media_id = $2', [b.sortOrder, mediaId]);
      }
      if (b.captionRu !== undefined) {
        await query('UPDATE media SET caption_ru = $1 WHERE media_id = $2', [b.captionRu, mediaId]);
      }
      return ok({ updated: mediaId });
    }

    return err(405, 'METHOD_NOT_ALLOWED', 'Use PUT or DELETE');
  } catch (e) {
    console.error('media-manage error:', e);
    return err(500, 'INTERNAL_ERROR', e.message);
  }
};
```

Назначение: управление медиафайлами. PUT — установка is_primary, sort_order, caption_ru. DELETE — удаление из S3 и БД. Проверяет владельца листинга или admin.

## 3. Заменить таблицу маршрутов в секции 3:

### Все маршруты (верифицировано 23.04):

| Метод | Путь | Lambda | Auth | Описание |
|-------|------|--------|------|----------|
| GET | `/health` | ubdoz-dev-health | — | Health check |
| POST | `/listings/query` | ubdoz-dev-listings-query | — | Поиск (v2: status, ownerId, owner_name) |
| GET | `/listings/{id}` | ubdoz-dev-listings-get | — | Полная карточка + media, POI |
| POST | `/listings` | ubdoz-dev-listings-create | Cognito | Создание → moderation |
| PUT | `/listings/{id}` | ubdoz-dev-listings-update | Cognito | Редактирование / модерация |
| DELETE | `/listings/{id}` | ubdoz-dev-listings-delete | Cognito | Архивация |
| POST | `/media/upload` | ubdoz-dev-media-upload | Cognito | Presigned URL |
| PUT | `/media/{id}` | ubdoz-dev-media-manage | Cognito | Set primary, sort, caption |
| DELETE | `/media/{id}` | ubdoz-dev-media-manage | Cognito | Удалить медиа (S3 + БД) |
| POST | `/auth/sync` | ubdoz-dev-users-sync | Cognito | Cognito → PostgreSQL |
| GET | `/admin/users` | ubdoz-dev-users-list | Cognito (admin) | Список пользователей |
| PUT | `/admin/users/{id}` | ubdoz-dev-users-update | Cognito (admin) | Редактирование |
| GET | `/admin/stats` | ubdoz-dev-admin-stats | Cognito (admin) | Статистика |

## 4. Добавить в конец документа новую секцию:

---

## 8. Фронтенд — i18n и внешние API

### Мультиязычность

Реализована через `i18n.js` — словарь на 4 языка (RU, UZ латиница, EN, TG кириллица), ~160 ключей. Механизм: `data-t` атрибуты в HTML → `applyTranslations()` обходит DOM при смене языка. JS-рендер использует `t('key')`. Язык в `localStorage`.

### Gemini Flash API (фронтенд)

Ключ: `AIzaSyBEJ0G6D240Kpgsk6fZX2B9_QlnswVx5Hk`
Используется в `app.js` для разбора поисковых запросов на естественном языке → JSON с фильтрами (propertyType, listingType, price, bedrooms, district).

### Google Maps API (фронтенд)

Ключ: `AIzaSyA2E4EsPWp1tfS2isORQtCduUbsZXjaFP8` (Maps JS + Geocoding)
Используется в карточке объекта — геокодинг адреса → карта с маркером.

### Cognito Auth (фронтенд)

AWS SDK v2 (`aws-sdk-2.1693.0.min.js`), self-hosted в S3. Используется `CognitoIdentityServiceProvider.initiateAuth` (USER_PASSWORD_AUTH), signUp, confirmSignUp, globalSignOut.

---

*Обновлено: 26 апреля 2026 | 13 Lambda, 13 маршрутов*
