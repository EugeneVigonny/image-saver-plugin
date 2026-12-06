# HTTP-интерфейс

Документ описывает слой `src/interface/http/`.

## Назначение

Слой адаптирует прикладную логику к HTTP API на Axum: маршрутизация, разбор запросов, маппинг ошибок и публикация OpenAPI.

API разделён по аудиториям на уровне контроллеров:

| Префикс | Аудитория | Модуль |
|---------|-----------|--------|
| `/client/v1` | Расширение браузера (клиент) | `interface/http/client/` |
| `/gui/v1` | Настольный GUI (только чтение статуса/галереи) | `interface/http/gui/` |
| `/v1` | **Deprecated** alias на те же handlers, что `/client/v1` | nest того же `client::routes` |

Application и infrastructure общие; дублируется только HTTP-адаптер.

## Состав

| Модуль | Назначение |
|--------|------------|
| `routes` | Сборка объединённого router и `AppState` |
| `client` | Контроллеры и маршруты клиента |
| `gui` | Контроллеры и маршруты GUI |
| `error_mapper` | Преобразование ошибок в HTTP-статусы |
| `types` | Query-параметры и multipart-хелперы |
| `openapi` | Спецификация utoipa и Swagger UI |

## Порядок обработки запроса

1. Корневой router направляет запрос в nest `/client/v1`, `/gui/v1` или legacy `/v1`.
2. Handler разбирает JSON, query или multipart.
3. Вызывается команда, запрос или операция SQLite.
4. Успех сериализуется в DTO; ошибка — через `error_mapper`.

## Эндпоинты client (`/client/v1`)

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/client/v1/health` | Состояние демона |
| `GET`/`PUT` | `/client/v1/save-directory` | Каталог сохранения |
| `GET`/`POST` | `/client/v1/images` | Страница метаданных / загрузка |
| `GET` | `/client/v1/images/{id}` | Чтение записи |
| `GET` | `/client/v1/images/info` | Число записей |
| `GET` | `/client/v1/images/exists` | Проверка `full_name` |
| `GET` | `/client/v1/images/find` | Поиск по stem |
| `POST` | `/client/v1/images/find-batch` | Пакетный поиск |

## Эндпоинты gui (`/gui/v1`)

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/gui/v1/health` | Состояние демона |
| `GET` | `/gui/v1/save-directory` | Текущий каталог (или `E_NOT_CONFIGURED`) |
| `GET` | `/gui/v1/images/info` | Число записей |
| `GET` | `/gui/v1/images` | Страница метаданных (`page`, `page_size`) |
| `DELETE` | `/gui/v1/images/{id}` | Удаление файла с диска и строки БД |

## Служебные

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/swagger-ui/` | Swagger UI |
| `GET` | `/api-doc/openapi.json` | Схема OpenAPI |

## Ограничения

- Лимит тела запроса — 50 МиБ.
- CORS разрешает любые origin, methods и headers.
- Bind выполняется только на loopback.
- Legacy `/v1` сохраняется временно; новый код обязан использовать `/client/v1` или `/gui/v1`.

## Связанные документы

- [Маршруты](routes.md)
- [Обработчики](handlers.md)
- [Клиентский API](client.md)
- [GUI API](gui.md)
- [OpenAPI](openapi.md)
