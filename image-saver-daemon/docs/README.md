# Документация image-saver-daemon

Плоский каталог `docs/*.md` для разработчиков, сопровождающих код в `src/`. Обзор слоёв и потоков — [`architecture.md`](architecture.md).

## Состав

| Документ | Тема |
| --- | --- |
| [`run.md`](run.md) | Подготовка и запуск CLI-демона |
| [`main.md`](main.md) | Запуск: `src/lib.rs` + CLI `src/main.rs` |
| [`architecture.md`](architecture.md) | Слои, дерево, потоки, HTTP-кратко |
| [`APPLICATION.md`](APPLICATION.md) | `src/application/` — команды, запросы, DTO |
| [`HTTP.md`](HTTP.md) | `src/interface/http/` — `/client/v1`, `/gui/v1` |
| [`SQLITE_FILES.md`](SQLITE_FILES.md) | `src/infrastructure/sqlite_files.rs` |
| [`migrations.md`](migrations.md) | `migrations/` |
| [`database.md`](database.md) | `database/image-saver-daemon.db` |
| [`gui-plan.md`](gui-plan.md) | План GUI (Tauri 2) |
| [`gui-themes.md`](gui-themes.md) | Темы light / dark |
| [`gui-screen-main.md`](gui-screen-main.md) | Экран «Основное» |
| [`gui-screen-gallery.md`](gui-screen-gallery.md) | Экран «Галерея» |
| [`gui-screen-logs.md`](gui-screen-logs.md) | Экран «Логи» |
| [README GUI](../../image-saver-gui/README.md) | Клиент Tauri 2 (MVP) |

## См. также

- [`docs/architecture.md`](architecture.md)
- [`docs/run.md`](run.md)
- [`docs/HTTP.md`](HTTP.md)
- [`docs/database.md`](database.md)
