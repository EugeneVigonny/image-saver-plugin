# AGENTS.md

Tauri 2 + React UI Image Saver: окно смотрит на встроенный демон по `/gui/v1`. Экраны — main, gallery, logs; native-часть и встраивание демона — в `src-tauri/`, UI — в `src/`.

## Как работать

- UI ходит только на `/gui/v1/*` (не `/client/v1`). HTTP-клиент и стор — по канону в docs; побочные эффекты FS/окна — через Tauri plugins в `src-tauri`.
- Продуктовый запуск — один процесс: UI + Axum. Не поднимать отдельный `cargo run` демона для обычной разработки GUI.
- Из каталога пакета: `npm run tauri dev` (окно + API), `npm run tauri build`, `npm run dev` (только Vite), `npm run build` (`tsc` + Vite).

Отдельного project-skill только для GUI нет.

## Документация

- [docs/README.md](docs/README.md) — индекс пакета
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — слои UI и связь с демоном
- [docs/RUN.md](docs/RUN.md) — запуск и проверки
- [docs/TAURI.md](docs/TAURI.md) — native / `src-tauri`
- [docs/APP_STORE.md](docs/APP_STORE.md) — состояние приложения
- [docs/HTTP_CLIENT.md](docs/HTTP_CLIENT.md) — клиент `/gui/v1`
- [docs/THEMES.md](docs/THEMES.md) — темы
- [docs/SCREEN_MAIN.md](docs/SCREEN_MAIN.md), [docs/SCREEN_GALLERY.md](docs/SCREEN_GALLERY.md), [docs/SCREEN_LOGS.md](docs/SCREEN_LOGS.md) — экраны
