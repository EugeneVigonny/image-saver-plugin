# Экран «Основное» (`src/screens/MainScreen.tsx`)

## Назначение

Стартовая панель статуса: жив ли демон, куда клиент настроил сохранение, сколько записей в БД, ошибки сессии GUI. Экран только наблюдает; каталог задаёт расширение через `/client/v1`, не GUI.

## Компоненты

| Компонент | Путь | Роль |
| --- | --- | --- |
| Экран | `src/screens/MainScreen.tsx` | разметка + периодический опрос |
| Стили | `src/screens/MainScreen.css` | карточки / kv |
| Состояние | `useAppStore.main` | online, latency, saveDir, filesCount, … |

Видимость: `hidden={!active}` при `route === "main"`. Опрос не идёт на неактивной вкладке.

## Поток

1. При `active` — сразу `tick`, затем `setInterval` **2 с**.
2. `api.health` → online / version / protocol / latencyMs; при ошибке — Offline + `stale`.
3. `api.saveDirectory` → path; `ApiError` с `E_NOT_CONFIGURED` → «не настроен» без роста `errorCount` (уровень `info` в HTTP-клиенте).
4. `api.imagesInfo` → `filesCount`.
5. Кнопка «Открыть логи» → `setRoute("logs")`.

Кнопки «Обновить» нет: данные обновляются опросом, пока экран активен. Кэш `main` при уходе с вкладки не сбрасывается.

## Блоки UI

| Блок | Поля |
| --- | --- |
| Связь с демоном | Online/Offline, latency, version, protocol, base URL |
| Каталог сохранения | path или «не настроен» + подпись про расширение |
| База данных | count записей `files` |
| Сессия GUI | started, errors, переход к логам |

## См. также

- [`docs/HTTP_CLIENT.md`](HTTP_CLIENT.md)
- [`docs/APP_STORE.md`](APP_STORE.md)
