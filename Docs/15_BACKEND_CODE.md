# 15. Реальный код бэкенда

> **Обновлено:** 22 апреля 2026, после деплоя админ-API
> **Источник:** Код извлечён из работающих Lambda через `aws lambda get-function` + новые функции задеплоены вручную
> **Статус:** 12 Lambda, 11 маршрутов API Gateway — всё работает

---

## 1. Lambda Layer — общие утилиты

Все Lambda используют общий Layer (`CommonLayer`). ARN: `arn:aws:lambda:eu-north-1:026243802561:layer:CommonLayer306767A0:1`

### 1.1 db.mjs — подключение к Aurora через RDS Proxy

```javascript
import pg from 'pg';
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';
const { Pool } = pg;

let pool = null;
let cachedSecret = null;

async function getSecret() {
  if (cachedSecret) return cachedSecret;
  const client = new SecretsManagerClient({});
  const resp = await client.send(new GetSecretValueCommand({
    SecretId: process.env.DATABASE_SECRETS_ARN,
  }));
  cachedSecret = JSON.parse(resp.SecretString);
  return cachedSecret;
}

export async function getPool() {
  if (pool) return pool;
  const secret = await getSecret();
  pool = new Pool({
    host: process.env.DATABASE_PROXY_ENDPOINT,
    port: secret.port || 5432,
    database: process.env.DATABASE_NAME || 'ubdoz_dev',
    user: secret.username,
    password: secret.password,
    ssl: { rejectUnauthorized: false },
    max: 1,
    idleTimeoutMillis: 60000,
  });
  return pool;
}

export async function query(sql, params = []) {
  const p = await getPool();
  return p.query(sql, params);
}
```

**Ключевые решения:** `max: 1` — Lambda держит одно соединение, RDS Proxy мультиплексирует. Secret кешируется в памяти Lambda (warm start). SSL `rejectUnauthorized: false` для RDS Proxy.

### 1.2 response.mjs — CORS-обёртки

```javascript
const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
};

export function ok(body, statusCode = 200) {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) };
}

export function err(statusCode, error, message) {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify({ error, message }) };
}
```

### 1.3 Environment Variables (одинаковые для всех Lambda)

| Переменная | Значение |
|------------|----------|
| `DATABASE_PROXY_ENDPOINT` | `ubdoz-dev-proxy.proxy-cdq0228ei64g.eu-north-1.rds.amazonaws.com` |
| `DATABASE_NAME` | `ubdoz_dev` |
| `DATABASE_SECRETS_ARN` | `arn:aws:secretsmanager:eu-north-1:026243802561:secret:ubdoz-dev-aurora-credentials-YxTuuJ` |
| `MEDIA_BUCKET` | `ubdoz-dev-media` |
| `STAGE` | `dev` |

### 1.4 Общие параметры Lambda

| Параметр | Значение |
|----------|----------|
| Runtime | nodejs20.x |
| Handler | index.handler |
| Timeout | 15 сек |
| Memory | 256 MB |
| VPC Subnets | `subnet-06609c50b7556d416`, `subnet-03dc9d62ef0a36bae` |
| Security Group | `sg-0fa861ae034a2d570` |
| IAM Role | `UbdozApiStack-ListingsCreateFnServiceRole35F1C9B0-BIVTC7iaoiL5` |

---

## 2. Полный код Lambda-функций

### 2.1 ubdoz-dev-health — GET /health

Проверяет подключение к Aurora. Публичный, без auth.

### 2.2 ubdoz-dev-listings-create — POST /listings

```javascript
import { query } from '/opt/nodejs/utils/db.mjs';
import { ok, err } from '/opt/nodejs/utils/response.mjs';

export const handler = async (event) => {
  try {
    const claims = event.requestContext?.authorizer?.claims || {};
    const userId = claims.sub;
    if (!userId) return err(401, 'UNAUTHORIZED', 'Missing user');

    const b = JSON.parse(event.body || '{}');
    if (!b.listingType || !b.propertyType) {
      return err(400, 'VALIDATION_ERROR', 'listingType and propertyType required');
    }

    const result = await query(`
      INSERT INTO listings (
        listing_type, property_type, owner_id,
        title_ru, title_uz, title_en,
        description_ru, description_uz, description_en,
        short_desc_ru, short_desc_uz, short_desc_en,
        price_usd, price_som, currency, price_negotiable,
        city, city_slug, district, address,
        bedrooms, bathrooms, area_total, area_living, area_kitchen,
        floor_current, floor_total, building_type, condition, finish,
        heating, has_elevator, has_parking, has_furniture,
        year_built, ceiling_height, project_name, status
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
        $13, $14, $15, $16, $17, $18, $19, $20,
        $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
        $31, $32, $33, $34, $35, $36, $37, 'moderation'
      ) RETURNING listing_id, status, created_at
    `, [
      b.listingType, b.propertyType, userId,
      b.titleRu || null, b.titleUz || null, b.titleEn || null,
      b.descriptionRu || null, b.descriptionUz || null, b.descriptionEn || null,
      b.shortDescRu || null, b.shortDescUz || null, b.shortDescEn || null,
      b.priceUsd || null, b.priceSom || null, b.currency || 'USD', b.priceNegotiable || false,
      b.city || 'Tashkent', b.citySlug || 'tashkent', b.district || null, b.address || null,
      b.bedrooms || null, b.bathrooms || null, b.areaTotal || null, b.areaLiving || null, b.areaKitchen || null,
      b.floorCurrent || null, b.floorTotal || null, b.buildingType || null, b.condition || null, b.finish || null,
      b.heating || null, b.hasElevator || null, b.hasParking || null, b.hasFurniture || null,
      b.yearBuilt || null, b.ceilingHeight || null, b.projectName || null,
    ]);

    return ok(result.rows[0], 201);
  } catch (e) {
    return err(500, 'INTERNAL_ERROR', e.message);
  }
};
```

### 2.3 ubdoz-dev-listings-query — POST /listings/query (v2, обновлена 22.04)

```javascript
import { query } from '/opt/nodejs/utils/db.mjs';
import { ok, err } from '/opt/nodejs/utils/response.mjs';

export const handler = async (event) => {
  try {
    const body = JSON.parse(event.body || '{}');
    const filters = body.filters || {};
    const limit = Math.min(body.limit || 20, 100);
    const page = body.page || 1;
    const offset = (page - 1) * limit;
    const sort = body.sort || 'created_at_desc';

    const conditions = [];
    const params = [];
    let paramIdx = 1;

    // Status filter: без status → active, status:"*" → все, status:"moderation" → конкретный
    if (filters.status === '*') {
      // all statuses
    } else if (filters.status) {
      conditions.push(`l.status = $${paramIdx}::listing_status`);
      params.push(filters.status);
      paramIdx++;
    } else {
      conditions.push(`l.status = 'active'`);
    }

    if (filters.propertyType?.length) {
      conditions.push(`l.property_type = ANY($${paramIdx}::property_type[])`);
      params.push(filters.propertyType);
      paramIdx++;
    }
    if (filters.listingType) {
      conditions.push(`l.listing_type = $${paramIdx}::listing_type`);
      params.push(filters.listingType);
      paramIdx++;
    }
    if (filters.priceUSD?.min != null) {
      conditions.push(`l.price_usd >= $${paramIdx}`);
      params.push(filters.priceUSD.min);
      paramIdx++;
    }
    if (filters.priceUSD?.max != null) {
      conditions.push(`l.price_usd <= $${paramIdx}`);
      params.push(filters.priceUSD.max);
      paramIdx++;
    }
    if (filters.bedrooms?.min != null) {
      conditions.push(`l.bedrooms >= $${paramIdx}`);
      params.push(filters.bedrooms.min);
      paramIdx++;
    }
    if (filters['location.citySlug']) {
      conditions.push(`l.city_slug = $${paramIdx}`);
      params.push(filters['location.citySlug']);
      paramIdx++;
    }
    if (filters['location.district']) {
      conditions.push(`l.district = $${paramIdx}`);
      params.push(filters['location.district']);
      paramIdx++;
    }
    if (filters.ownerId) {
      conditions.push(`l.owner_id = $${paramIdx}`);
      params.push(filters.ownerId);
      paramIdx++;
    }

    const sortMap = {
      price_asc: 'l.price_usd ASC NULLS LAST',
      price_desc: 'l.price_usd DESC NULLS LAST',
      created_at_desc: 'l.created_at DESC',
      created_at_asc: 'l.created_at ASC',
      area_desc: 'l.area_total DESC NULLS LAST',
    };
    const orderBy = sortMap[sort] || 'l.created_at DESC';
    const where = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

    const countResult = await query(
      `SELECT COUNT(*) AS total FROM listings l ${where}`, params
    );
    const total = parseInt(countResult.rows[0].total);

    params.push(limit);
    const limitIdx = paramIdx++;
    params.push(offset);
    const offsetIdx = paramIdx++;

    const results = await query(`
      SELECT l.listing_id, l.title_ru, l.title_uz, l.title_en,
        l.short_desc_ru, l.property_type, l.listing_type, l.status,
        l.price_usd, l.price_som, l.currency, l.price_negotiable,
        l.city, l.city_slug, l.district, l.address,
        l.bedrooms, l.bathrooms,
        l.area_total, l.floor_current, l.floor_total,
        l.nearest_metro_station, l.nearest_metro_distance_m,
        l.project_name, l.building_type, l.condition,
        l.has_elevator, l.has_parking, l.has_furniture,
        l.ai_tags, l.owner_id, l.created_at, l.updated_at,
        u.name AS owner_name,
        (SELECT m.url FROM media m WHERE m.listing_id = l.listing_id AND m.is_primary = TRUE LIMIT 1) AS primary_photo_url,
        (SELECT COUNT(*) FROM media m WHERE m.listing_id = l.listing_id) AS media_count
      FROM listings l
      LEFT JOIN users u ON u.user_id = l.owner_id
      ${where}
      ORDER BY ${orderBy}
      LIMIT $${limitIdx} OFFSET $${offsetIdx}
    `, params);

    return ok({
      results: results.rows,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (e) {
    console.error('listings-query error:', e);
    return err(500, 'INTERNAL_ERROR', e.message);
  }
};
```

### 2.4 ubdoz-dev-listings-get — GET /listings/{id}

```javascript
import { query } from '/opt/nodejs/utils/db.mjs';
import { ok, err } from '/opt/nodejs/utils/response.mjs';

export const handler = async (event) => {
  const id = event.pathParameters?.id;
  if (!id) return err(400, 'VALIDATION_ERROR', 'Missing listing id');

  try {
    const listing = await query(`
      SELECT l.*,
        json_agg(DISTINCT jsonb_build_object(
          'mediaId', m.media_id, 'type', m.type, 'url', m.url,
          'thumbnailUrl', m.thumbnail_url, 'sortOrder', m.sort_order,
          'isPrimary', m.is_primary, 'captionRu', m.caption_ru
        )) FILTER (WHERE m.media_id IS NOT NULL) AS media,
        json_agg(DISTINCT jsonb_build_object(
          'poiType', p.poi_type, 'name', p.name, 'distanceM', p.distance_m
        )) FILTER (WHERE p.id IS NOT NULL) AS poi,
        json_agg(DISTINCT jsonb_build_object(
          'type', ea.type, 'areaSqm', ea.area_sqm, 'enclosed', ea.enclosed
        )) FILTER (WHERE ea.id IS NOT NULL) AS external_areas
      FROM listings l
      LEFT JOIN media m ON m.listing_id = l.listing_id
      LEFT JOIN listing_poi p ON p.listing_id = l.listing_id
      LEFT JOIN listing_external_areas ea ON ea.listing_id = l.listing_id
      WHERE l.listing_id = $1
      GROUP BY l.listing_id
    `, [id]);

    if (listing.rows.length === 0) return err(404, 'NOT_FOUND', 'Listing not found');
    return ok(listing.rows[0]);
  } catch (e) {
    return err(500, 'INTERNAL_ERROR', e.message);
  }
};
```

### 2.5 ubdoz-dev-listings-delete — DELETE /listings/{id}

```javascript
import { query } from '/opt/nodejs/utils/db.mjs';
import { ok, err } from '/opt/nodejs/utils/response.mjs';

export const handler = async (event) => {
  try {
    const claims = event.requestContext?.authorizer?.claims || {};
    const userId = claims.sub;
    if (!userId) return err(401, 'UNAUTHORIZED', 'Missing user');

    const id = event.pathParameters?.id;
    if (!id) return err(400, 'VALIDATION_ERROR', 'Missing listing id');

    const result = await query(`
      UPDATE listings SET status = 'archived', updated_at = NOW()
      WHERE listing_id = $1 AND owner_id = $2 AND status != 'archived'
      RETURNING listing_id, status
    `, [id, userId]);

    if (result.rows.length === 0) return err(404, 'NOT_FOUND', 'Listing not found or not owned by you');
    return ok(result.rows[0]);
  } catch (e) {
    return err(500, 'INTERNAL_ERROR', e.message);
  }
};
```

### 2.6 ubdoz-dev-listings-update — PUT /listings/{id} (создана 22.04)

```javascript
import { query } from '/opt/nodejs/utils/db.mjs';
import { ok, err } from '/opt/nodejs/utils/response.mjs';

export const handler = async (event) => {
  try {
    const claims = event.requestContext?.authorizer?.claims || {};
    const userId = claims.sub;
    const userRole = claims['custom:role'] || 'buyer';
    if (!userId) return err(401, 'UNAUTHORIZED', 'Missing user');

    const id = event.pathParameters?.id;
    if (!id) return err(400, 'VALIDATION_ERROR', 'Missing listing id');

    const b = JSON.parse(event.body || '{}');

    const existing = await query(
      'SELECT listing_id, owner_id, status FROM listings WHERE listing_id = $1', [id]
    );
    if (existing.rows.length === 0) return err(404, 'NOT_FOUND', 'Listing not found');

    const listing = existing.rows[0];
    const isOwner = listing.owner_id === userId;
    const isAdmin = userRole === 'admin';

    if (!isOwner && !isAdmin) return err(403, 'FORBIDDEN', 'Not owner or admin');

    const updates = [];
    const params = [];
    let paramIdx = 1;

    if (isAdmin && b.status) {
      const valid = ['draft','moderation','active','sold','archived','rejected'];
      if (!valid.includes(b.status)) return err(400, 'VALIDATION_ERROR', 'Invalid status');
      updates.push(`status = $${paramIdx}::listing_status`);
      params.push(b.status);
      paramIdx++;
    }

    const fieldMap = {
      listingType:     { col: 'listing_type',  cast: '::listing_type' },
      propertyType:    { col: 'property_type',  cast: '::property_type' },
      titleRu:         { col: 'title_ru' },
      titleUz:         { col: 'title_uz' },
      titleEn:         { col: 'title_en' },
      descriptionRu:   { col: 'description_ru' },
      descriptionUz:   { col: 'description_uz' },
      descriptionEn:   { col: 'description_en' },
      shortDescRu:     { col: 'short_desc_ru' },
      shortDescUz:     { col: 'short_desc_uz' },
      shortDescEn:     { col: 'short_desc_en' },
      priceUsd:        { col: 'price_usd' },
      priceSom:        { col: 'price_som' },
      currency:        { col: 'currency',       cast: '::currency_type' },
      priceNegotiable: { col: 'price_negotiable' },
      city:            { col: 'city' },
      citySlug:        { col: 'city_slug' },
      district:        { col: 'district' },
      address:         { col: 'address' },
      bedrooms:        { col: 'bedrooms' },
      bathrooms:       { col: 'bathrooms' },
      areaTotal:       { col: 'area_total' },
      areaLiving:      { col: 'area_living' },
      areaKitchen:     { col: 'area_kitchen' },
      floorCurrent:    { col: 'floor_current' },
      floorTotal:      { col: 'floor_total' },
      buildingType:    { col: 'building_type',  cast: '::building_type' },
      condition:       { col: 'condition',       cast: '::condition_type' },
      finish:          { col: 'finish',          cast: '::finish_type' },
      heating:         { col: 'heating',         cast: '::heating_type' },
      hasElevator:     { col: 'has_elevator' },
      hasParking:      { col: 'has_parking' },
      hasFurniture:    { col: 'has_furniture' },
      yearBuilt:       { col: 'year_built' },
      ceilingHeight:   { col: 'ceiling_height' },
      projectName:     { col: 'project_name' },
    };

    for (const [key, { col, cast }] of Object.entries(fieldMap)) {
      if (b[key] !== undefined) {
        updates.push(`${col} = $${paramIdx}${cast || ''}`);
        params.push(b[key]);
        paramIdx++;
      }
    }

    if (updates.length === 0) return err(400, 'VALIDATION_ERROR', 'No fields to update');

    if (isOwner && !isAdmin && !b.status) {
      updates.push(`status = 'moderation'`);
    }

    updates.push('updated_at = NOW()');
    params.push(id);
    const idIdx = paramIdx;

    const result = await query(
      `UPDATE listings SET ${updates.join(', ')} WHERE listing_id = $${idIdx} RETURNING listing_id, status, updated_at`,
      params
    );

    return ok(result.rows[0]);
  } catch (e) {
    console.error('listings-update error:', e);
    return err(500, 'INTERNAL_ERROR', e.message);
  }
};
```

### 2.7 ubdoz-dev-media-upload — POST /media/upload

Auth: Cognito JWT. Генерирует presigned S3 URL. Проверяет MIME-тип и лимит 50 файлов на объявление.

### 2.8 ubdoz-dev-users-sync — POST /auth/sync (создана 22.04)

```javascript
import { query } from '/opt/nodejs/utils/db.mjs';
import { ok, err } from '/opt/nodejs/utils/response.mjs';

export const handler = async (event) => {
  try {
    const claims = event.requestContext?.authorizer?.claims || {};
    const sub = claims.sub;
    const email = claims.email;
    const name = claims.name || (email ? email.split('@')[0] : 'User');
    const phone = claims.phone_number || null;
    const role = claims['custom:role'] || 'buyer';

    if (!sub || !email) return err(401, 'UNAUTHORIZED', 'Missing user claims');

    const result = await query(`
      INSERT INTO users (user_id, email, name, phone, role, verified)
      VALUES ($1, $2, $3, $4, $5::user_role, TRUE)
      ON CONFLICT (user_id) DO UPDATE SET
        name = COALESCE(EXCLUDED.name, users.name),
        phone = COALESCE(EXCLUDED.phone, users.phone),
        updated_at = NOW()
      RETURNING user_id, role, email, name, phone, verified, blocked, locale, created_at
    `, [sub, email, name, phone, role]);

    const user = result.rows[0];
    if (user.blocked) return err(403, 'BLOCKED', 'Your account has been blocked.');

    return ok(user);
  } catch (e) {
    console.error('users-sync error:', e);
    return err(500, 'INTERNAL_ERROR', e.message);
  }
};
```

### 2.9 ubdoz-dev-users-list — GET /admin/users (создана 22.04)

```javascript
import { query } from '/opt/nodejs/utils/db.mjs';
import { ok, err } from '/opt/nodejs/utils/response.mjs';

export const handler = async (event) => {
  try {
    const claims = event.requestContext?.authorizer?.claims || {};
    const userId = claims.sub;
    const userRole = claims['custom:role'] || 'buyer';
    if (!userId) return err(401, 'UNAUTHORIZED', 'Missing user');
    if (userRole !== 'admin') return err(403, 'FORBIDDEN', 'Admin only');

    const qs = event.queryStringParameters || {};
    const limit = Math.min(parseInt(qs.limit) || 50, 100);
    const page = parseInt(qs.page) || 1;
    const offset = (page - 1) * limit;

    const conditions = [];
    const params = [];
    let paramIdx = 1;

    if (qs.role) {
      conditions.push(`u.role = $${paramIdx}::user_role`);
      params.push(qs.role);
      paramIdx++;
    }
    if (qs.search) {
      conditions.push(`(u.name ILIKE $${paramIdx} OR u.email ILIKE $${paramIdx})`);
      params.push('%' + qs.search + '%');
      paramIdx++;
    }
    if (qs.blocked === 'true') conditions.push('u.blocked = TRUE');
    else if (qs.blocked === 'false') conditions.push('u.blocked = FALSE');
    if (qs.verified === 'true') conditions.push('u.verified = TRUE');
    else if (qs.verified === 'false') conditions.push('u.verified = FALSE');

    const where = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

    const sortMap = {
      created_at_desc: 'u.created_at DESC',
      created_at_asc: 'u.created_at ASC',
      name_asc: 'u.name ASC',
    };
    const orderBy = sortMap[qs.sort] || 'u.created_at DESC';

    const countResult = await query(
      `SELECT COUNT(*) AS total FROM users u ${where}`, params
    );
    const total = parseInt(countResult.rows[0].total);

    params.push(limit);
    const limitIdx = paramIdx++;
    params.push(offset);
    const offsetIdx = paramIdx++;

    const result = await query(`
      SELECT
        u.user_id, u.role, u.email, u.phone, u.name, u.company_name,
        u.verified, u.blocked, u.locale, u.created_at, u.updated_at,
        COUNT(l.listing_id) AS listings_count
      FROM users u
      LEFT JOIN listings l ON l.owner_id = u.user_id AND l.status != 'archived'
      ${where}
      GROUP BY u.user_id
      ORDER BY ${orderBy}
      LIMIT $${limitIdx} OFFSET $${offsetIdx}
    `, params);

    return ok({
      results: result.rows.map(r => ({ ...r, listings_count: parseInt(r.listings_count) })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (e) {
    console.error('users-list error:', e);
    return err(500, 'INTERNAL_ERROR', e.message);
  }
};
```

### 2.10 ubdoz-dev-users-update — PUT /admin/users/{id} (создана 22.04)

```javascript
import { query } from '/opt/nodejs/utils/db.mjs';
import { ok, err } from '/opt/nodejs/utils/response.mjs';

export const handler = async (event) => {
  try {
    const claims = event.requestContext?.authorizer?.claims || {};
    const userId = claims.sub;
    const userRole = claims['custom:role'] || 'buyer';
    if (!userId) return err(401, 'UNAUTHORIZED', 'Missing user');
    if (userRole !== 'admin') return err(403, 'FORBIDDEN', 'Admin only');

    const id = event.pathParameters?.id;
    if (!id) return err(400, 'VALIDATION_ERROR', 'Missing user id');

    const b = JSON.parse(event.body || '{}');

    const existing = await query('SELECT user_id FROM users WHERE user_id = $1', [id]);
    if (existing.rows.length === 0) return err(404, 'NOT_FOUND', 'User not found');

    const updates = [];
    const params = [];
    let paramIdx = 1;

    const fieldMap = {
      role:        { col: 'role',         cast: '::user_role' },
      name:        { col: 'name' },
      phone:       { col: 'phone' },
      companyName: { col: 'company_name' },
      verified:    { col: 'verified' },
      blocked:     { col: 'blocked' },
      locale:      { col: 'locale' },
    };

    for (const [key, { col, cast }] of Object.entries(fieldMap)) {
      if (b[key] !== undefined) {
        updates.push(`${col} = $${paramIdx}${cast || ''}`);
        params.push(b[key]);
        paramIdx++;
      }
    }

    if (updates.length === 0) return err(400, 'VALIDATION_ERROR', 'No fields to update');

    if (b.role) {
      const valid = ['buyer','agent','developer','admin'];
      if (!valid.includes(b.role)) return err(400, 'VALIDATION_ERROR', 'Invalid role');
    }

    updates.push('updated_at = NOW()');
    params.push(id);
    const idIdx = paramIdx;

    const result = await query(
      `UPDATE users SET ${updates.join(', ')} WHERE user_id = $${idIdx}
       RETURNING user_id, role, email, phone, name, company_name, verified, blocked, locale, updated_at`,
      params
    );

    return ok(result.rows[0]);
  } catch (e) {
    console.error('users-update error:', e);
    return err(500, 'INTERNAL_ERROR', e.message);
  }
};
```

### 2.11 ubdoz-dev-admin-stats — GET /admin/stats (создана 22.04)

```javascript
import { query } from '/opt/nodejs/utils/db.mjs';
import { ok, err } from '/opt/nodejs/utils/response.mjs';

export const handler = async (event) => {
  try {
    const claims = event.requestContext?.authorizer?.claims || {};
    const userId = claims.sub;
    const userRole = claims['custom:role'] || 'buyer';
    if (!userId) return err(401, 'UNAUTHORIZED', 'Missing user');
    if (userRole !== 'admin') return err(403, 'FORBIDDEN', 'Admin only');

    const result = await query(`
      SELECT
        (SELECT COUNT(*) FROM listings WHERE status = 'moderation') AS moderation_count,
        (SELECT COUNT(*) FROM listings WHERE status = 'active') AS active_count,
        (SELECT COUNT(*) FROM listings WHERE status = 'sold') AS sold_count,
        (SELECT COUNT(*) FROM listings WHERE status = 'archived') AS archived_count,
        (SELECT COUNT(*) FROM listings WHERE status = 'rejected') AS rejected_count,
        (SELECT COUNT(*) FROM listings) AS total_listings,
        (SELECT COUNT(*) FROM users) AS total_users,
        (SELECT COUNT(*) FROM users WHERE role = 'buyer') AS buyers_count,
        (SELECT COUNT(*) FROM users WHERE role = 'agent') AS agents_count,
        (SELECT COUNT(*) FROM users WHERE role = 'developer') AS developers_count,
        (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admins_count,
        (SELECT COUNT(*) FROM users WHERE blocked = TRUE) AS blocked_users_count,
        (SELECT COUNT(*) FROM users WHERE created_at > NOW() - INTERVAL '7 days') AS new_users_7d,
        (SELECT COUNT(*) FROM listings WHERE created_at > NOW() - INTERVAL '7 days') AS new_listings_7d,
        (SELECT COUNT(*) FROM listings WHERE created_at > NOW() - INTERVAL '1 day') AS new_listings_today,
        (SELECT COUNT(*) FROM media) AS total_media
    `);

    const parsed = {};
    for (const [key, val] of Object.entries(result.rows[0])) {
      parsed[key] = parseInt(val) || 0;
    }

    return ok(parsed);
  } catch (e) {
    console.error('admin-stats error:', e);
    return err(500, 'INTERNAL_ERROR', e.message);
  }
};
```

---

## 3. API Gateway — полная карта маршрутов (верифицировано 22.04)

**API ID:** `avxad9i0r6` | **Stage:** `v1` | **Base URL:** `https://api.ubdoz.unilayer.solutions`

| Метод | Путь | Lambda | Auth | Описание |
|-------|------|--------|------|----------|
| GET | `/health` | ubdoz-dev-health | — | Health check + DB ping |
| POST | `/listings/query` | ubdoz-dev-listings-query | — | Поиск с фильтрами (status, price, type, bedrooms, location, ownerId) |
| GET | `/listings/{id}` | ubdoz-dev-listings-get | — | Полная карточка + media, POI, external_areas |
| POST | `/listings` | ubdoz-dev-listings-create | Cognito | Создание объекта → status: moderation |
| PUT | `/listings/{id}` | ubdoz-dev-listings-update | Cognito | Редактирование / смена статуса (модерация) |
| DELETE | `/listings/{id}` | ubdoz-dev-listings-delete | Cognito | Мягкое удаление → status: archived |
| POST | `/media/upload` | ubdoz-dev-media-upload | Cognito | Presigned S3 URL для загрузки |
| POST | `/auth/sync` | ubdoz-dev-users-sync | Cognito | Синхронизация Cognito → PostgreSQL users |
| GET | `/admin/users` | ubdoz-dev-users-list | Cognito (admin) | Список пользователей с фильтрами |
| PUT | `/admin/users/{id}` | ubdoz-dev-users-update | Cognito (admin) | Редактирование пользователя |
| GET | `/admin/stats` | ubdoz-dev-admin-stats | Cognito (admin) | Агрегированная статистика |

**CORS:** OPTIONS на каждом ресурсе с `Allow-Origin: *`, `Allow-Headers: Content-Type,Authorization`.

---

## 4. Cognito

| Параметр | Значение |
|----------|----------|
| User Pool ID | `eu-north-1_wmN5OAbun` |
| Client ID | `56qp1102ceigujq0vsi121h61k` |
| Custom attributes | `custom:role` (String, mutable) |
| Sign-in | Email + Phone |
| Password | min 8, lowercase + digit |
| Token TTL | Access/ID: 1 час, Refresh: 30 дней |

**Поток аутентификации (фронтенд):**
1. Регистрация → Cognito `signUp` (email, password, name, custom:role)
2. Подтверждение email → `confirmRegistration` (код из письма)
3. Логин → `authenticateUser` → JWT tokens
4. Сразу после логина → `POST /auth/sync` (с JWT) → INSERT/UPDATE в `users`
5. Все запросы → `Authorization: Bearer {idToken}`

**JWT claims в Lambda:** `sub`, `email`, `name`, `custom:role`, `phone_number`

---

## 5. Маппинг полей API ↔ БД

> **ВНИМАНИЕ:** Реальные колонки в БД отличаются от ТЗ v2.0 (раздел 3.4).

| API (camelCase) | БД (snake_case) | Тип | Примечание |
|----------------|-----------------|-----|------------|
| `listingType` | `listing_type` | ENUM listing_type | sale, rent |
| `propertyType` | `property_type` | ENUM property_type | apartment, house, villa, commercial, land, newbuild |
| `priceUsd` | `price_usd` | NUMERIC(12,2) | |
| `areaTotal` | `area_total` | NUMERIC | ТЗ: `area_total_sqm` |
| `areaLiving` | `area_living` | NUMERIC | ТЗ: `area_living_sqm` |
| `areaKitchen` | `area_kitchen` | NUMERIC | ТЗ: `area_kitchen_sqm` |
| `floorCurrent` | `floor_current` | INT | ТЗ: `floor_number` |
| `floorTotal` | `floor_total` | INT | ТЗ: `total_floors` |
| `yearBuilt` | `year_built` | INT | ТЗ: `build_year` |
| `ceilingHeight` | `ceiling_height` | NUMERIC | ТЗ: `ceiling_height_m` |
| `hasElevator` | `has_elevator` | BOOLEAN | ТЗ: `elevator_count` |
| `hasParking` | `has_parking` | BOOLEAN | ТЗ: `parking_types[]` |
| `hasFurniture` | `has_furniture` | BOOLEAN | Нет в ТЗ |
| `address` | `address` | VARCHAR | Нет в ТЗ (упрощённый адрес) |

---

## 6. Шаблон создания новой Lambda

```bash
# 1. Написать index.mjs
mkdir -p ~/ubdoz-backend/my-function
cat > ~/ubdoz-backend/my-function/index.mjs << 'EOF'
import { query } from '/opt/nodejs/utils/db.mjs';
import { ok, err } from '/opt/nodejs/utils/response.mjs';

export const handler = async (event) => {
  try {
    const claims = event.requestContext?.authorizer?.claims || {};
    const userId = claims.sub;
    if (!userId) return err(401, 'UNAUTHORIZED', 'Missing user');
    // ... бизнес-логика ...
    return ok({ result: 'success' });
  } catch (e) {
    console.error('error:', e);
    return err(500, 'INTERNAL_ERROR', e.message);
  }
};
EOF

# 2. Упаковать и создать
cd ~/ubdoz-backend/my-function && zip -j /tmp/my-function.zip index.mjs

# 3. Параметры из существующей Lambda
EXISTING=ubdoz-dev-listings-create
FN_CONFIG=$(aws lambda get-function-configuration --function-name $EXISTING --region eu-north-1 --output json)
ROLE_ARN=$(echo "$FN_CONFIG" | python3 -c "import json,sys; print(json.load(sys.stdin)['Role'])")
LAYER_ARN=$(echo "$FN_CONFIG" | python3 -c "import json,sys; print(json.load(sys.stdin)['Layers'][0]['Arn'])")
SUBNET_IDS=$(echo "$FN_CONFIG" | python3 -c "import json,sys; print(','.join(json.load(sys.stdin)['VpcConfig']['SubnetIds']))")
SG_IDS=$(echo "$FN_CONFIG" | python3 -c "import json,sys; print(','.join(json.load(sys.stdin)['VpcConfig']['SecurityGroupIds']))")
ENV_JSON=$(echo "$FN_CONFIG" | python3 -c "import json,sys; print(json.dumps(json.load(sys.stdin)['Environment']))")

# 4. Создать
aws lambda create-function \
  --function-name ubdoz-dev-my-function \
  --runtime nodejs20.x --handler index.handler \
  --role "$ROLE_ARN" --layers "$LAYER_ARN" \
  --timeout 15 --memory-size 256 \
  --vpc-config "SubnetIds=$SUBNET_IDS,SecurityGroupIds=$SG_IDS" \
  --environment "$ENV_JSON" \
  --zip-file fileb:///tmp/my-function.zip \
  --region eu-north-1

# 5. Обновить код существующей
aws lambda update-function-code \
  --function-name ubdoz-dev-my-function \
  --zip-file fileb:///tmp/my-function.zip \
  --region eu-north-1
```

---

## 7. Реальная миграция 001_init.sql (первые 80 строк)

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TYPE listing_status AS ENUM ('draft','moderation','active','sold','archived','rejected');
CREATE TYPE listing_type AS ENUM ('sale','rent');
CREATE TYPE property_type AS ENUM ('apartment','house','villa','commercial','land','newbuild');
CREATE TYPE address_type AS ENUM ('street','block','project');
CREATE TYPE building_type AS ENUM ('monolith','panel','brick','frame');
CREATE TYPE condition_type AS ENUM ('new','renovated','good','needs_repair','shell');
CREATE TYPE finish_type AS ENUM ('full','white_box','shell');
CREATE TYPE heating_type AS ENUM ('central','autonomous','electric','none');
CREATE TYPE hot_water_type AS ENUM ('central','boiler','none');
CREATE TYPE lobby_type AS ENUM ('standard','premium','concierge');
CREATE TYPE media_type AS ENUM ('photo','video','audio','virtualTour','floorPlan');
CREATE TYPE user_role AS ENUM ('buyer','agent','developer','admin');
CREATE TYPE currency_type AS ENUM ('USD','SOM');
CREATE TYPE developer_plan AS ENUM ('free','basic','premium');
CREATE TYPE analytics_event_type AS ENUM ('view','contact','search','favorite');

CREATE TABLE users (
    user_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    role user_role NOT NULL DEFAULT 'buyer',
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20),
    name VARCHAR(255) NOT NULL,
    company_name VARCHAR(255),
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    blocked BOOLEAN NOT NULL DEFAULT FALSE,
    locale VARCHAR(5) NOT NULL DEFAULT 'ru',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_email ON users(email);
```

Полный файл миграции: восстановлен из `ubdoz-dev-migrate` Lambda.

---

*Документ: Реальный код бэкенда | Версия: 2.0 | 22 апреля 2026*
*12 Lambda-функций, 11 API-маршрутов — всё задеплоено и работает*
