# Запуск и сборка

Предпосылка: локальный daemon должен слушать HTTP (по умолчанию `http://127.0.0.1:8765`). Без него popup покажет недоступность, content не включит оверлеи.

## Скрипты пакета

Из каталога `image-saver-plugin/`:

| Команда | Назначение |
| --- | --- |
| `npm run dev` | WXT dev-сервер + web-ext |
| `npm run build` | Production-сборка |
| `npm run zip` | Архив расширения |
| `npm run compile` | `tsc --noEmit` |
| `npm run lint` | ESLint, `--max-warnings=0` |
| `npm run test` | Vitest (`vitest run`) |

Аналоги для Firefox: `dev:firefox`, `build:firefox`, `zip:firefox`.

Из корня монорепозитория — обёртки `plugin:*` (`plugin:dev`, `plugin:build`, `plugin:test`, …) в корневом `package.json`.

Тест сейчас: `entrypoints/shared/naming.test.ts`.

## Переменные окружения

Образец: [`.env.example`](../.env.example). Префикс `WXT_` пробрасывается в `import.meta.env` (`wxt.config.ts`, `envPrefix`).

| Переменная | Назначение |
| --- | --- |
| `WXT_DAEMON_BASE_URL` | База HTTP daemon; иначе `http://127.0.0.1:8765` в `entrypoints/background.ts` |
| `WXT_IMAGE_SAVER_LOG_DEV` | Debug-логи логгера и в production-сборке |

Фактический флаг `LOG_DEV` — в `entrypoints/shared/logger.ts` (`import.meta.env.DEV` или включённый `WXT_IMAGE_SAVER_LOG_DEV`). Комментарий в `.env.example` ссылается на несуществующий `log_flags.ts` — ориентироваться на `logger.ts`.

## Dev fixture

- Файл: `public/dev-fixture.html`
- При `npm run dev` web-ext открывает `http://localhost:3000/dev-fixture.html` (`webExt.startUrls` в `wxt.config.ts`; порт dev-сервера — `3000`).

## См. также

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — точки входа
- [`DAEMON_PROXY.md`](DAEMON_PROXY.md) — база URL и прокси
- Daemon: [`../../image-saver-daemon/docs/run.md`](../../image-saver-daemon/docs/run.md)
