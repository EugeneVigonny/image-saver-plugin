# Прокси daemon

Content и popup не вызывают HTTP daemon напрямую. Клиент — `entrypoints/shared/daemon_client.ts`: `browser.runtime.sendMessage`. Background (`entrypoints/background.ts`) обрабатывает запросы в `handle_proxy_request` и ходит `fetch` на `WXT_DAEMON_BASE_URL` или `http://127.0.0.1:8765`.

Полный контракт HTTP — у daemon: [`../../image-saver-daemon/docs/HTTP.md`](../../image-saver-daemon/docs/HTTP.md). Ниже — только то, что использует расширение.

## Поток сообщения

1. Content / popup → `daemon_client` → `browser.runtime.sendMessage`.
2. Background `handle_proxy_request` → `fetch` к `/client/v1/…`.
3. Ответ возвращается отправителю как типизированный `ProxyResponse`.

Отдельно от daemon: UI-сообщения `ui.focus_next_tab`, `ui.close_current_tab` — хелперы вкладок в том же `background.ts` (не HTTP).

## Карта `daemon.*` → HTTP

| Сообщение | HTTP |
| --- | --- |
| `daemon.health` | `GET /client/v1/health` |
| `daemon.get_save_directory` | `GET /client/v1/save-directory` |
| `daemon.set_save_directory` | `PUT /client/v1/save-directory` |
| `daemon.image_exists` | `GET /client/v1/images/exists` |
| `daemon.find_image_by_name` | `GET /client/v1/images/find` |
| `daemon.find_images_batch` | `POST /client/v1/images/find-batch` |
| `daemon.save_image` / `daemon.save_image_from_url` | `POST /client/v1/images` (multipart: meta + file) |

Сообщения `daemon.get_image_source_adapters` / `daemon.set_image_source_adapter` остаются в background + `browser.storage.local` (`daemon_image_source_adapter`), без HTTP.

## Адаптеры источника изображения

| Компонент | Путь | Роль |
| --- | --- | --- |
| Порт | `entrypoints/background/image_source_blob_port.ts` | `ImageSourceBlobPort` — скачать blob по URL |
| По умолчанию | `entrypoints/background/default_image_source_blob_adapter.ts` | `DefaultImageSourceBlobAdapter` |
| Extra | `entrypoints/background/extra_image_source_blob_adapter.ts` | Подключается через `import.meta.glob`, если конструктор экспортирован |

Для `daemon.save_image_from_url` service worker сначала получает blob через выбранный адаптер, затем отправляет multipart на daemon. Опции `SaveImageOptions` (`max_long_edge`, `quality`) передаются в meta загрузки.

## Осторожности

- `entrypoints/shared/download_image.ts` — без вызывающих; не описывать как рабочий путь.
- Extra-адаптер может содержать чувствительные детали сайта — учётные данные в документации не фиксировать.

## См. также

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — общий поток сохранения
- [`CONTENT.md`](CONTENT.md) — кто вызывает save / find-batch
- [`POPUP.md`](POPUP.md) — выбор адаптера в UI
