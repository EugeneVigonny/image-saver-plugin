# Структура image-saver-daemon

Документ описывает организацию исходного кода, слои приложения и потоки данных локального HTTP-демона сохранения изображений.

## Назначение

Документ задаёт карту проекта для разработчиков. Детальное описание отдельных модулей приведено в соответствующих файлах каталога `docs/`.

## Назначение приложения

Демон принимает HTTP-запросы от расширения браузера, сохраняет изображения на диск и ведёт индекс метаданных в SQLite. Прослушивание выполняется только на loopback.

## Дерево каталогов

```
image-saver-daemon/
├── Cargo.toml
├── .env.example
├── migrations/                 # схема SQLite (sqlx migrate)
├── docs/                       # документация модулей
└── src/
    ├── main.rs                 # bootstrap и запуск сервера
    ├── application/            # прикладная логика
    │   ├── dto.rs
    │   ├── commands/           # запись: файл, каталог
    │   └── queries/            # чтение: health, поиск, exists
    ├── infrastructure/         # доступ к SQLite
    │   └── sqlite_files.rs
    └── interface/              # внешние адаптеры
        └── http/               # Axum: routes, handlers, OpenAPI
```

## Слои

Зависимости направлены внутрь: `interface` → `application` ← `infrastructure` (вызов из handlers).

| Слой | Каталог | Ответственность |
|------|---------|-----------------|
| Bootstrap | `src/main.rs` | Окружение, tracing, пул БД, CORS, bind, shutdown |
| Interface | `src/interface/http/` | HTTP API, разбор запросов, коды ошибок, Swagger |
| Application | `src/application/` | Команды, запросы, DTO, валидация имён и опций |
| Infrastructure | `src/infrastructure/` | Репозиторий таблицы `files` |
| Persistence | `migrations/` | DDL и эволюция схемы |

## Модули application

| Группа | Модули | Роль |
|--------|--------|------|
| DTO | `dto` | Контракты JSON и схемы OpenAPI |
| Commands | `save_image`, `set_save_directory` | Изменение состояния на диске / проверка каталога |
| Queries | `health`, `image_exists`, `find_image_by_name`, `find_images_by_names` | Чтение статуса и поиск (часть — валидация для handlers) |

## Модули interface/http

| Модуль | Роль |
|--------|------|
| `routes` | Router, `AppState`, лимит тела 50 МиБ |
| `handlers` | Связка HTTP → use-case / SQLite |
| `error_mapper` | Коды `E_*` → HTTP-статусы |
| `types` | Query и multipart-хелперы |
| `openapi` | Спецификация utoipa |

## Потоки данных

### Сохранение изображения

1. Клиент отправляет `POST /client/v1/images` (multipart: `meta`, `file`).
2. Handler читает `save_directory` из `AppState`.
3. `save_image` записывает файл на диск (опционально resize/quality).
4. Handler вычисляет MD5 и выполняет upsert в SQLite через `sqlite_files::insert_file`.

### Поиск и проверка существования

1. Handler валидирует имя через query-модуль application.
2. Результат читается из SQLite (`exists_by_full_name`, `find_by_name`, `find_by_names`).
3. Файловая система для ответа не сканируется.

### Каталог сохранения

1. `PUT /client/v1/save-directory` вызывает `set_save_directory` (абсолютный путь, probe-запись).
2. Путь сохраняется в `AppState.save_directory`.
3. Значение используется командой `save_image`; в БД не персистится.

## Состояние runtime

| Компонент | Хранение | Жизненный цикл |
|-----------|----------|----------------|
| `save_directory` | `Arc<RwLock<Option<PathBuf>>>` в `AppState` | До перезапуска процесса |
| Пул SQLite | `OnceLock<SqlitePool>` в `sqlite_files` | Инициализация в `main` |
| Файлы изображений | Каталог на диске | Создаются командой `save_image` |
| Метаданные | Таблица `files` | Миграции + CRUD в `sqlite_files` |

## HTTP API (кратко)

Контроллеры разделены: `/client/v1` (расширение), `/gui/v1` (GUI: галерея и удаление). Legacy `/v1` — alias на client.

| Метод | Путь | Назначение |
|-------|------|------------|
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

## Стек

| Компонент | Технология |
|-----------|------------|
| Runtime | Tokio |
| HTTP | Axum 0.8, tower-http (CORS) |
| БД | SQLite через sqlx (WAL, migrate) |
| Изображения | crate `image` |
| Документация API | utoipa, utoipa-swagger-ui |
| Хеш | md5 |
| Конфигурация | dotenvy, переменные окружения |

## Параметры окружения

| Параметр | Описание | Значение по умолчанию |
|----------|----------|------------------------|
| `DAEMON_BASE_URL` | URL bind (только loopback) | `http://127.0.0.1:8765` |
| `DATABASE_URL` | URL SQLite | `sqlite:<repo>/database/image-saver-daemon.db` |
| `RUST_LOG` | Фильтр tracing | `image_saver_daemon=info,tower_http=info` |

## Ограничения

- Bind разрешён только на IP loopback.
- Пул SQLite: одно соединение (`max_connections = 1`).
- Удаление записи по id не удаляет файл с диска.
- Каталог сохранения хранится только в памяти процесса.
- Exists/find используют SQLite; FS-реализации query-модулей в handlers служат валидации имён.

## Связанные документы

- [Оглавление документации](README.md)
- [База данных](database.md)
- [Точка входа](main.md)
- [Слой application](application/README.md)
- [SQLite-хранилище](infrastructure/sqlite_files.md)
- [HTTP-интерфейс](interface/http/README.md)
- [Миграции](migrations.md)
