# Popup настроек

UI: `entrypoints/popup/index.html` + `entrypoints/popup/main.ts`. Страницы options нет — каталог сохранения, история путей, качество и адаптер источника задаются здесь. Health daemon отображается через `daemon_health`.

## Компоненты UI

| Область | Что делает |
| --- | --- |
| Каталог | Путь сохранения → `daemon.set_save_directory` + запись в `storage.local` |
| История каталогов | Список недавних путей в `daemon_save_directory_history` |
| Длинная сторона / качество | `daemon_max_long_edge`, `daemon_quality` (значения по умолчанию 1920 / 85) — читает оверлей при сохранении |
| Адаптер источника | `daemon.get_image_source_adapters` / `daemon.set_image_source_adapter` → ключ в background |
| Health | `daemon.health` — доступность локального сервиса |

## Ключи storage

| Ключ | Область | Кто пишет / читает |
| --- | --- | --- |
| `daemon_save_directory` | `local` | Пишет popup; content — условие включения оверлеев |
| `daemon_save_directory_history` | `local` | Popup |
| `daemon_max_long_edge` | `local` | Popup; content overlay → `SaveImageOptions` |
| `daemon_quality` | `local` | Popup; content overlay → `SaveImageOptions` |
| `daemon_image_source_adapter` | `local` | Background по сообщениям из popup |
| `image_saver_outcome_cache_v1` | `session` | Content (`outcome_cache.ts`); popup не трогает |

Опции размера/качества в popup не масштабируют картинку в расширении: они уходят в daemon при `POST /client/v1/images`.

## Поток применения каталога

1. Пользователь задаёт путь (или выбирает из истории).
2. Popup вызывает `daemon.set_save_directory`.
3. Успех → `storage.local` обновляет `daemon_save_directory` (+ история).
4. Content подписан на `storage.onChanged` и заново проверяет условие включения оверлеев.

## См. также

- [`CONTENT.md`](CONTENT.md) — условие включения оверлеев по каталогу и опции сохранения
- [`DAEMON_PROXY.md`](DAEMON_PROXY.md) — health, directory, адаптеры
- [`RUN.md`](RUN.md) — запуск daemon как предпосылка
