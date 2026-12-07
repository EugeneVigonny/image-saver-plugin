# Слой application

Слой прикладной логики `src/application/`: команды изменения состояния, запросы чтения и DTO контрактов API. Зависимостей от HTTP и SQL в use-case нет, кроме передачи путей, байтов и пула в `delete_image`.

## Компоненты

| Группа | Путь | Роль |
| --- | --- | --- |
| DTO | `src/application/dto.rs` | Контракты JSON и схемы OpenAPI |
| Commands | `src/application/commands/` | Запись на диск / проверка каталога / удаление |
| Queries | `src/application/queries/` | Health, поиск и exists (часть — проверка имён для обработчиков) |

## Команды

| Модуль | Путь | Роль |
| --- | --- | --- |
| `save_image` | `src/application/commands/save_image.rs` | Запись файла; опционально resize/quality |
| `set_save_directory` | `src/application/commands/set_save_directory.rs` | Абсолютный путь + probe-запись |
| `delete_image` | `src/application/commands/delete_image.rs` | Файл на диске (игнор `NotFound`), затем строка БД |

### `save_image`

1. Каталог сохранения должен быть задан.
2. Проверить `file_name` (без разделителей пути, `..`, `\0`).
3. Если целевой файл есть — `skipped = true`, без перезаписи.
4. Без `UploadOptions` — записать исходные байты; с опциями — декодировать, уменьшить длинную сторону (Lanczos3), закодировать.
5. Вернуть `written_path`; метаданные в SQLite пишет обработчик.

| Ошибка | Условие |
| --- | --- |
| `NotConfigured` | Каталог не задан |
| `InvalidInput` | Некорректное имя или опции вне диапазона |
| `UnsupportedMediaType` | Формат не распознан при трансформации |
| `ImageDecodeFailed` | Ошибка декодирования |
| `Io` | Ошибка записи или кодирования |

### `set_save_directory`

1. Отбросить пробелы; отклонить пустой и относительный путь.
2. Проверить, что путь — существующий каталог.
3. Probe-файл `.image-saver-write-check-<pid>-<nanos>.tmp`, затем удалить.
4. Вернуть `PathBuf`; в `AppState` пишет обработчик.

### `delete_image`

1. Прочитать запись через `sqlite_files::get_file_by_id`; нет строки — `NotFound`.
2. `fs::remove_file` по `path` из БД; отсутствие файла на диске не ошибка.
3. `sqlite_files::delete_file_by_id`; при отсутствии строки — `NotFound`.
4. Вернуть удалённый `id`.

Вызывается из `gui::handlers::delete_image_by_id_handler` (`DELETE /gui/v1/images/{id}`). Тест: `gui_delete_image_removes_file_and_db_row`.

## Запросы

| Модуль | Путь | Роль в обработчиках |
| --- | --- | --- |
| `health` | `src/application/queries/health.rs` | Ответ health: `ok`, `version`, `protocol = 1` |
| `image_exists` | `src/application/queries/image_exists.rs` | Проверка имени; факт — `exists_by_full_name` |
| `find_image_by_name` | `src/application/queries/find_image_by_name.rs` | Проверка stem; результат — `find_by_name` |
| `find_images_by_names` | `src/application/queries/find_images_by_names.rs` | Проверка списка (1..=500); результат — `find_by_names` |

У FS-реализаций exists/find есть полная логика обхода каталога; обработчики передают фиктивный каталог `.` для проверки имён и читают результат из SQLite.

## DTO (`dto.rs`)

| Тип | Направление | Назначение |
| --- | --- | --- |
| `SetSaveDirectoryRequest` / `Response` | вход / выход | Каталог сохранения |
| `GetSaveDirectoryResponse` | выход | Текущий каталог |
| `ImageExistsResponse` | выход | Признак существования |
| `FindImageByNameResponse` | выход | Список `full_name` по stem |
| `FindBatchRequest` / `Response` | вход / выход | Пакетный поиск |
| `UploadMeta` / `UploadOptions` | вход | Имя и опции (`max_long_edge` 1..=8192, `quality` 1..=100) |
| `SaveImageResponse` | выход | Путь и `skipped` |
| `StoredFileRecord` | выход / БД | Строка `files` (`FromRow`) |
| `GetImageByIdResponse` / `ImagesPageResponse` / `ImagesTableStatusResponse` | выход | Метаданные / страница / count |
| `DeleteImageByIdResponse` | выход | Удалённый id |
| `ErrorResponse` | выход | `ok`, `code`, `error` |

## Поток

1. Обработчик принимает вход (JSON, query, multipart).
2. Вызов команды или запроса из `application`.
3. Успех → DTO; ошибка → `error_mapper`.
4. Метаданные при сохранении дополнительно пишет обработчик через `sqlite_files`.

## Ограничения

- Команды и запросы синхронны относительно ФС; асинхронность — на уровне обработчиков (Tokio).
- `delete_image` асинхронен из‑за sqlx.
- Существующий файл при `save_image` не перезаписывается.
- JPEG quality по умолчанию при кодировании — `85`, если `quality` не указан.

## См. также

- [`docs/architecture.md`](architecture.md) — слои и потоки
- [`docs/HTTP.md`](HTTP.md) — маршруты и обработчики
- [`docs/SQLITE_FILES.md`](SQLITE_FILES.md) — репозиторий `files`
