# Документация image-saver-gui

Каталог описывает настольный клиент Image Saver: оболочку Tauri 2, React UI и встроенный HTTP-демон.

## Назначение

Документы для разработчиков, сопровождающих код в `src/` и `src-tauri/`. Обзор границ и потоков — в [Архитектура](ARCHITECTURE.md). Запуск — в [Запуск](RUN.md). Остальные файлы соответствуют подсистемам и экранам.

## Состав

| Документ | Тема |
| --- | --- |
| [Архитектура](ARCHITECTURE.md) | слои, границы, поток данных |
| [Запуск](RUN.md) | `npm run tauri dev` / `build`, порт, БД |
| [Оболочка Tauri](TAURI.md) | `src-tauri/`, встроенный демон, FS |
| [Состояние приложения](APP_STORE.md) | Zustand `useAppStore`, маршруты, буфер логов |
| [HTTP-клиент GUI](HTTP_CLIENT.md) | `src/api/http.ts`, `/gui/v1/*` |
| [Темы](THEMES.md) | `light` / `dark`, CSS-токены, `localStorage` |
| [Экран «Основное»](SCREEN_MAIN.md) | статус демона и сессии |
| [Экран «Галерея»](SCREEN_GALLERY.md) | таблица, превью, пагинация, удаление |
| [Экран «Логи»](SCREEN_LOGS.md) | ring buffer сессии, фильтры, виртуализация |

## Связанные документы вне каталога

- [README клиента](../README.md) — краткий вход для пользователя репозитория
- [План GUI](../../image-saver-daemon/docs/gui-plan.md) — исходный план экранов (daemon)
- [GUI API](../../image-saver-daemon/docs/interface/http/gui.md) — контракт `/gui/v1`
- [Запуск CLI-демона](../../image-saver-daemon/docs/run.md) — headless / CI без оболочки
