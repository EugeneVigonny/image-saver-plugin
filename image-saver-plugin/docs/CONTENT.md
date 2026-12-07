# Content script

Точка входа: `entrypoints/content.ts` вызывает `run_content_app` из `entrypoints/content/main.ts`. Оверлеи на `<img>` включаются только если в `browser.storage.local` задан каталог (`daemon_save_directory`) и `daemon_health` успешен. Иначе — снятие оверлеев и повторная проверка условия включения с интервалом.

## Компоненты

| Компонент | Путь | Роль |
| --- | --- | --- |
| `run_content_app` | `entrypoints/content/main.ts` | Условие включения, наблюдатель DOM, жизненный цикл оверлеев |
| `ImageOverlayController` | `entrypoints/content/overlay.ts` | Кнопки на изображении, сохранение, UI вкладок |
| `query_image_elements` | `entrypoints/content/query_images.ts` | Выборка картинок страницы |
| `subscribe_image_dom_changes` | `entrypoints/content/image_observer.ts` | `MutationObserver` с отложенным срабатыванием |
| `resolve_image_url` | `entrypoints/content/resolve_image_url.ts` | Абсолютный URL для сохранения |
| `FindBatchQueue` | `entrypoints/content/find_batch_queue.ts` | Пакетный `find-batch` по stem галереи |
| `OutcomeCacheRegistry` | `entrypoints/content/outcome_cache.ts` | Кэш терминальных исходов в `storage.session` |
| Константы | `entrypoints/content/constants.ts` | В т.ч. `IMAGE_SAVER_OUTCOME_CACHE_V1` |

## Условие включения оверлеев (gate)

1. Читается `daemon_save_directory` из `storage.local`.
2. Вызывается `daemon_health` через `daemon_client`.
3. Оба условия выполнены → обход DOM, создание `ImageOverlayController`, подписка на изменения.
4. Сбой / пустой каталог → снятие оверлеев, планирование повтора (`daemon_gate_retry_ms`).
5. Реакция на `storage.onChanged` по ключу каталога и на видимость страницы.

## Поток сохранения с оверлея

1. `resolve_image_url` для выбранного `<img>`.
2. `suggested_name_from_image_url` (`entrypoints/shared/naming.ts`).
3. Проверка существования через `daemon.image_exists` (по имени) и/или статус в `OutcomeCacheRegistry`.
4. Сохранение: `daemon_save_image_from_url` с `SaveImageOptions` из `daemon_max_long_edge` / `daemon_quality` (`storage.local`).
5. Исход пишется в session-кэш (`image_saver_outcome_cache_v1`).

Актуальный путь — `daemon_save_image_from_url`. Упоминания `queue_save` в JSDoc оверлея/кэша устарели относительно кода.

## Пакетный find

Stem галереи (`extract_gallery_stem`) ставятся в очередь `FindBatchQueue` → `daemon.find_images_batch` → подсветка уже сохранённых. Очередь собирает имена в пакет и убирает дубликаты запросов.

## Кэш исходов

| Ключ | Область | Модуль |
| --- | --- | --- |
| `image_saver_outcome_cache_v1` | `browser.storage.session` | `outcome_cache.ts` |

Хранит терминальные статусы `saved` / `failed` по dedup-ключу (TTL и cap в `constants.ts`).

## См. также

- [`DAEMON_PROXY.md`](DAEMON_PROXY.md) — сообщения и HTTP
- [`POPUP.md`](POPUP.md) — откуда берутся каталог и опции качества
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — слои расширения
