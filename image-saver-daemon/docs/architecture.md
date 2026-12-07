# Структура image-saver-daemon

Карта исходного кода локального HTTP-демона: слои, потоки данных, HTTP API и стек. Детали модулей — в связанных `docs/*.md`.

## 1) Назначение

Демон принимает HTTP-запросы от расширения браузера и настольного GUI (Tauri), сохраняет изображения на диск и ведёт индекс метаданных в SQLite. Прослушивание только на loopback (`DAEMON_BASE_URL` по умолчанию `http://127.0.0.1:8765`). Отдельного модуля `domain/` нет.

Crate `image-saver-daemon` (edition `2024`): Tokio, Axum 0.8, sqlx SQLite, `image`, utoipa/Swagger, md5, dotenvy. Команды: `cargo run`, `cargo build --release`, `cargo test` (Makefile нет).

## 2) Где вызывается

| Вход | Цепочка |
| --- | --- |
| CLI | `src/main.rs` → `load_env` → `init_tracing` → `start_daemon` → Ctrl+C → `DaemonHandle::shutdown` |
| Библиотека / Tauri | `src/lib.rs` → `DaemonConfig`, `start_daemon`, `DaemonHandle`, хелперы пути БД |
| БД по умолчанию | `<repo>/database/image-saver-daemon.db` |

Реальная инициализация сервера — `src/lib.rs`; `main.rs` — тонкий CLI.

## 3) Дерево каталогов

```
image-saver-daemon/
├── Cargo.toml
├── .env.example
├── migrations/                 # схема SQLite (sqlx migrate)
├── docs/                       # плоские docs/*.md
└── src/
    ├── main.rs                 # CLI: env, tracing, start/shutdown
    ├── lib.rs                  # DaemonConfig, start_daemon, DaemonHandle
    ├── application/            # прикладная логика
    │   ├── dto.rs
    │   ├── commands/           # save_image, set_save_directory, delete_image
    │   └── queries/            # health, image_exists, find_*
    ├── infrastructure/         # доступ к SQLite
    │   └── sqlite_files.rs
    └── interface/              # внешние адаптеры
        └── http/               # Axum
            ├── routes.rs
            ├── client/         # /client/v1
            ├── gui/            # /gui/v1
            ├── error_mapper.rs
            ├── types.rs
            └── openapi.rs
```

## 4) Слои

Зависимости: `interface` → `application` ← `infrastructure` (вызов из обработчиков). Persistence — `migrations/`.

| Слой | Каталог | Ответственность |
| --- | --- | --- |
| Запуск | `src/lib.rs` (+ CLI `src/main.rs`) | Пул БД, CORS, bind, shutdown; CLI — env и tracing |
| Interface | `src/interface/http/` | HTTP API, коды ошибок, Swagger; `client/` и `gui/` |
| Application | `src/application/` | Команды, запросы, DTO, проверка имён и опций |
| Infrastructure | `src/infrastructure/` | Репозиторий таблицы `files` (`OnceLock` pool) |
| Persistence | `migrations/` | DDL и эволюция схемы |

## 5) Модули application

| Группа | Модули | Роль |
| --- | --- | --- |
| DTO | `dto` | Контракты JSON и схемы OpenAPI |
| Commands | `save_image`, `set_save_directory`, `delete_image` | Диск / каталог / удаление файла+строки |
| Queries | `health`, `image_exists`, `find_image_by_name`, `find_images_by_names` | Статус и поиск (часть — проверка для обработчиков) |

Подробности: [`docs/APPLICATION.md`](APPLICATION.md).

## 6) Модули interface/http

| Модуль | Роль |
| --- | --- |
| `routes` | Router, `AppState`, лимит тела 50 МиБ |
| `client` | Обработчики и маршруты расширения |
| `gui` | Обработчики и маршруты GUI (чтение + `DELETE`) |
| `error_mapper` | Коды `E_*` → HTTP-статусы |
| `types` | Query и multipart-хелперы |
| `openapi` | Спецификация utoipa |

Подробности: [`docs/HTTP.md`](HTTP.md).

## 7) Потоки данных

### Сохранение изображения

1. Клиент: `POST /client/v1/images` (multipart: `meta`, `file`).
2. Обработчик читает `save_directory` из `AppState`.
3. `save_image` пишет файл на диск (опционально resize/quality).
4. Обработчик считает MD5 и делает upsert через `sqlite_files::insert_file`.

### Поиск и проверка существования

1. Обработчик проверяет имя через query-модуль application.
2. Результат из SQLite (`exists_by_full_name`, `find_by_name`, `find_by_names`).
3. Файловая система для ответа не сканируется.

### Каталог сохранения

1. `PUT /client/v1/save-directory` → `set_save_directory` (абсолютный путь, probe-запись).
2. Путь в `AppState.save_directory`; в БД не сохраняется.

### Удаление изображения

1. GUI: `DELETE /gui/v1/images/{id}` → `delete_image`.
2. Снять файл по `path` из БД (`NotFound` на диске игнорировать).
3. Удалить строку через `sqlite_files::delete_file_by_id`.
4. Тест: `gui_delete_image_removes_file_and_db_row`.

## 8) Состояние среды выполнения

| Компонент | Хранение | Жизненный цикл |
| --- | --- | --- |
| `save_directory` | `Arc<RwLock<Option<PathBuf>>>` в `AppState` | До перезапуска процесса |
| Пул SQLite | `OnceLock<SqlitePool>` в `sqlite_files` | Инициализация в `start_daemon` |
| Файлы изображений | Каталог на диске | `save_image` / удаление `delete_image` |
| Метаданные | Таблица `files` | Миграции + CRUD в `sqlite_files` |

## 9) HTTP API (кратко)

Контроллеры: `/client/v1` (расширение), `/gui/v1` (GUI: галерея и удаление). Legacy `/v1` — alias на client.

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
| `GET` | `/gui/v1/health` | Health для GUI |
| `GET` | `/gui/v1/save-directory` | Каталог (чтение) |
| `GET` | `/gui/v1/images`, `/gui/v1/images/info` | Галерея / count |
| `DELETE` | `/gui/v1/images/{id}` | Удаление файла и записи |
| `GET` | `/swagger-ui/` | Swagger UI |

## 10) Стек и окружение

| Компонент | Технология |
| --- | --- |
| Runtime | Tokio |
| HTTP | Axum 0.8, tower-http (CORS) |
| БД | SQLite через sqlx (WAL, migrate) |
| Изображения | crate `image` |
| Документация API | utoipa, utoipa-swagger-ui |
| Хеш | md5 |
| Конфигурация | dotenvy, переменные окружения |

| Параметр | Описание | По умолчанию |
| --- | --- | --- |
| `DAEMON_BASE_URL` | URL bind (только loopback) | `http://127.0.0.1:8765` |
| `DATABASE_URL` | URL SQLite | `sqlite:<repo>/database/image-saver-daemon.db` |
| `RUST_LOG` | Фильтр tracing | `image_saver_daemon=info,tower_http=info` |

## 11) Ограничения

- Bind только на IP loopback.
- Пул SQLite: одно соединение (`max_connections = 1`).
- `delete_image` удаляет файл на диске и строку БД; низкоуровневый `delete_file_by_id` трогает только строку.
- Каталог сохранения — только в памяти процесса.
- Exists/find используют SQLite; FS-реализации query-модулей в обработчиках — для проверки имён.

## См. также

- [`docs/README.md`](README.md)
- [`docs/run.md`](run.md)
- [`docs/main.md`](main.md)
- [`docs/APPLICATION.md`](APPLICATION.md)
- [`docs/HTTP.md`](HTTP.md)
- [`docs/SQLITE_FILES.md`](SQLITE_FILES.md)
- [`docs/database.md`](database.md)
- [`docs/migrations.md`](migrations.md)
