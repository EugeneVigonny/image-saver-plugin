# AGENTS.md

MV3-расширение Image Saver на WXT + TypeScript. Content и popup шлют сообщения в background; background проксирует сохранение на демон `/client/v1`. Entrypoints — `entrypoints/`.

## Как работать

- Background — единственная точка HTTP к демону; content — оверлеи на странице; popup — статус/настройки. Общий код — `entrypoints/shared/`.
- Без слушающего демона popup покажет недоступность, оверлеи не включатся (`WXT_DAEMON_BASE_URL`, иначе `http://127.0.0.1:8765`).
- Из каталога пакета: `npm run dev`, `npm run build`, `npm run test`, `npm run lint`, `npm run compile` (Firefox: `*:firefox`).

Скилл: **`dev-wxt-ts`** (`.cursor/skills/` в корне репо).

## Документация

- [docs/README.md](docs/README.md) — индекс пакета
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — поток content/popup → background → daemon
- [docs/RUN.md](docs/RUN.md) — dev/build/test и env
- [docs/DAEMON_PROXY.md](docs/DAEMON_PROXY.md) — прокси `/client/v1` в background
- [docs/CONTENT.md](docs/CONTENT.md) — content script и оверлеи
- [docs/POPUP.md](docs/POPUP.md) — popup UI
