# Тикеты GUI — последовательное выполнение

Каталог содержит тикеты реализации настольного клиента Tauri 2. Выполнение **только по порядку**: следующий тикет начинается после закрытия предыдущего.

## Назначение

Разбить поток из [План GUI](../gui-plan.md) на атомарные задачи с зависимостью «строго после».

## Порядок

| № | Тикет | Кратко |
|---|-------|--------|
| 1 | [T01](T01-daemon-page-size.md) | Параметр `page_size` в `GET /v1/images` |
| 2 | [T02](T02-tauri-scaffold-navbar-themes.md) | Scaffold Tauri, NavBar, темы light/dark |
| 3 | [T03](T03-appstate-routing.md) | AppState, маршруты, сохранение экранов |
| 4 | [T04](T04-http-client-log-buffer.md) | HTTP-wrapper, ring buffer логов, ошибки app |
| 5 | [T05](T05-screen-main.md) | Экран «Основное» + poll |
| 6 | [T06](T06-gallery-table-pagination.md) | Галерея: таблица, пагинация, «Обновить» |
| 7 | [T07](T07-gallery-new-items-notify.md) | Нотификация о новых записях |
| 8 | [T08](T08-gallery-preview-modal.md) | Модалка превью JPEG/PNG |
| 9 | [T09](T09-screen-logs.md) | Экран «Логи» (UI списка) |
| 10 | [T10](T10-mvp-acceptance.md) | Приёмка MVP по критериям плана |

## Правило зависимости

```
T01 → T02 → T03 → T04 → T05 → T06 → T07 → T08 → T09 → T10
```

Параллельный старт тикетов запрещён.

## Связанные документы

- [План GUI](../gui-plan.md)
- [Темы](../gui-themes.md)
- [Основное](../gui-screen-main.md)
- [Галерея](../gui-screen-gallery.md)
- [Логи](../gui-screen-logs.md)
