# Client HTTP API

Документ описывает модуль `src/interface/http/client/`.

## Назначение

HTTP-контракт для расширения браузера: настройка каталога, проверка/поиск изображений, загрузка файлов, CRUD метаданных в SQLite.

Базовый префикс: `/client/v1`. Legacy-префикс `/v1` монтирует тот же `client::routes::router()` и считается устаревшим.

## Состав

| Файл | Назначение |
|------|------------|
| `routes.rs` | Относительные маршруты под nest |
| `handlers.rs` | Контроллеры client |

## Маршруты (относительно `/client/v1`)

| Метод | Относительный путь |
|-------|-------------------|
| `GET` | `/health` |
| `GET`/`PUT` | `/save-directory` |
| `GET` | `/images/exists` |
| `GET` | `/images/find` |
| `POST` | `/images/find-batch` |
| `GET`/`POST` | `/images` |
| `GET` | `/images/{id}` |
| `GET` | `/images/info` |

Клиент расширения: `entrypoints/background.ts` вызывает пути `/client/v1/...`.

## Связанные документы

- [HTTP-интерфейс](README.md)
- [Обработчики](handlers.md)
- [Маршруты](routes.md)
