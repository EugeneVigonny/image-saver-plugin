# Модуль handlers

Документ описывает HTTP-обработчики, разделённые по аудиториям.

## Назначение

Контроллеры разбирают входные данные, вызывают application/infrastructure и формируют ответы. Логика use-case не дублируется: GUI-handlers делегируют в client-handlers (или в те же application-вызовы).

## Расположение

| Каталог | Файл | Роль |
|---------|------|------|
| `client/` | `handlers.rs` | Полный набор эндпоинтов расширения |
| `gui/` | `handlers.rs` | Чтение галереи и удаление файла |

## Client handlers

| Handler | Источник данных | Поведение |
|---------|-----------------|-----------|
| `health_handler` | `queries::health` | Статус демона |
| `set_save_directory_handler` | `commands::set_save_directory` | Валидация пути и запись в `AppState` |
| `get_save_directory_handler` | `AppState` | Текущий путь или `E_NOT_CONFIGURED` |
| `image_exists_handler` | validation + SQLite | `exists_by_full_name` |
| `find_image_by_name_handler` | validation + SQLite | `find_by_name` |
| `find_images_batch_handler` | validation + SQLite | `find_by_names` |
| `images_page_handler` | SQLite | Страница записей (`page_size` 1..=100, default 10) |
| `save_image_handler` | command + SQLite | Запись файла и upsert метаданных |
| `get_image_by_id_handler` | SQLite | Метаданные по id |
| `images_table_status_handler` | SQLite | `COUNT(*)` |

## GUI handlers

| Handler | Источник / делегирование | Путь OpenAPI |
|---------|--------------------------|--------------|
| `health_handler` | `client::health_handler` | `/gui/v1/health` |
| `get_save_directory_handler` | `client::get_save_directory_handler` | `/gui/v1/save-directory` |
| `images_page_handler` | `client::images_page_handler` | `/gui/v1/images` |
| `images_table_status_handler` | `client::images_table_status_handler` | `/gui/v1/images/info` |
| `delete_image_by_id_handler` | `commands::delete_image` | `/gui/v1/images/{id}` |

## Порядок сохранения изображения (client)

1. Разобрать multipart: части `meta` (JSON) и `file` (байты).
2. Прочитать `save_directory` из `AppState`.
3. Вызвать `save_image`.
4. Вычислить MD5 исходных байтов.
5. Выполнить `insert_file` в SQLite.
6. Вернуть `SaveImageResponse`.

## Параметры пагинации

| Параметр | Описание | Значение по умолчанию |
|----------|----------|------------------------|
| `page` | Номер страницы (≥ 1) | `1` |
| `page_size` | Размер страницы (1..=100) | `10` |

## Ограничения

- Для exists/find/find-batch валидация имён выполняется через FS-запросы с каталогом `.`; результат читается из БД.
- При отсутствии пула SQLite возвращается `E_IO`.
- GUI `DELETE /images/{id}` удаляет файл по полному `path` из БД (если файла нет на диске — всё равно чистит строку) и запись в `files`.
- GUI не экспонирует upload, find-batch и мутации каталога.

## Связанные документы

- [Клиентский API](client.md)
- [GUI API](gui.md)
- [Команда save_image](../../application/commands/save_image.md)
- [SQLite-хранилище](../../infrastructure/sqlite_files.md)
- [Маппер ошибок](error_mapper.md)
- [Типы HTTP](types.md)
