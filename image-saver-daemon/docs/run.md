# Запуск image-saver-daemon

Документ описывает подготовку окружения, запуск и проверку работоспособности локального HTTP-демона.

## Назначение

Инструкция предназначена для разработчиков, запускающих **standalone** CLI-демон из исходников в каталоге `image-saver-daemon` (headless, CI, отладка API без GUI).

Продуктовый сценарий для пользователя — монолит `image-saver-gui`: один `.exe` поднимает React UI и встроенный Axum API на `127.0.0.1:8765` в том же процессе. Отдельный `cargo run` демона для GUI не требуется; см. [README GUI](../../image-saver-gui/README.md).

## Требования

- ОС Windows, Linux или macOS
- Установленный [Rust](https://rustup.rs/) (edition `2024` в `Cargo.toml`; требуется актуальный стабильный toolchain)
- Доступ к сети при первой сборке зависимостей Cargo
- Свободный TCP-порт на loopback (по умолчанию `8765`)

## Подготовка

1. Перейдите в каталог проекта:

```powershell
cd c:\Users\eugen\Work\image-saver-plugin\image-saver-daemon
```

2. При отсутствии файла `.env` создайте его из примера:

```powershell
Copy-Item .env.example .env
```

3. При необходимости отредактируйте `.env` (см. раздел «Параметры»).

## Порядок запуска

### Режим разработки

1. Выполните:

```powershell
cargo run
```

2. Дождитесь сообщений в журнале:

- `image-saver-daemon started`
- URL Swagger и OpenAPI

3. Оставьте процесс активным. Остановка — `Ctrl+C` (graceful shutdown).

### Сборка и запуск бинарника

1. Соберите release:

```powershell
cargo build --release
```

2. Запустите:

```powershell
.\target\release\image-saver-daemon.exe
```

На Linux/macOS:

```bash
./target/release/image-saver-daemon
```

По умолчанию БД и бэкапы — в `<repo>/database/` (не зависят от cwd). Override — через `DATABASE_URL`.

## Параметры

Задаются переменными окружения или файлом `.env` в каталоге запуска.

| Параметр | Описание | Значение по умолчанию |
|----------|----------|------------------------|
| `DAEMON_BASE_URL` | URL bind-адреса (только IP loopback) | `http://127.0.0.1:8765` |
| `DATABASE_URL` | URL SQLite | `sqlite:<repo>/database/image-saver-daemon.db` |
| `RUST_LOG` | Фильтр `tracing` | `image_saver_daemon=info,tower_http=info` |

Пример `.env`:

```env
DAEMON_BASE_URL=http://127.0.0.1:8765
# DATABASE_URL=sqlite:C:/Users/eugen/Work/image-saver-plugin/database/image-saver-daemon.db
RUST_LOG=image_saver_daemon=debug,tower_http=info
```

## Проверка работоспособности

1. Откройте health:

```powershell
Invoke-RestMethod http://127.0.0.1:8765/client/v1/health
# GUI API:
Invoke-RestMethod http://127.0.0.1:8765/gui/v1/health
# Legacy alias (deprecated):
# Invoke-RestMethod http://127.0.0.1:8765/v1/health
```

Ожидаемый ответ содержит `ok: true`, `protocol: 1` и поле `version`.

2. Откройте Swagger UI в браузере: `http://127.0.0.1:8765/swagger-ui/`

3. Схема OpenAPI: `http://127.0.0.1:8765/api-doc/openapi.json`

4. Перед сохранением изображений задайте каталог:

```powershell
Invoke-RestMethod -Method Put -Uri http://127.0.0.1:8765/client/v1/save-directory `
  -ContentType application/json `
  -Body '{"path":"C:/Users/eugen/Pictures"}'
```

Путь должен быть абсолютным и доступным для записи.

## Тесты

Выполните из каталога проекта:

```powershell
cargo test
```

## Типовые ошибки

| Симптом | Действие |
|---------|----------|
| `DAEMON_BASE_URL must use loopback address` | Укажите IP `127.0.0.1` или `::1`, не внешний хост |
| `invalid DAEMON_BASE_URL` / нет порта | Задайте полный URL с портом, например `http://127.0.0.1:8765` |
| Порт занят | Смените порт в `DAEMON_BASE_URL` или завершите процесс на порту |
| Ошибка checksum миграций | Не изменяйте уже применённые файлы в `migrations/`; восстановите БД из `database/backups/` при необходимости |
| `save directory is not configured` | Выполните `PUT /client/v1/save-directory` до загрузки файлов |

## Ограничения

- Bind разрешён только на loopback.
- Каталог сохранения хранится в памяти процесса и сбрасывается после перезапуска.
- Дефолтный путь БД фиксирован относительно корня репозитория (`database/`); относительный `DATABASE_URL` по-прежнему зависит от cwd процесса.
- Префикс `/v1` deprecated: используйте `/client/v1` (расширение) или `/gui/v1` (GUI).

## Библиотечный API

Логика демона экспортируется из crate `image-saver-daemon` (`start_daemon` / `DaemonHandle::shutdown`). CLI `main` и Tauri host используют один API и один дефолт БД: `database/image-saver-daemon.db`.

## Связанные документы

- [Структура проекта](architecture.md)
- [Точка входа](main.md)
- [База данных](database.md)
- [HTTP-интерфейс](interface/http/README.md)
- [README GUI](../../image-saver-gui/README.md)
