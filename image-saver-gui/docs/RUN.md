# Запуск image-saver-gui

## Назначение

Поднять окно GUI вместе со встроенным демоном или отдельно фронтенд в браузере для отладки UI.

## Требования

| Что | Значение |
| --- | --- |
| Node.js | 20+ |
| Rust | stable |
| Порт | свободный TCP `8765` на loopback |
| Dev URL Vite | `http://localhost:1420` (`tauri.conf.json` → `devUrl`) |

## Команды

| Цель | Команда | Результат |
| --- | --- | --- |
| Основной режим | `npm run tauri dev` | окно + встроенный API на `127.0.0.1:8765` |
| Сборка | `npm run tauri build` | установщик / бинарник |
| Только UI | `npm run dev` | Vite без Tauri и без встроенного демона |
| Проверка типов + bundle | `npm run build` | `tsc -b && vite build` → `dist/` |

Перед первым запуском: `npm install` в `image-saver-gui/`.

## Проверки после `tauri dev`

- окно «Image Saver» (1200×800 по умолчанию);
- `GET http://127.0.0.1:8765/gui/v1/health` → 200;
- GUI использует только `/gui/v1/*`; расширение — `/client/v1/*` на том же порту.

## База данных

| Путь | Роль |
| --- | --- |
| `database/image-saver-daemon.db` | общий SQLite с CLI-демоном (каталог репозитория) |
| `database/backups/` | бэкапы |
| `DATABASE_URL` | override URL БД |

При конфликте порта встроенный демон показывает диалог (`rfd`) и процесс GUI не поднимается.

## Только фронтенд

`npm run dev` не стартует демон. Для ответов API нужен отдельный `cargo run` в `image-saver-daemon` (или другой процесс на `8765`). Превью через `plugin-fs` в браузере недоступно.

## См. также

- [`docs/TAURI.md`](TAURI.md) — setup/shutdown демона
- [`../README.md`](../README.md) — краткий вход
- [`../../image-saver-daemon/docs/run.md`](../../image-saver-daemon/docs/run.md) — CLI-демон
