# AGENTS.md

Монорепозиторий Image Saver: браузерное расширение сохраняет изображения через локальный HTTP-демон; GUI (Tauri) встраивает тот же демон для просмотра. Корневой `package.json` — оркестратор скриптов, Makefile нет.

## Назначение

- `image-saver-plugin/` — MV3-расширение (WXT + TypeScript): content/popup → background → `/client/v1`. Архитектура: [image-saver-plugin/docs/ARCHITECTURE.md](image-saver-plugin/docs/ARCHITECTURE.md); индекс: [image-saver-plugin/docs/README.md](image-saver-plugin/docs/README.md).
- `image-saver-daemon/` — Rust/Axum crate: `interface` → `application` ← `infrastructure`, SQLite в `migrations/`. Архитектура: [image-saver-daemon/docs/architecture.md](image-saver-daemon/docs/architecture.md); HTTP: [image-saver-daemon/docs/HTTP.md](image-saver-daemon/docs/HTTP.md); индекс: [image-saver-daemon/docs/README.md](image-saver-daemon/docs/README.md).
- `image-saver-gui/` — Tauri 2 + React: UI → `/gui/v1`, демон стартует в `src-tauri`. Архитектура: [image-saver-gui/docs/ARCHITECTURE.md](image-saver-gui/docs/ARCHITECTURE.md); индекс: [image-saver-gui/docs/README.md](image-saver-gui/docs/README.md).

Общая БД по умолчанию: `database/image-saver-daemon.db`. Loopback: `http://127.0.0.1:8765`.

## Где что лежит

| Область | Путь |
| --- | --- |
| Расширение (entrypoints) | `image-saver-plugin/entrypoints/` |
| Демон (src) | `image-saver-daemon/src/` |
| Тесты демона | `image-saver-daemon/tests/` |
| Миграции SQLite | `image-saver-daemon/migrations/` |
| GUI UI | `image-saver-gui/src/` |
| GUI native / встроенный демон | `image-saver-gui/src-tauri/` |
| Документация пакетов | `*/docs/*.md` (плоские) |
| Скиллы проекта | `.cursor/skills/` |
| Вспомогательные скрипты | `scripts/` |

## Команды

Из корня репозитория (`package.json`):

```
npm run install:all
npm run plugin:dev
npm run plugin:test
npm run plugin:lint
npm run plugin:build
npm run daemon
npm run daemon:test
npm run daemon:check
npm run daemon:build
npm run cargo:fmt
npm run cargo:clippy
npm run gui
npm run gui:build
```

Алиасы `dev`/`test`/`lint`/`build` → plugin; `cargo:*` и `test:daemon` → daemon. Запуск внутри пакетов — см. [plugin RUN](image-saver-plugin/docs/RUN.md), [daemon run](image-saver-daemon/docs/run.md), [gui RUN](image-saver-gui/docs/RUN.md).

## Правила и skills

Скиллы этого репозитория (`.cursor/skills/`):

- **`dev-wxt-ts`** — расширение WXT/TS/MV3
- **`dev-rust-pro`** — production Rust (daemon)
- **`rust-refactor-guardrails`** — инкрементальный рефакторинг Rust с тестами
- **`unit-tests`** — unit-тесты (поведение и контракты)
- **`jsdoc`** — краткий JSDoc публичного API

Каталога `.cursor/rules/` в репозитории нет.

## Область изменений

Не добавляй новый `docs/*.md` без запроса. Существующую страницу в `*/docs/` синхронизируй, если сменились границы слоёв или пути символов. Не трогай `node_modules/`, `target/`, `.output/`, `.wxt/`, сгенерированные артефакты и секреты (`.env`). Не расширяй scope на соседний пакет без явной просьбы.
