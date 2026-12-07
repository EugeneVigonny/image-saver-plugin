# База данных image-saver-daemon.db

Документ описывает файл SQLite `image-saver-daemon.db`: расположение, режим журнала, перечень таблиц, схему и индексы. Сведения сверены с фактическим содержимым БД.

## Назначение

Файл хранит метаданные сохранённых изображений и журнал применённых миграций sqlx. Байты изображений в БД не размещаются — только пути и атрибуты.

## Расположение и параметры файла

Общий источник для CLI-демона и GUI-монолита — каталог репозитория `database/`.

| Параметр | Значение |
|----------|----------|
| Каталог | `image-saver-plugin/database/` |
| Путь по умолчанию | `database/image-saver-daemon.db` |
| URL подключения | `DATABASE_URL` или `default_database_url()` → `sqlite:<repo>/database/image-saver-daemon.db` |
| Движок | SQLite |
| `journal_mode` | `wal` |
| `page_size` | `4096` |
| Сопутствующие файлы WAL | `image-saver-daemon.db-wal`, `image-saver-daemon.db-shm` |

При старте демон включает WAL и `busy_timeout = 5000`, затем применяет миграции.

## Перечень объектов

| Имя | Тип | Назначение |
|-----|-----|------------|
| `files` | таблица | Метаданные изображений |
| `_sqlx_migrations` | таблица | Учёт применённых миграций sqlx |
| `sqlite_sequence` | системная таблица | Счётчик `AUTOINCREMENT` для `files.id` |
| `idx_files_name` | индекс | Поиск по `files.name` |
| `idx_files_hash` | индекс | Поиск по `files.hash` |
| `sqlite_autoindex_files_1` | уникальный индекс | Обеспечение `UNIQUE(full_name)` |

## Таблица files

Основная пользовательская таблица. Создана миграцией `20260407212300_create_files_table`; столбцы времени добавлены миграцией `20260407235500_add_created_updated_at_to_files`.

### DDL (фактическое определение)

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

### Столбцы

| Столбец | Тип | NULL | По умолчанию | Описание |
|---------|-----|------|--------------|----------|
| `id` | `INTEGER` | да (PK) | `AUTOINCREMENT` | Идентификатор записи |
| `name` | `TEXT` | нет | — | Stem файла (имя без расширения) |
| `extension` | `TEXT` | нет | — | Расширение без точки |
| `full_name` | `TEXT` | нет | — | Полное имя файла; уникальный ключ upsert |
| `path` | `TEXT` | нет | — | Путь к файлу на диске |
| `hash` | `TEXT` | нет | — | MD5 исходных байтов загрузки (hex) |
| `created_at` | `TEXT` | нет | `''` | Время создания (`datetime` SQLite) |
| `updated_at` | `TEXT` | нет | `''` | Время обновления при upsert |

### Индексы таблицы files

| Имя | Уникальность | Столбец(ы) | Источник |
|-----|--------------|------------|----------|
| `sqlite_autoindex_files_1` | да | `full_name` | ограничение `UNIQUE` |
| `idx_files_name` | нет | `name` | миграция 1 |
| `idx_files_hash` | нет | `hash` | миграция 1 |

В SQL миграции третий индекс объявлен как `CREATE INDEX idx_files_hash ON files(full_name)` с тем же именем, что и индекс по `hash`. В фактической БД отдельный индекс по `full_name` с этим именем не создан; уникальность `full_name` обеспечивает `UNIQUE`.

### Операции приложения

| Операция | Функция | SQL-смысл |
|----------|---------|-----------|
| Upsert | `sqlite_files::insert_file` | `INSERT … ON CONFLICT(full_name) DO UPDATE` |
| Чтение по id | `get_file_by_id` | `SELECT … WHERE id = ?` |
| Страница | `list_files_page_desc` | `ORDER BY id DESC LIMIT/OFFSET` |
| Exists | `exists_by_full_name` | `EXISTS(… WHERE full_name = ?)` |
| Поиск | `find_by_name` / `find_by_names` | фильтр по `name` |
| Удаление | `delete_file_by_id` | `DELETE WHERE id = ?` |
| Счётчик | `files_count` | `COUNT(*)` |

Низкоуровневый `delete_file_by_id` удаляет только строку. Файл по `path` снимает команда `delete_image` до вызова этой функции (отсутствие файла на диске — не ошибка).

## Таблица _sqlx_migrations

Служебная таблица sqlx. Не изменять вручную.

### DDL

```sql
CREATE TABLE _sqlx_migrations (
    version BIGINT PRIMARY KEY,
    description TEXT NOT NULL,
    installed_on TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    success BOOLEAN NOT NULL,
    checksum BLOB NOT NULL,
    execution_time BIGINT NOT NULL
);
```

### Столбцы

| Столбец | Тип | Описание |
|---------|-----|----------|
| `version` | `BIGINT` | Timestamp из имени файла миграции |
| `description` | `TEXT` | Описание из имени файла |
| `installed_on` | `TIMESTAMP` | Время применения |
| `success` | `BOOLEAN` | Признак успешного применения |
| `checksum` | `BLOB` | Контрольная сумма содержимого SQL |
| `execution_time` | `BIGINT` | Длительность выполнения |

### Применённые миграции (снимок)

| version | description | installed_on | success |
|---------|-------------|--------------|---------|
| `20260407212300` | create files table | `2026-04-07 16:20:30` | да |
| `20260407235500` | add created updated at to files | `2026-04-10 16:04:22` | да |

## Таблица sqlite_sequence

Системная таблица SQLite для `AUTOINCREMENT`. Содержит имя таблицы (`files`) и текущее значение последовательности `seq`.

## Снимок наполнения

Значения зафиксированы при документировании живой БД; при эксплуатации меняются.

| Показатель | Значение |
|------------|----------|
| Число строк в `files` | `96438` |
| `page_count` | `9402` |
| Оценка размера страниц | ≈ 36,7 МиБ (`9402 × 4096`) |

Распределение по `extension` (на момент снятия):

| extension | число строк |
|-----------|-------------|
| `png` | 45824 |
| `jpg` | 37856 |
| `jpeg` | 12697 |
| `gif` | 42 |
| `webp` | 18 |
| `exe` | 1 |

## Резервное копирование

Каталог бэкапов: `database/backups/`.

При режиме WAL копируйте согласованный набор файлов либо используйте `sqlite3 .backup`:

- `image-saver-daemon.db`
- `image-saver-daemon.db-wal` (при наличии)
- `image-saver-daemon.db-shm` (при наличии)

Пример имени снимка: `database/backups/image-saver-daemon_YYYYMMDD_HHMMSS.db`.

## Ограничения

- Изменение уже применённого файла в `migrations/` приводит к ошибке checksum при старте.
- Один пул с `max_connections = 1`.
- Каталог сохранения изображений в БД не хранится (только в `AppState`).
- Поле `hash` соответствует байтам загрузки до трансформации на диске (хеш считается в handler до/от исходного `file`).

## См. также

- [`docs/migrations.md`](migrations.md)
- [`docs/SQLITE_FILES.md`](SQLITE_FILES.md)
- [`docs/APPLICATION.md`](APPLICATION.md) — `delete_image`
- [`docs/architecture.md`](architecture.md)
- [`docs/main.md`](main.md)
