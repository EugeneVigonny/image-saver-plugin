# Модуль error_mapper

Документ описывает `src/interface/http/error_mapper.rs`.

## Назначение

Модуль преобразует прикладные ошибки в HTTP-ответы единого формата `ErrorResponse`.

## Функции

| Функция | HTTP-статус | Код ошибки |
|---------|-------------|------------|
| `bad_request` | `400` | передаётся вызывающим кодом |
| `not_found` | `404` | передаётся вызывающим кодом |
| `payload_too_large` | `413` | `E_PAYLOAD_TOO_LARGE` |
| `internal_io` | `500` | `E_IO` |
| `unsupported_media` | `415` | `E_UNSUPPORTED_MEDIA` |
| `image_decode` | `500` | `E_IMAGE_DECODE` |

## Используемые коды в handlers

| Код | Назначение |
|-----|------------|
| `E_INVALID_INPUT` | Ошибка валидации входных данных |
| `E_NOT_CONFIGURED` | Каталог сохранения не задан |
| `E_NOT_FOUND` | Запись не найдена |
| `E_PAYLOAD_TOO_LARGE` | Превышен лимит тела |
| `E_UNSUPPORTED_MEDIA` | Неподдерживаемый формат изображения |
| `E_IMAGE_DECODE` | Ошибка декодирования |
| `E_IO` | Внутренняя ошибка ввода-вывода или БД |

## Ограничения

- Тело ответа всегда JSON с полями `ok`, `code`, `error`.
- Поле `ok` устанавливается в `false` через `ErrorResponse::new`.

## Связанные документы

- [DTO](../../application/dto.md)
- [Обработчики](handlers.md)
