# AGENTS.md

Локальный HTTP-демон Image Saver (Rust/Axum, SQLite). Loopback API для расширения (`/client/v1`) и GUI (`/gui/v1`); bootstrap в `src/lib.rs`, бинарь — `src/main.rs`.

## Как работать

- Слои: `interface` → `application` ← `infrastructure`. HTTP-хендлеры тонкие; сценарии — в `application/commands` и `application/queries`; IO (SQLite, файлы) — только в `infrastructure`.
- Миграции — `migrations/`. Тесты — `tests/` и unit рядом с кодом. Не тянуть GUI/plugin-зависимости в этот crate.
- Из каталога пакета: `cargo run`, `cargo test`, `cargo build --release` (детали — [docs/run.md](docs/run.md)).

Скиллы: **`dev-rust-pro`**, **`rust-refactor-guardrails`** (`.cursor/skills/` в корне репо).

## Документация

- [docs/README.md](docs/README.md) — индекс пакета
- [docs/architecture.md](docs/architecture.md) — слои и границы
- [docs/HTTP.md](docs/HTTP.md) — маршруты `/client/v1` и `/gui/v1`
- [docs/APPLICATION.md](docs/APPLICATION.md) — use cases / команды и запросы
- [docs/main.md](docs/main.md) — точка входа CLI
- [docs/run.md](docs/run.md) — standalone-запуск и `.env`
- [docs/database.md](docs/database.md) — схема и пути БД
- [docs/migrations.md](docs/migrations.md) — миграции SQLite
- [docs/SQLITE_FILES.md](docs/SQLITE_FILES.md) — файловый адаптер SQLite
- [docs/gui-plan.md](docs/gui-plan.md) — план GUI API
- [docs/gui-screen-main.md](docs/gui-screen-main.md), [docs/gui-screen-gallery.md](docs/gui-screen-gallery.md), [docs/gui-screen-logs.md](docs/gui-screen-logs.md) — контракты экранов
- [docs/gui-themes.md](docs/gui-themes.md) — темы со стороны API
