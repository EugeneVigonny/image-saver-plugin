# Документация image-saver-daemon

Каталог содержит описание модулей локального HTTP-демона сохранения изображений.

## Назначение

Документы предназначены для разработчиков, сопровождающих код в `src/`. Общий обзор слоёв и потоков данных — в [Структура image-saver-daemon](architecture.md). Остальные файлы соответствуют отдельным модулям исходного кода.

## Состав

| Документ | Модуль |
|----------|--------|
| [Запуск проекта](run.md) | подготовка и запуск |
| [План GUI (Tauri 2)](gui-plan.md) | каркас окна и экраны |
| [Тикеты GUI](tickets/README.md) | последовательная цепочка T01–T10 |
| [image-saver-gui](../../image-saver-gui/README.md) | клиент Tauri 2 (MVP) |
| [Темы GUI](gui-themes.md) | light / dark, toggle в NavBar |
| [Экран «Основное»](gui-screen-main.md) | статус, данные MVP |
| [Экран «Галерея»](gui-screen-gallery.md) | таблица, превью, пагинация |
| [Экран «Логи»](gui-screen-logs.md) | сессия GUI, ring buffer |
| [Структура проекта](architecture.md) | обзор слоёв и потоков |
| [Точка входа](main.md) | `src/main.rs` |
| [Слой application](application/README.md) | `src/application/` |
| [DTO](application/dto.md) | `src/application/dto.rs` |
| [Команда save_image](application/commands/save_image.md) | `src/application/commands/save_image.rs` |
| [Команда set_save_directory](application/commands/set_save_directory.md) | `src/application/commands/set_save_directory.rs` |
| [Запрос health](application/queries/health.md) | `src/application/queries/health.rs` |
| [Запрос image_exists](application/queries/image_exists.md) | `src/application/queries/image_exists.rs` |
| [Запрос find_image_by_name](application/queries/find_image_by_name.md) | `src/application/queries/find_image_by_name.rs` |
| [Запрос find_images_by_names](application/queries/find_images_by_names.md) | `src/application/queries/find_images_by_names.rs` |
| [SQLite-хранилище](infrastructure/sqlite_files.md) | `src/infrastructure/sqlite_files.rs` |
| [HTTP-интерфейс](interface/http/README.md) | `/client/v1` + `/gui/v1` |
| [Client API](interface/http/client.md) | расширение |
| [GUI API](interface/http/gui.md) | настольный GUI |
| [Маршруты](interface/http/routes.md) | `src/interface/http/routes.rs` |
| [Обработчики](interface/http/handlers.md) | `src/interface/http/handlers.rs` |
| [Маппер ошибок](interface/http/error_mapper.md) | `src/interface/http/error_mapper.rs` |
| [Типы HTTP](interface/http/types.md) | `src/interface/http/types.rs` |
| [OpenAPI](interface/http/openapi.md) | `src/interface/http/openapi.rs` |
| [Миграции](migrations.md) | `migrations/` |
| [База данных](database.md) | `database/image-saver-daemon.db` |

## Связанные документы

- [Запуск проекта](run.md)
- [План GUI (Tauri 2)](gui-plan.md)
- [Структура проекта](architecture.md)
- [База данных](database.md)
- [Точка входа](main.md)
- [Слой application](application/README.md)
- [HTTP-интерфейс](interface/http/README.md)
