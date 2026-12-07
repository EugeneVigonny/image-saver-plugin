# Архитектура

MV3-расширение сохраняет изображения страницы через локальный daemon: content/popup не ходят в HTTP напрямую, а шлют сообщения в service worker. Изменение размера и качества уходит в daemon как `SaveImageOptions` в теле multipart — не через File System Access и не через in-extension resize (`pica` / пакет `image-saver` объявлены в зависимостях, но в `entrypoints/` не импортируются).

## Точки входа

| Компонент | Путь | Роль |
| --- | --- | --- |
| Background (SW) | `entrypoints/background.ts` | Прокси `daemon.*` → HTTP; UI-хелперы вкладок; адаптеры `ImageSourceBlobPort` |
| Content | `entrypoints/content.ts` → `entrypoints/content/main.ts` | Условие включения оверлеев, обход DOM, `ImageOverlayController` |
| Popup | `entrypoints/popup/` (`index.html`, `main.ts`) | Каталог, качество, адаптер источника; health daemon |
| Options | — | Страницы нет |

## Слои

| Слой | Путь | Роль |
| --- | --- | --- |
| Shared client | `entrypoints/shared/daemon_client.ts` | Типизированные `browser.runtime.sendMessage` к background |
| Shared naming / log | `entrypoints/shared/naming.ts`, `entrypoints/shared/logger.ts` | Имя файла из URL; `LOG_DEV` |
| Background adapters | `entrypoints/background/` | Порт и адаптеры скачивания blob по URL |
| Content UI / DOM | `entrypoints/content/` | Оверлей, наблюдатель DOM, find-batch, кэш исходов в `session` |
| Popup UI | `entrypoints/popup/main.ts` | Чтение/запись `browser.storage.local`, вызовы daemon |

Permissions (`wxt.config.ts`): `activeTab`, `scripting`, `storage`, `tabs`; host — `<all_urls>`, `http://127.0.0.1/*`, `http://localhost/*`.

## Поток сохранения

1. Content: `resolve_image_url` → `suggested_name_from_image_url` → проверка `daemon.image_exists` / вызов `daemon_save_image_from_url`.
2. `daemon_client` → `browser.runtime.sendMessage` с типом `daemon.save_image_from_url` и опциями (`max_long_edge`, `quality`).
3. Background `handle_proxy_request`: скачивание через `ImageSourceBlobPort` (`DefaultImageSourceBlobAdapter`; опционально extra через `import.meta.glob`), затем `POST /client/v1/images` (multipart: meta + file).
4. Stem галереи для подсветки «уже есть» — пакетно через `FindBatchQueue` → `daemon.find_images_batch`.

`entrypoints/shared/download_image.ts` вызывающих нет — не активный путь сохранения.

## См. также

- [`DAEMON_PROXY.md`](DAEMON_PROXY.md) — карта сообщений и HTTP
- [`CONTENT.md`](CONTENT.md) — условие включения оверлеев и оверлей
- [`POPUP.md`](POPUP.md) — ключи storage и UI
- [`../../image-saver-daemon/docs/HTTP.md`](../../image-saver-daemon/docs/HTTP.md) — эндпоинты `/client/v1`
