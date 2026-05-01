# 05_API_CONTRACT.md — Примечание

> **⚠ Этот документ описывает ЦЕЛЕВОЙ API-контракт из ТЗ v2.0.**
> **Реальный работающий API отличается — см. 15_BACKEND_CODE.md, секция 3 «API Gateway — полная карта маршрутов».**
>
> Основные отличия реализации от ТЗ:
> - Базовый URL: `https://api.ubdoz.unilayer.solutions` (не abod.uz)
> - 13 маршрутов задеплоены (не все из ТЗ)
> - Добавлены: PUT /listings/{id}, PUT/DELETE /media/{id}, POST /auth/sync, GET /admin/users, PUT /admin/users/{id}, GET /admin/stats
> - Маппинг полей camelCase→snake_case отличается от ТЗ (см. 15_BACKEND_CODE.md секция 5)
> - AI Search (/search) — реализован на фронтенде через Gemini Flash, не через Lambda (Фаза 2)
> - WebSocket AI-чат — не реализован (Фаза 2)
