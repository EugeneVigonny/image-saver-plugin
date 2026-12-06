# Модуль sqlite_files

Документ описывает `src/infrastructure/sqlite_files.rs`.

## Назначение

Модуль предоставляет репозиторий метаданных файлов в SQLite. Пул соединений хранится в `OnceLock` и инициализируется из `main`.

## Порядок инициализации

1. В `main` создать `SqlitePool` и выполнить миграции.
2. Вызвать `set_pool(pool)`.
3. В handlers получать пул через `pool()`.

## Операции

| Функция | Назначение |
|---------|------------|
| `set_pool` | Однократная установка пула |
| `pool` | Получение ссылки на пул |
| `get_file_by_id` | Чтение записи по id |
| `files_count` | Число строк в `files` |
| `list_files_page_desc` | Страница записей (`ORDER BY id DESC`) |
| `delete_file_by_id` | Удаление записи по id |
| `exists_by_full_name` | Проверка существования по `full_name` |
| `find_by_name` | Список `full_name` по `name` |
| `find_by_names` | Пакетный поиск по списку `name` |
| `insert_file` | Вставка или upsert по `full_name` |

## Параметры insert_file

| Параметр | Описание |
|----------|----------|
| `name` | Stem файла |
| `extension` | Расширение |
| `full_name` | Полное имя (уникальный ключ) |
| `path` | Путь на диске |
| `hash` | MD5 исходных байтов (формируется в handler) |

## Ограничения

- Повторный вызов `set_pool` возвращает ошибку.
- `insert_file` при конфликте `full_name` обновляет поля и `updated_at`.
- Модуль не удаляет файлы с диска при `delete_file_by_id`.
- Ошибки sqlx преобразуются в `String`.

## Связанные документы

- [Точка входа](../main.md)
- [Миграции](../migrations.md)
- [Обработчики](../interface/http/handlers.md)
