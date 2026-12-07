# Экран «Логи» (`src/screens/LogsScreen.tsx`)

## Назначение

События **текущей сессии GUI** (не файл tracing демона и не SQLite): счётчики ошибок/warn и кольцевой буфер до 10 000 строк с фильтром и виртуализацией.

## Компоненты

| Компонент | Путь | Роль |
| --- | --- | --- |
| Экран | `src/screens/LogsScreen.tsx` | stats, фильтры, virtual list |
| Стили | `src/screens/LogsScreen.css` | плашка и область лога |
| Буфер | `useAppStore.logBuffer` / `pushLog` | запись из HTTP и UI |
| Аудитория | `src/store/logAudience.ts` | client / gui / other |
| Глобальные ошибки | `src/hooks/useGlobalErrors.ts` | `error` / `unhandledrejection` → `pushLog("error", "ui", …)` |

## Решения (как в коде)

| Тема | Решение |
| --- | --- |
| Ёмкость | `LOG_CAP` = 10 000 (`appStore`) |
| Персистентность | только жизнь процесса |
| Рендер | `@tanstack/react-virtual`, estimate 28px, overscan 12 |
| Фильтр уровня | `all` / `error` / `warn` / `info` / `debug` |
| Фильтр API | чекбоксы: API клиента, API GUI, прочее; по умолчанию **client = true**, gui/other = false |
| Автоскролл | к низу; пауза при ручном скролле вверх; resume у низа или кнопкой follow |
| «Очистить» | нет |

## Поток

1. `http.ts` и экраны/`useGlobalErrors` вызывают `pushLog`.
2. `LogsScreen` фильтрует: уровень × `apiFilter[logApiAudience(event)]`.
3. Virtualizer рендерит только видимые строки; `error` подсвечивается через `--color-danger`.
4. При паузе автоскролла `pendingWhilePaused` растёт в `pushLog`; счётчик сбрасывается при follow.

Состояние фильтров и паузы не сбрасывается при смене вкладки; буфер общий для всего приложения.

## Источники строк

| source | Кто пишет |
| --- | --- |
| `http` | `src/api/http.ts` |
| `ui` | `useGlobalErrors` |
| `gallery` / `preview` | ошибки загрузки таблицы и превью |

## См. также

- [`docs/APP_STORE.md`](APP_STORE.md) — `pushLog`, `LOG_CAP`
- [`docs/HTTP_CLIENT.md`](HTTP_CLIENT.md) — формат HTTP-сообщений
- [`docs/THEMES.md`](THEMES.md) — `--color-danger`
