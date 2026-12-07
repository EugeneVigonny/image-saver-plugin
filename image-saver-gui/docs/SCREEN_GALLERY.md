# Экран «Галерея» (`src/screens/GalleryScreen.tsx`)

## Назначение

Таблица метаданных из SQLite (через `/gui/v1/images`), пагинация, уведомление о новых записях, hover-превью и модальное превью файла с диска, удаление записи.

## Компоненты

| Компонент | Путь | Роль |
| --- | --- | --- |
| Экран | `src/screens/GalleryScreen.tsx` | таблица, pager, preview, delete, hover |
| Стили | `src/screens/GalleryScreen.css` | layout, modal, notify |
| LRU blob URL | `src/lib/blobUrlLru.ts` | кэш hover object URL (ёмкость = `pageSize`) |
| FS | `@tauri-apps/plugin-fs` `readFile` | байты файла по `row.path` |

## Решения (как в коде)

| Тема | Решение |
| --- | --- |
| `pageSize` по умолчанию | 50; варианты 25 / 50 / 100 |
| Автоперезапись строк при новых загрузках | нет — только опрос `count` и уведомление |
| Обновление таблицы | смена `page` / `pageSize`, кнопка «Обновить», подтверждение уведомления |
| Опрос новых | `imagesInfo` каждые **4 с** (даже вне вкладки) |
| Превью-форматы | jpg, jpeg, png, gif, webp |
| Hover | задержка 400 ms; кэш `BlobUrlLru(50)`, ёмкость = `pageSize` |
| Модалка | клик по строке; закрытие по фону / Escape; стрелки по строкам и страницам |
| Удаление | `DELETE /gui/v1/images/{id}` + пауза 500 ms между удалениями |
| Уход с вкладки | `setRoute` закрывает превью; `page` / `rows` / notify сохраняются |

## Поток загрузки таблицы

1. При `route === "gallery"` и смене `page` / `pageSize` — `loadTable`.
2. Параллельно `api.imagesPage` + `api.imagesInfo`.
3. `setGalleryRows(result, count)` сбрасывает `pendingNewCount` / `notifyVisible`.
4. `loadSeq` отбрасывает устаревшие ответы.

Фоновый опрос: если `info.count > knownCount` — `notifyVisible` и `pendingNewCount`. Текст: «Добавлено N новых… Обновите».

## Превью

| Режим | Поведение |
| --- | --- |
| Hover tip | `readFile` → blob URL → плавающий tip; молчаливый fail |
| Модалка | `openPreviewLoading` → `readFile` → `setPreviewReady` / `setPreviewError`; caption: размер КБ/МБ, имя, WxH |
| Навигация в модалке | стрелки по фокусу строк; на краю страницы — смена page + pending edge first/last |

`previewRequestId` отсекает гонки при быстрой смене строк.

## Пагинация

Две плашки (верх/низ): размер страницы, «« ‹ page/N › »», jump input, время `lastTableUpdate`, «Обновить».

## См. также

- [`docs/HTTP_CLIENT.md`](HTTP_CLIENT.md)
- [`docs/TAURI.md`](TAURI.md) — права FS
- [`docs/APP_STORE.md`](APP_STORE.md) — `GalleryState`
