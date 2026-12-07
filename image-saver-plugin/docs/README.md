# Документация Image Saver Plugin

Расширение браузера (MV3) «Image Saver Plugin»: оверлеи на изображениях страницы и сохранение через локальный daemon по HTTP. Стек — WXT + TypeScript.

Страница параметров (`options`) отсутствует: настройки — в popup.

## Содержание

| Файл | Тема |
| --- | --- |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Точки входа, слои, поток сохранения |
| [`RUN.md`](RUN.md) | Скрипты, переменные окружения, `dev-fixture`, предпосылка daemon |
| [`DAEMON_PROXY.md`](DAEMON_PROXY.md) | Сообщения, карта HTTP, адаптеры источника изображения |
| [`CONTENT.md`](CONTENT.md) | Условие включения оверлеев, пакетный find, кэш исходов |
| [`POPUP.md`](POPUP.md) | UI настроек и ключи `storage` |

## Соседние проекты

| Проект | Документация |
| --- | --- |
| Daemon | [`../../image-saver-daemon/docs/HTTP.md`](../../image-saver-daemon/docs/HTTP.md) — контракт `/client/v1` |
| GUI | [`../../image-saver-gui/docs/README.md`](../../image-saver-gui/docs/README.md) |

## См. также

- Корневой [`package.json`](../package.json) пакета плагина
- [`wxt.config.ts`](../wxt.config.ts) — манифест, permissions, `webExt.startUrls`
