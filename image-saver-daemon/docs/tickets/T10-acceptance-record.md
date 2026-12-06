# T10 — запись приёмки MVP

Дата: 2026-12-06

## Чеклист

| # | Проверка | Статус |
|---|----------|--------|
| 1 | T01: `page_size` в демоне, тесты `images_page_*` green | pass (авто) |
| 2 | T02: проект `image-saver-gui`, NavBar, light/dark + localStorage | pass (код) |
| 3 | T03: экраны без unmount, stub persistence поле на галерее | pass (код) |
| 4 | T04: HTTP-wrapper логирует все запросы; global errors | pass (код) |
| 5 | T05: Main poll 2s, каталог read-only, переход в логи | pass (код) |
| 6 | T06: таблица, пагинация top/bottom, Обновить | pass (код) |
| 7 | T07: poll info + боковая нотификация | pass (код) |
| 8 | T08: модалка превью, close anywhere, Escape | pass (код) |
| 9 | T09: Logs UI virtual list, ERROR красным | pass (код) |
| 10 | `cargo check` src-tauri + `tsc --noEmit` | pass |
| 11 | Ручной E2E с живым демоном и загрузкой файлов | требуется оператор |

## Запуск для ручного E2E

1. `cd image-saver-daemon && cargo run`
2. `cd image-saver-gui && npm run tauri dev`
3. Пройти сценарии из [T10-mvp-acceptance.md](T10-mvp-acceptance.md)

## Примечание

Пункты 1–10 закрыты реализацией и автопроверками сборки. Пункт 11 (полный ручной прогон UI) выполняется локально при наличии WebView2 и запущенного демона.
