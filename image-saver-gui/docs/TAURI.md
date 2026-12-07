# Оболочка Tauri (`src-tauri/`)

## Назначение

Native-процесс поднимает WebView, встраивает HTTP-демон Image Saver и даёт UI чтение файлов с диска для превью.

## Компоненты

| Компонент | Путь | Роль |
| --- | --- | --- |
| `main` | `src-tauri/src/main.rs` | вызывает `image_saver_gui_lib::run` |
| `run` | `src-tauri/src/lib.rs` | Builder, setup демона, shutdown на `RunEvent::Exit` |
| Конфигурация окна | `src-tauri/tauri.conf.json` | productName, размер, `devUrl`, `frontendDist` |
| Capabilities | `src-tauri/capabilities/default.json` | `fs:allow-read-file`, scope `**` |
| Зависимость демона | `src-tauri/Cargo.toml` | `image-saver-daemon = { path = "../../image-saver-daemon" }` |
| Диалоги | `rfd` | ошибка старта демона (порт занят и т.п.) |

## Поток

1. `init_tracing()` — логирование демона в процесс GUI.
2. `setup`: `DATABASE_URL` или `default_database_url()` → `DaemonConfig` → `start_daemon`.
3. `DaemonHandle` хранится в `EmbeddedDaemon(Mutex<Option<DaemonHandle>>)`.
4. На `RunEvent::Exit` — `handle.shutdown()`.
5. Плагин `tauri_plugin_fs` — `readFile` из галереи для blob-превью.

Базовый URL демона: `DEFAULT_DAEMON_BASE_URL` (`http://127.0.0.1:8765`). UI дублирует его в `useAppStore.daemonBaseUrl`.

## Окно

| Параметр | Значение |
| --- | --- |
| title | Image Saver |
| identifier | `com.imagesaver.gui` |
| size | 1200×800, resizable |
| beforeDevCommand | `npm run dev` |
| frontendDist | `../dist` |

## Права FS

`capabilities/default.json` разрешает чтение файлов с произвольным path scope (`**`): превью читает абсолютные пути из записей БД, которые задал клиент-расширение.

## См. также

- [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) — место оболочки в системе
- [`docs/SCREEN_GALLERY.md`](SCREEN_GALLERY.md) — использование `readFile`
