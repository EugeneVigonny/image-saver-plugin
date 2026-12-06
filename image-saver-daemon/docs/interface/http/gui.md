# GUI HTTP API

Документ описывает модуль `src/interface/http/gui/`.

## Назначение

HTTP-контракт для настольного GUI (Tauri). Чтение статуса и галереи, удаление файла (диск + БД). Каталог сохранения задаёт расширение через client API.

Базовый префикс: `/gui/v1`.

## Состав

| Файл | Назначение |
|------|------------|
| `routes.rs` | Относительные маршруты под nest |
| `handlers.rs` | Контроллеры GUI (делегирование в client handlers) |

## Маршруты (относительно `/gui/v1`)

| Метод | Относительный путь | Назначение |
|-------|-------------------|------------|
| `GET` | `/health` | Health / protocol |
| `GET` | `/save-directory` | Путь или `E_NOT_CONFIGURED` |
| `GET` | `/images/info` | Число записей `files` |
| `GET` | `/images` | Страница записей |
| `DELETE` | `/images/{id}` | Удаление файла с диска и строки в БД |

Клиент GUI: `image-saver-gui/src/api/http.ts`.

## Логирование на стороне GUI

Ответ `400` с кодом `E_NOT_CONFIGURED` при опросе `/gui/v1/save-directory` является штатным состоянием «каталог не настроен» и **не** пишется в буфер логов GUI уровнем `error` (не увеличивает `errorCount`).

## Связанные документы

- [HTTP-интерфейс](README.md)
- [Обработчики](handlers.md)
- [Экран «Основное»](../../gui-screen-main.md)
- [README GUI](../../../../image-saver-gui/README.md)
