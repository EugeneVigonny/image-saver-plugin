# Архитектура Image Saver

Поверхностный обзор монорепозитория: три пакета, два HTTP-префикса на одном демоне на `loopback`, общая SQLite. Внутренние слои пакетов — в их `docs/`.

## Компоненты

| Пакет | Путь | Роль | Протокол |
| --- | --- | --- | --- |
| Расширение | `image-saver-plugin/` | MV3 (WXT + TypeScript): `content`/`popup` → `background` → демон | `/client/v1` |
| Демон | `image-saver-daemon/` | Rust/Axum: сохранение файлов и SQLite; CLI или библиотека | `/client/v1`, `/gui/v1` (устаревший `/v1` → client) |
| GUI | `image-saver-gui/` | Tauri 2 + React; встраивает демон в `src-tauri` (зависимость по пути на `../image-saver-daemon`) | `/gui/v1` |

## Поток

1. **Сохранение (расширение).** `content`/`popup` передаёт запрос в `background`; `background` проксирует на `/client/v1` (`WXT_DAEMON_BASE_URL` или `http://127.0.0.1:8765`). Демон пишет файл и строку в каталог; каталог (`save-directory`) задаёт расширение через `/client/v1`.
2. **Просмотр и удаление (GUI).** UI ходит на `/gui/v1` того же демона: список, просмотр, удаление. Каталог GUI только читает — не переопределяет `save-directory`.
3. **Режим продукта и автономный запуск.** В GUI Axum поднимается внутри `src-tauri`. Без GUI / для CI — отдельный `cargo run` пакета `image-saver-daemon/` (скрипт `daemon` в корневом `package.json`).

## HTTP, loopback и БД

| Параметр | Значение |
| --- | --- |
| `loopback` | `http://127.0.0.1:8765` |
| Клиент расширения | `/client/v1` |
| Клиент GUI | `/gui/v1` |
| БД по умолчанию | `database/image-saver-daemon.db` |
| Переопределение URL/БД | `DAEMON_BASE_URL` / `DATABASE_URL` |

Инвариант: расширение владеет записью каталога через `/client/v1`; GUI — чтение, список и удаление через `/gui/v1`.

`scripts/import_files_to_sqlite.py` — вспомогательный импорт, не часть топологии среды выполнения.

## См. также

- [`../image-saver-plugin/docs/README.md`](../image-saver-plugin/docs/README.md) — индекс расширения
- [`../image-saver-daemon/docs/README.md`](../image-saver-daemon/docs/README.md) — индекс демона
- [`../image-saver-daemon/docs/HTTP.md`](../image-saver-daemon/docs/HTTP.md) — контракт HTTP
- [`../image-saver-gui/docs/README.md`](../image-saver-gui/docs/README.md) — индекс GUI
