# T01: Параметр page_size в API демона

Первый тикет цепочки. Расширяет `GET /v1/images` для страниц галереи по 50 записей.

## Назначение

Добавить query-параметр `page_size` в демон, чтобы GUI мог запрашивать 50 строк на страницу.

## Зависимости

| Тип | Значение |
|-----|----------|
| Предыдущий тикет | нет (старт цепочки) |
| Следующий тикет | [T02](T02-tauri-scaffold-navbar-themes.md) |

## Требования

- В `ImagesPageQuery` добавить `page_size: Option<u64>`.
- Допустимый диапазон: `1..=100`.
- Default при отсутствии параметра: `10` (обратная совместимость с расширением).
- Handler передаёт `page_size` в `list_files_page_desc`.
- Убрать жёсткую константу как единственный размер (либо оставить как default).
- Обновить OpenAPI / тесты router на `page_size=50`.
- Ответ `ImagesPageResponse` отражает фактический `page_size`.

## Порядок действий

1. Изменить `types.rs` и `handlers.rs`.
2. Добавить/обновить unit/integration тесты.
3. Проверить `cargo test` в `image-saver-daemon`.
4. Кратко обновить [migrations/API docs](../interface/http/types.md) при необходимости.

## Критерии приёмки

- `GET /v1/images?page=1&page_size=50` возвращает не более 50 строк.
- Без `page_size` поведение как раньше (10 строк).
- `page_size=0` или `>100` → `400 E_INVALID_INPUT`.

## Ограничения

- Не реализовывать GUI в этом тикете.
- Не добавлять endpoint content/thumbnail.

## Спецификации

- [План GUI — доработки демона](../gui-plan.md)
- [Галерея](../gui-screen-gallery.md)
