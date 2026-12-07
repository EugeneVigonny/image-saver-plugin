# Архитектура image-saver-gui

Настольный клиент Image Saver: одно окно Tauri 2 с React UI и **встроенным** HTTP-демоном на `http://127.0.0.1:8765` в том же процессе. Отдельный `image-saver-daemon` для GUI не нужен; CLI-демон остаётся для headless/CI.

## 1) Назначение

Зафиксировать границы слоёв, точки входа и сквозной поток «UI → HTTP `/gui/v1` → SQLite / файлы». UI только наблюдает и управляет просмотром/удалением записей; каталог сохранения задаёт расширение браузера через `/client/v1`.

## 2) Слои

| Слой | Путь | Роль |
| --- | --- | --- |
| Точка входа UI | `src/main.tsx` | монтирует `App`, подключает `styles/themes.css` |
| Оболочка окна | `src/App.tsx` | `NavBar` + три экрана; `useGlobalErrors` |
| Экраны | `src/screens/*` | `MainScreen`, `GalleryScreen`, `LogsScreen` (visibility через `hidden`) |
| Навигация / тема | `src/components/NavBar.tsx` | вкладки `route`, переключатель темы |
| Состояние | `src/store/appStore.ts` | Zustand: route, theme, main/gallery/logs, logBuffer |
| Типы состояния | `src/store/types.ts` | `Route`, `MainState`, `GalleryState`, `LogsUiState`, … |
| HTTP | `src/api/http.ts` | `fetch` к `daemonBaseUrl` + `/gui/v1/*`, запись в лог |
| Утилиты | `src/lib/blobUrlLru.ts`, `src/store/logAudience.ts` | LRU object URL; аудитория API в логах |
| Оболочка native | `src-tauri/src/lib.rs` | старт/стоп встроенного `image-saver-daemon` |
| Демон (зависимость) | path `../image-saver-daemon` | Axum, SQLite, `/gui/v1` и `/client/v1` |

Экраны не размонтируются при смене вкладки: меняется только `route` и атрибут `hidden`. Исключение: уход с галереи закрывает модалку превью (`setRoute` в `appStore`).

## 3) Поток данных

1. `src-tauri` при старте вызывает `start_daemon` (`DEFAULT_DAEMON_BASE_URL`, БД из `DATABASE_URL` или `default_database_url()`).
2. React ходит только на `/gui/v1/*` через `api` в `src/api/http.ts` (база: `http://127.0.0.1:8765`).
3. Расширение браузера на том же порту использует `/client/v1/*` (сохранение файлов, `PUT` каталога).
4. Превью и hover в галерее читают байты с диска через `@tauri-apps/plugin-fs` (`readFile`), не через HTTP body изображения.
5. События сессии GUI копятся в `logBuffer` (ёмкость 10 000); экран «Логи» фильтрует и виртуализирует список.

```
┌─ Tauri process ─────────────────────────────────────────┐
│  WebView (React)          embedded Axum (daemon)         │
│  screens → api/http ──►   /gui/v1/*                      │
│  plugin-fs readFile ──►   filesystem (paths from DB)     │
│                           /client/v1/* ◄── browser ext   │
│                           SQLite ← database/             │
└─────────────────────────────────────────────────────────┘
```

## 4) Стек

| Компонент | Выбор |
| --- | --- |
| Оболочка | Tauri 2 (`com.imagesaver.gui`) |
| UI | React 19 + Vite 7 + TypeScript |
| Состояние | Zustand 5 |
| Виртуализация логов | `@tanstack/react-virtual` |
| Файлы с диска | `tauri-plugin-fs` |
| HTTP API | встроенный `image-saver-daemon` (path-dependency) |

## 5) Инварианты навигации

| Экран | Что сохраняется при смене вкладки |
| --- | --- |
| `main` | last health / path / count, offline / stale |
| `gallery` | `page`, `pageSize`, `rows`, `knownCount`, уведомление; превью закрывается |
| `logs` | `logBuffer`, счётчики, фильтры, пауза автоскролла |
| тема | `theme` в `localStorage` (`image-saver-theme`) |

Сброс экранов — только при закрытии процесса. Тема восстанавливается при следующем запуске.

## См. также

- [`docs/TAURI.md`](TAURI.md) — встроенный демон и capabilities
- [`docs/APP_STORE.md`](APP_STORE.md) — модель состояния
- [`docs/HTTP_CLIENT.md`](HTTP_CLIENT.md) — контракт вызовов UI
