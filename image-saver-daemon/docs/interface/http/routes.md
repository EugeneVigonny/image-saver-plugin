# Модуль routes

Документ описывает `src/interface/http/routes.rs`.

## Назначение

Модуль определяет `AppState` и собирает Axum `Router`: nest клиентского и GUI API, legacy-alias, Swagger UI и ограничение размера тела.

## Состояние

| Поле | Тип | Назначение |
|------|-----|------------|
| `save_directory` | `Arc<RwLock<Option<PathBuf>>>` | Текущий каталог сохранения |

## Порядок сборки

1. Сформировать OpenAPI-документ через `ApiDoc::openapi()`.
2. `nest("/client/v1", client::routes::router())`.
3. `nest("/gui/v1", gui::routes::router())`.
4. `nest("/v1", client::routes::router())` — deprecated alias.
5. Подключить Swagger UI на `/swagger-ui` со схемой `/api-doc/openapi.json`.
6. Установить `DefaultBodyLimit::max(50 * 1024 * 1024)`.
7. Привязать `AppState` через `with_state`.

Относительные пути внутри nest задаются в `client/routes.rs` и `gui/routes.rs` (например `/health`, `/images`).

## Ограничения

- Максимальный размер тела — 50 МиБ.
- Модуль содержит интеграционные тесты router (пути `/client/v1`, `/gui/v1`, alias `/v1/health`).

## Связанные документы

- [Клиентский API](client.md)
- [GUI API](gui.md)
- [Обработчики](handlers.md)
- [OpenAPI](openapi.md)
- [Точка входа](../../main.md)
