# Миграции SQLite

Документ описывает каталог `migrations/`: состав файлов, итоговую схему таблицы `files` и порядок применения через sqlx.

## Назначение

Миграции задают схему метаданных сохранённых изображений. Применяются автоматически при старте демона. Клиентский код чтения и записи — модуль `sqlite_files`.

## Требования

- Каталог `migrations/` расположен в корне пакета `image-saver-daemon`.
- Имена файлов соответствуют формату sqlx: `<YYYYMMDDHHMMSS>_<slug>.sql`.
- Переменная `DATABASE_URL` указывает на файл SQLite (по умолчанию `sqlite:<repo>/database/image-saver-daemon.db`).

## Состав каталога

| Файл | Версия (timestamp) | Назначение |
|------|--------------------|------------|
| `20260407212300_create_files_table.sql` | `20260407212300` | Создание таблицы `files` и индексов |
| `20260407235500_add_created_updated_at_to_files.sql` | `20260407235500` | Добавление `created_at`, `updated_at` и backfill |

## Порядок применения

1. Подключиться к БД по `DATABASE_URL` с `create_if_missing(true)`.
2. Выполнить `PRAGMA journal_mode = WAL`.
3. Выполнить `PRAGMA busy_timeout = 5000`.
4. Запустить `sqlx::migrate!().run(&pool)` — макрос встраивает SQL из `migrations/` на этапе сборки.
5. sqlx создаёт служебную таблицу `_sqlx_migrations` и применяет только ещё не зафиксированные версии по возрастанию timestamp.

Повторный запуск демона не повторяет уже применённые миграции.

## Миграция 1: создание таблицы files

Файл: `migrations/20260407212300_create_files_table.sql`.

### Действия

1. Создать таблицу `files`, если она отсутствует.
2. Создать индексы по `name`, `hash` и `full_name`.

### DDL таблицы (после миграции 1)

| Столбец | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Идентификатор записи |
| `name` | `TEXT` | `NOT NULL` | Stem (имя без расширения) |
| `extension` | `TEXT` | `NOT NULL` | Расширение без точки |
| `full_name` | `TEXT` | `NOT NULL UNIQUE` | Полное имя файла |
| `path` | `TEXT` | `NOT NULL` | Абсолютный путь на диске |
| `hash` | `TEXT` | `NOT NULL` | MD5 исходных байтов загрузки |

### Индексы

| Имя в SQL | Столбец | Назначение |
|-----------|---------|------------|
| `idx_files_name` | `name` | Поиск по stem (`find_by_name`, batch) |
| `idx_files_hash` | `hash` | Поиск по хешу |
| `idx_files_hash` | `full_name` | Ускорение проверки `full_name` |

В исходном SQL третьему индексу по `full_name` присвоено то же имя `idx_files_hash`, что и индексу по `hash`. При создании второго объекта с тем же именем SQLite может не создать отдельный индекс по `full_name`. Уникальность `full_name` при этом обеспечивается ограничением `UNIQUE` на столбце.

## Миграция 2: метки времени

Файл: `migrations/20260407235500_add_created_updated_at_to_files.sql`.

### Действия

1. Добавить столбец `created_at TEXT NOT NULL DEFAULT ''`.
2. Добавить столбец `updated_at TEXT NOT NULL DEFAULT ''`.
3. Для строк с пустыми метками выполнить backfill: `datetime('now')`.

### Столбцы после миграции 2

| Столбец | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| `created_at` | `TEXT` | `NOT NULL`, default `''` | Время создания (формат SQLite `datetime`) |
| `updated_at` | `TEXT` | `NOT NULL`, default `''` | Время последнего обновления |

Значения при вставке и upsert задаёт `sqlite_files::insert_file` через `datetime('now')`.

## Итоговая схема

```sql
CREATE TABLE files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    extension TEXT NOT NULL,
    full_name TEXT NOT NULL UNIQUE,
    path TEXT NOT NULL,
    hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT ''
);
```

Использование столбцов в коде:

| Операция | Модуль / SQL | Столбцы |
|----------|--------------|---------|
| Upsert | `insert_file` | `name`, `extension`, `full_name`, `path`, `hash`, `created_at`, `updated_at` |
| Чтение по id | `get_file_by_id` | все столбцы |
| Страница | `list_files_page_desc` | все; `ORDER BY id DESC` |
| Exists | `exists_by_full_name` | `full_name` |
| Поиск | `find_by_name`, `find_by_names` | `name`, `full_name` |
| Удаление | `delete_file_by_id` | `id` |
| Статус | `files_count` | `COUNT(*)` |

## Добавление новой миграции

1. Создать файл `migrations/<timestamp>_<описание>.sql` с timestamp строго больше предыдущего.
2. Записать идемпотентный или однократно применимый DDL (sqlx применяет файл один раз).
3. Обновить `sqlite_files` и DTO при изменении столбцов.
4. Обновить данный документ и при необходимости [`docs/SQLITE_FILES.md`](SQLITE_FILES.md).
5. Запустить демон или тесты: миграция применится к БД при подключении пула.

Пример имени:

```text
20260408120000_add_mime_type_to_files.sql
```

## Параметры окружения

| Параметр | Описание | Значение по умолчанию |
|----------|----------|------------------------|
| `DATABASE_URL` | URL SQLite для sqlx | `sqlite:<repo>/database/image-saver-daemon.db` |

## Ограничения

- Миграции необратимы в runtime: откат выполняется вручную (восстановление файла БД или отдельный down-скрипт вне проекта).
- Изменение уже применённого файла миграции приводит к расхождению checksum в `_sqlx_migrations` и ошибке старта.
- `delete_file_by_id` удаляет только строку; файл на диске снимает `delete_image`.
- `full_name` — ключ идемпотентности upsert (`ON CONFLICT(full_name)`).

## См. также

- [`docs/database.md`](database.md)
- [`docs/architecture.md`](architecture.md)
- [`docs/main.md`](main.md)
- [`docs/SQLITE_FILES.md`](SQLITE_FILES.md)
