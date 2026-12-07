# HTTP-интерфейс

Слой `src/interface/http/`: адаптация application к Axum — маршрутизация, разбор запросов, коды ошибок, OpenAPI/Swagger.

Application и infrastructure общие; по аудиториям разделены только HTTP-адаптеры `client/` и `gui/`.

## 1) Аудитории и префиксы

| Префикс | Аудитория | Модуль |
| --- | --- | --- |
| `/client/v1` | Расширение браузера | `src/interface/http/client/` |
| `/gui/v1` | Настольный GUI (галерея + удаление) | `src/interface/http/gui/` |
| `/v1` | Устаревший alias на `client::routes` | nest того же router |

## 2) Компоненты

| Модуль | Путь | Роль |
| --- | --- | --- |
| `routes` | `src/interface/http/routes.rs` | `AppState`, `build_router`, лимит тела 50 МиБ |
| `client` | `src/interface/http/client/` | Маршруты и обработчики расширения |
| `gui` | `src/interface/http/gui/` | Маршруты и обработчики GUI |
| `error_mapper` | `src/interface/http/error_mapper.rs` | Коды `E_*` → HTTP-статусы |
| `types` | `src/interface/http/types.rs` | Query и multipart-хелперы |
| `openapi` | `src/interface/http/openapi.rs` | Спецификация utoipa |

## 3) Сборка router

1. `ApiDoc::openapi()`.
2. `nest("/client/v1", client::routes::router())`.
3. `nest("/gui/v1", gui::routes::router())`.
4. `nest("/v1", client::routes::router())` — устаревший alias.
5. Swagger UI на `/swagger-ui`, схема `/api-doc/openapi.json`.
6. `DefaultBodyLimit::max(50 * 1024 * 1024)`.
7. `with_state(AppState)`.

`AppState.save_directory`: `Arc<RwLock<Option<PathBuf>>>` — до перезапуска процесса.

## 4) Эндпоинты client (`/client/v1`)

| Метод | Путь | Назначение |
| --- | --- | --- |
| `GET` | `/client/v1/health` | Версия и протокол |
| `GET`/`PUT` | `/client/v1/save-directory` | Каталог сохранения |
| `GET`/`POST` | `/client/v1/images` | Страница метаданных / загрузка |
| `GET` | `/client/v1/images/{id}` | Запись по id |
| `GET` | `/client/v1/images/info` | Число записей |
| `GET` | `/client/v1/images/exists` | Наличие по `full_name` |
| `GET` | `/client/v1/images/find` | Поиск по stem |
| `POST` | `/client/v1/images/find-batch` | Пакетный поиск |

Клиент расширения: `image-saver-plugin/entrypoints/background.ts`.

## 5) Эндпоинты gui (`/gui/v1`)

| Метод | Путь | Назначение |
| --- | --- | --- |
| `GET` | `/gui/v1/health` | Health для GUI |
| `GET` | `/gui/v1/save-directory` | Каталог (чтение) или `E_NOT_CONFIGURED` |
| `GET` | `/gui/v1/images`, `/gui/v1/images/info` | Галерея / count |
| `DELETE` | `/gui/v1/images/{id}` | Удаление файла с диска и строки БД |

GUI не экспонирует upload, find-batch и смену каталога. Каталог задаёт расширение через client API.

Клиент GUI: `image-saver-gui/src/api/http.ts`. Ответ `400` / `E_NOT_CONFIGURED` на `/gui/v1/save-directory` — штатное «каталог не настроен»; в буфер логов GUI уровнем `error` не пишется.

## 6) Обработчики

| Обработчик (client) | Источник | Поведение |
| --- | --- | --- |
| `health_handler` | `queries::health` | Статус |
| `set_save_directory_handler` | `commands::set_save_directory` | Путь → `AppState` |
| `get_save_directory_handler` | `AppState` | Путь или `E_NOT_CONFIGURED` |
| `image_exists_handler` | проверка имени + SQLite | `exists_by_full_name` |
| `find_image_by_name_handler` | проверка + SQLite | `find_by_name` |
| `find_images_batch_handler` | проверка + SQLite | `find_by_names` |
| `images_page_handler` | SQLite | `page_size` 1..=100, default `10` |
| `save_image_handler` | command + SQLite | Файл + upsert |
| `get_image_by_id_handler` | SQLite | Метаданные по id |
| `images_table_status_handler` | SQLite | `COUNT(*)` |

| Обработчик (gui) | Делегирование / вызов | Путь |
| --- | --- | --- |
| `health_handler` | `client::health_handler` | `/gui/v1/health` |
| `get_save_directory_handler` | `client::…` | `/gui/v1/save-directory` |
| `images_page_handler` | `client::…` | `/gui/v1/images` |
| `images_table_status_handler` | `client::…` | `/gui/v1/images/info` |
| `delete_image_by_id_handler` | `commands::delete_image` | `/gui/v1/images/{id}` |

Сохранение (`save_image_handler`): multipart `meta` + `file` → `save_image` → MD5 исходных байтов → `insert_file`.

Удаление: файл по `path` из БД (отсутствие на диске — не ошибка) → `delete_file_by_id`. Тест: `gui_delete_image_removes_file_and_db_row`.

## 7) Ошибки (`error_mapper`)

| Функция | HTTP | Код |
| --- | --- | --- |
| `bad_request` | `400` | от вызывающего |
| `not_found` | `404` | от вызывающего |
| `payload_too_large` | `413` | `E_PAYLOAD_TOO_LARGE` |
| `internal_io` | `500` | `E_IO` |
| `unsupported_media` | `415` | `E_UNSUPPORTED_MEDIA` |
| `image_decode` | `500` | `E_IMAGE_DECODE` |

Коды в обработчиках: `E_INVALID_INPUT`, `E_NOT_CONFIGURED`, `E_NOT_FOUND`, `E_PAYLOAD_TOO_LARGE`, `E_UNSUPPORTED_MEDIA`, `E_IMAGE_DECODE`, `E_IO`. Тело — JSON `ErrorResponse` (`ok = false`).

## 8) Типы HTTP (`types`)

| Тип | Назначение |
| --- | --- |
| `ImageExistsQuery` | Query `file_name` |
| `FindImageByNameQuery` | Query `name` |
| `ImagesPageQuery` | `page`, `page_size` (1..=100, default 10) |
| `MultipartParts` | Накопление `meta` и `file_bytes` |
| `SaveImageMultipartRequest` | Описание multipart для utoipa (не runtime-парсинг) |

## 9) OpenAPI

`ApiDoc`: paths = client + gui handlers; schemas = DTO + `SaveImageMultipartRequest`; теги `client` / `gui`. Устаревший `/v1` в схеме отдельно не дублируется. Атрибуты `#[utoipa::path]` — полные пути `/client/v1/...`, `/gui/v1/...`.

## 10) Ограничения

- Лимит тела — 50 МиБ; CORS — любые origin, methods, headers; bind только loopback.
- Новый код обязан использовать `/client/v1` или `/gui/v1`, не legacy `/v1`.
- Exists/find: проверка имён через query-модули с каталогом `.`; результат из БД.

## См. также

- [`docs/architecture.md`](architecture.md)
- [`docs/APPLICATION.md`](APPLICATION.md)
- [`docs/main.md`](main.md)
- [`docs/gui-screen-main.md`](gui-screen-main.md)
