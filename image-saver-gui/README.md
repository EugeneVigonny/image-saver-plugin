# image-saver-gui

Настольный клиент Image Saver (Tauri 2 + React + TypeScript).

Один бинарник поднимает окно UI и **встроенный** HTTP-демон на `http://127.0.0.1:8765` в том же процессе. Отдельно запускать `image-saver-daemon` для GUI не нужно.

## Требования

- Node.js 20+
- Rust (stable)
- Свободный TCP-порт `8765` на loopback

## Установка

```bash
cd image-saver-gui
npm install
```

## Запуск

Основной способ (окно + встроенный API):

```bash
npm run tauri dev
```

После старта:

- окно GUI;
- `GET http://127.0.0.1:8765/gui/v1/health` → 200;
- GUI ходит только на `/gui/v1/*`; расширение — на `/client/v1/*`;
- расширение браузера ходит на тот же порт, пока GUI запущен.

Только фронтенд в браузере (без оболочки Tauri и без встроенного демона; нужен отдельный `cargo run` в `image-saver-daemon`):

```bash
npm run dev
```

## Сборка

```bash
npm run tauri build
```

SQLite и бэкапы: общий каталог репозитория `database/` (`database/image-saver-daemon.db`, `database/backups/`). Тот же путь использует CLI-демон. Override — `DATABASE_URL`.

## Связанные документы

- Запуск CLI-демона (headless/CI): [docs/run.md](../image-saver-daemon/docs/run.md)
- План GUI: [docs/gui-plan.md](../image-saver-daemon/docs/gui-plan.md)
