# Запрос health

Документ описывает `src/application/queries/health.rs`.

## Назначение

Запрос формирует ответ проверки работоспособности демона: версию пакета и номер протокола API.

## Порядок действий

1. Вызвать `health_response()`.
2. Вернуть структуру с `ok = true`, `version` из `CARGO_PKG_VERSION`, `protocol = PROTOCOL_VERSION`.

## Параметры ответа

| Поле | Тип | Описание |
|------|-----|----------|
| `ok` | `bool` | Признак успешного статуса |
| `version` | `&'static str` | Версия из `Cargo.toml` |
| `protocol` | `u16` | Версия протокола API (`1`) |

## Ограничения

- Запрос не обращается к ФС и БД.
- Константа `PROTOCOL_VERSION` равна `1`.

## Связанные документы

- [Обработчики](../../interface/http/handlers.md)
- [Маршруты](../../interface/http/routes.md)
