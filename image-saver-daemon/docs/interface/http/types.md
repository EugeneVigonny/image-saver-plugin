# Модуль types

Документ описывает `src/interface/http/types.rs`.

## Назначение

Модуль содержит вспомогательные типы разбора HTTP-запросов: query-параметры, аккумулятор multipart и схема тела загрузки для OpenAPI.

## Типы

| Тип | Назначение |
|-----|------------|
| `ImageExistsQuery` | Query `file_name` для `/v1/images/exists` |
| `FindImageByNameQuery` | Query `name` для `/v1/images/find` |
| `ImagesPageQuery` | Query `page`, `page_size` (1..=100, default 10) для `/v1/images` |
| `MultipartParts` | Накопление `meta` и `file_bytes` при разборе multipart |
| `SaveImageMultipartRequest` | Описание multipart для utoipa |

## Параметры query

| Структура | Поле | Пример |
|-----------|------|--------|
| `ImageExistsQuery` | `file_name` | `photo.jpg` |
| `FindImageByNameQuery` | `name` | hash-stem |
| `ImagesPageQuery` | `page` | `1` (опционально) |

## Ограничения

- Типы объявлены как `pub(crate)`.
- `SaveImageMultipartRequest` не используется для runtime-парсинга; фактический разбор выполняется в `save_image_handler`.
- `MultipartParts` по умолчанию содержит пустые `Option`.

## Связанные документы

- [Обработчики](handlers.md)
- [OpenAPI](openapi.md)
- [DTO](../../application/dto.md)
