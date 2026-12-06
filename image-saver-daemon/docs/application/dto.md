# Модуль dto

Документ описывает `src/application/dto.rs`: контракты сериализации API.

## Назначение

Модуль задаёт структуры запросов и ответов HTTP API и схемы utoipa. Типы используются handlers, OpenAPI и строками SQLite (`StoredFileRecord`).

## Состав типов

| Тип | Направление | Назначение |
|-----|-------------|------------|
| `SetSaveDirectoryRequest` | вход | Путь каталога сохранения |
| `SetSaveDirectoryResponse` | выход | Подтверждение настройки каталога |
| `GetSaveDirectoryResponse` | выход | Текущий каталог |
| `ImageExistsResponse` | выход | Признак существования файла |
| `FindImageByNameResponse` | выход | Список полных имён по stem |
| `FindBatchRequest` | вход | Список имён для пакетного поиска |
| `FindBatchResponse` | выход | Карта `имя → [full_name]` |
| `UploadMeta` | вход | Имя файла и опции трансформации |
| `UploadOptions` | вход | `max_long_edge`, `quality` |
| `SaveImageResponse` | выход | Путь записи и флаг `skipped` |
| `StoredFileRecord` | выход / БД | Строка таблицы `files` |
| `GetImageByIdResponse` | выход | Метаданные по id |
| `ImagesTableStatusResponse` | выход | Число записей |
| `DeleteImageByIdResponse` | выход | Удалённый id |
| `ImagesPageResponse` | выход | Страница записей |
| `ErrorResponse` | выход | Унифицированная ошибка (`ok`, `code`, `error`) |

## Параметры UploadOptions

| Параметр | Описание | Допустимый диапазон |
|----------|----------|---------------------|
| `max_long_edge` | Максимальная длина длинной стороны | `1..=8192` |
| `quality` | Качество lossy-кодирования (JPEG и аналоги) | `1..=100` |

## Ограничения

- При отсутствии `options` байты сохраняются без декодирования.
- `ErrorResponse::new` устанавливает `ok = false`.
- `StoredFileRecord` реализует `sqlx::FromRow`.

## Связанные документы

- [Команда save_image](commands/save_image.md)
- [OpenAPI](../interface/http/openapi.md)
- [Маппер ошибок](../interface/http/error_mapper.md)
