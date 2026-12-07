# Модуль sqlite_files

Репозиторий метаданных файлов в SQLite: `src/infrastructure/sqlite_files.rs`. Пул в `OnceLock`; инициализация из `start_daemon` (`src/lib.rs`).

## Точки входа

| Функция | Роль |
| --- | --- |
| `set_pool` | Однократная установка пула |
| `pool` | Ссылка на пул |
| `get_file_by_id` | Чтение по id |
| `files_count` | `COUNT(*)` |
| `list_files_page_desc` | Страница (`ORDER BY id DESC`) |
| `delete_file_by_id` | Удаление **строки** по id |
| `exists_by_full_name` | Exists по `full_name` |
| `find_by_name` / `find_by_names` | Поиск по `name` |
| `insert_file` | Upsert по `full_name` |

## Поток инициализации

1. `start_daemon` создаёт `SqlitePool`, включает WAL / `busy_timeout`, применяет миграции.
2. `set_pool(pool)`.
3. Обработчики получают пул через `pool()`.

## Параметры `insert_file`

| Параметр | Описание |
| --- | --- |
| `name` | Stem |
| `extension` | Расширение без точки |
| `full_name` | Уникальный ключ upsert |
| `path` | Путь на диске |
| `hash` | MD5 исходных байтов (считает handler) |

## Удаление

`delete_file_by_id` удаляет только строку в `files`. Файл на диске снимает команда `delete_image` (`src/application/commands/delete_image.rs`) до вызова этой функции: `remove_file` по `path` (отсутствие файла — не ошибка), затем `delete_file_by_id`.

## Ограничения

- Повторный `set_pool` — ошибка; повторный старт демона в том же процессе не поддерживается.
- При конфликте `full_name` обновляются поля и `updated_at`.
- Ошибки sqlx → `String`.

## См. также

- [`docs/database.md`](database.md)
- [`docs/migrations.md`](migrations.md)
- [`docs/APPLICATION.md`](APPLICATION.md) — `delete_image`
- [`docs/main.md`](main.md)
