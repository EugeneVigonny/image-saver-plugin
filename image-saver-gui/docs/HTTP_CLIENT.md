# HTTP-клиент GUI (`src/api/http.ts`)

## Назначение

Тонкая обёртка `fetch` к встроенному демону. Все вызовы GUI идут на `/gui/v1/*`; каждый запрос пишет строку в `logBuffer` через `pushLog`.

## Компоненты

| Символ | Роль |
| --- | --- |
| `ApiError` | `status`, опциональный `code` из JSON тела |
| `request` | общая функция: URL = `daemonBaseUrl` + path, JSON parse, логирование latency |
| `api` | именованные методы экранов |
| `timedHealth` | health + измерение latency (дублирует замер вокруг `api.health`) |

## Методы `api`

| Метод | HTTP | Путь |
| --- | --- | --- |
| `health` | GET | `/gui/v1/health` |
| `saveDirectory` | GET | `/gui/v1/save-directory` |
| `imagesInfo` | GET | `/gui/v1/images/info` |
| `imagesPage` | GET | `/gui/v1/images?page=&page_size=` |
| `deleteImage` | DELETE | `/gui/v1/images/{id}` |

Типы ответов: `HealthResponse`, `SaveDirectoryResponse`, `ImagesInfoResponse`, `ImagesPageResponse`, `DeleteImageResponse` в том же файле. Строки галереи — `StoredFileRecord` из `src/store/types.ts`.

## Логирование

| Исход | Уровень | Пример |
| --- | --- | --- |
| 2xx | `info` | `GET /gui/v1/health → 200 12ms` |
| ошибка с `code === "E_NOT_CONFIGURED"` | `info` | каталог ещё не задан — не раздувает `errorCount` |
| прочие 4xx/5xx / invalid JSON | `error` | статус + code |
| сеть | `error` | `network error: …` |

Источник лога: `"http"`. Фильтр аудитории на экране логов смотрит подстроки path в сообщении (`logApiAudience`).

## Границы

- GUI не вызывает `/client/v1/*`.
- Тело изображений по HTTP не качается: превью — `plugin-fs` `readFile` по `path` из записи.
- `AbortSignal` пробрасывается во все методы (экраны могут отменять при размонтировании/смене seq).

## См. также

- [`docs/SCREEN_MAIN.md`](SCREEN_MAIN.md) — опрос health / save-directory / info
- [`docs/SCREEN_GALLERY.md`](SCREEN_GALLERY.md) — page + delete
- [`../../image-saver-daemon/docs/interface/http/gui.md`](../../image-saver-daemon/docs/interface/http/gui.md) — контракт демона
