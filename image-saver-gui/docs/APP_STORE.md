# Состояние приложения (`src/store/`)

## Назначение

Единое хранилище Zustand держит маршрут, тему, срезы экранов и кольцевой буфер логов сессии. Экраны читают/пишут через селекторы; HTTP-клиент пишет логи через `getState().pushLog`.

## Компоненты

| Компонент | Путь | Роль |
| --- | --- | --- |
| Хранилище | `src/store/appStore.ts` | `useAppStore`, инициализация темы, действия |
| Типы | `src/store/types.ts` | `Route`, `Theme`, `MainState`, `GalleryState`, `LogsUiState`, … |
| Аудитория API | `src/store/logAudience.ts` | `logApiAudience` по подстрокам `/client/v1` и `/gui/v1` |

## Корневые поля

| Поле | Значение по умолчанию | Смысл |
| --- | --- | --- |
| `route` | `"main"` | активная вкладка |
| `theme` | из `localStorage` или `"dark"` | `data-theme` на `documentElement` |
| `daemonBaseUrl` | `http://127.0.0.1:8765` | база для `api` |
| `sessionStartedAt` | ISO старта | блок «Сессия» / логи |
| `logBuffer` | `[]` | события; ёмкость `LOG_CAP` = 10 000 |
| `errorCount` / `warnCount` | `0` | счётчики уровней |
| `main` / `gallery` / `logsUi` | см. `types.ts` | срезы экранов |

Ключ темы: `image-saver-theme`.

## Действия

| Действие | Поведение |
| --- | --- |
| `setRoute` | смена вкладки; при уходе с галереи — `closePreview` + revoke object URL |
| `setTheme` | `applyTheme` + запись в `localStorage` |
| `pushLog` | append + trim + инкремент счётчиков; при паузе автоскролла — `pendingWhilePaused` |
| `setMain` / `setGallery` / `setLogsUi` | частичный patch |
| `setGalleryRows` | `rows` + `knownCount`, сброс уведомления о новых |
| `openPreviewLoading` / `setPreviewReady` / `setPreviewError` / `closePreview` | жизненный цикл модалки; `previewRequestId` отсекает устаревшие ответы |

## Сохранение при навигации

Переключение `route` не обнуляет `main`, `gallery` (кроме превью), `logsUi` и `logBuffer`. Полный сброс — только закрытие процесса.

## См. также

- [`docs/THEMES.md`](THEMES.md) — применение `data-theme`
- [`docs/SCREEN_LOGS.md`](SCREEN_LOGS.md) — потребление буфера
- [`docs/HTTP_CLIENT.md`](HTTP_CLIENT.md) — запись HTTP в лог
