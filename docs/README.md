# Документация Image Saver

Монорепозиторий `image-saver`: браузерное расширение сохраняет изображения через локальный HTTP-демон; GUI на Tauri встраивает тот же демон для просмотра и управления каталогом.

## Документы

| Документ | Путь | Содержание |
| --- | --- | --- |
| Архитектура (поверхность) | [`ARCHITECTURE.md`](ARCHITECTURE.md) | пакеты, потоки сохранение/просмотр, HTTP-префиксы, `loopback` и БД |
| Расширение | [`../image-saver-plugin/docs/README.md`](../image-saver-plugin/docs/README.md) | индекс документации `image-saver-plugin/` |
| Демон | [`../image-saver-daemon/docs/README.md`](../image-saver-daemon/docs/README.md) | индекс документации `image-saver-daemon/` |
| GUI | [`../image-saver-gui/docs/README.md`](../image-saver-gui/docs/README.md) | индекс документации `image-saver-gui/` |

## Команды

Оркестратор скриптов — корневой [`package.json`](../package.json) (Makefile нет). Краткий перечень и псевдонимы — в [`AGENTS.md`](../AGENTS.md).
