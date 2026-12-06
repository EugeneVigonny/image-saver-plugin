# Модуль openapi

Документ описывает `src/interface/http/openapi.rs`.

## Назначение

Модуль объявляет спецификацию OpenAPI через utoipa: список путей, схем компонентов и теги аудиторий.

## Состав

| Элемент | Содержание |
|---------|------------|
| `paths` | Client handlers + GUI handlers |
| `components.schemas` | DTO ответов/запросов и `SaveImageMultipartRequest` |
| `tags` | `client` (`/client/v1`), `gui` (`/gui/v1`) |

Пути в атрибутах `#[utoipa::path]` задаются полностью (`/client/v1/...`, `/gui/v1/...`). Legacy `/v1` в OpenAPI не документируется отдельно (тот же контракт, что client).

## Порядок публикации

1. `ApiDoc` реализует `OpenApi`.
2. `routes::build_router` вызывает `ApiDoc::openapi()`.
3. Swagger UI монтируется на `/swagger-ui` со схемой `/api-doc/openapi.json`.

## Ограничения

- Документация эндпоинтов задаётся атрибутами `#[utoipa::path]` в `client/handlers` и `gui/handlers`.
- Изменение контракта DTO требует обновления списка `schemas` в `ApiDoc`.

## Связанные документы

- [Маршруты](routes.md)
- [Обработчики](handlers.md)
- [DTO](../../application/dto.md)
