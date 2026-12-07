# Темы GUI (`src/styles/themes.css`)

## Назначение

Две темы оформления через CSS-переменные и атрибут `data-theme` на корне документа. Экраны не зашивают цвета: используют токены.

## Компоненты

| Компонент | Путь | Роль |
| --- | --- | --- |
| Токены | `src/styles/themes.css` | `:root[data-theme="light|dark"]` |
| Сохранение / применение | `src/store/appStore.ts` | `loadTheme`, `applyTheme`, `setTheme` |
| Переключатель | `src/components/NavBar.tsx` | кнопки «Светлая» / «Тёмная» |

## Решения

| Тема | Решение |
| --- | --- |
| Набор | `light`, `dark` |
| Хранение | `localStorage` ключ `image-saver-theme` |
| По умолчанию | `dark`, если ключа нет или значение невалидно |
| Применение | `document.documentElement.setAttribute("data-theme", theme)` |
| System preference | не используется |

## Токены (минимум)

Одинаковые имена в обеих темах; меняются значения:

| Переменная | Назначение |
| --- | --- |
| `--color-bg` | фон страницы |
| `--color-surface` / `--color-surface-alt` | панели |
| `--color-border` | границы |
| `--color-text` / `--color-text-muted` | текст |
| `--color-accent` | акцент / активная вкладка |
| `--color-danger` / `--color-warning` / `--color-success` | статусы и ERROR в логах |
| `--color-overlay` | затемнение модалки |
| `--color-notify` | фон уведомления галереи |
| `--navbar-height` | высота NavBar (48px) |

Подключение: `src/main.tsx` импортирует `./styles/themes.css` до `App`.

## См. также

- [`docs/APP_STORE.md`](APP_STORE.md) — поле `theme`
- [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) — каркас окна
