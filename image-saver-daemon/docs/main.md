# Точка входа

Документ описывает bootstrap демона: публичный API библиотеки (`src/lib.rs`) и тонкий CLI (`src/main.rs`).

## Назначение

- `lib.rs` — `start_daemon` / `DaemonHandle::shutdown`: пул SQLite, миграции, CORS, bind, фоновый `axum::serve`.
- `main.rs` — CLI: `load_env` → `init_tracing` → `start_daemon(DaemonConfig::default())` → ожидание Ctrl+C → `shutdown`.
- Tauri host (`image-saver-gui`) вызывает тот же `start_daemon` с БД в `<repo>/database/`.

## Порядок запуска (библиотека)

1. Подключить SQLite по `DaemonConfig.database_url`, включить WAL и `busy_timeout`, применить миграции.
2. Передать пул в `infrastructure::sqlite_files::set_pool`.
3. Создать `AppState` с пустым `save_directory`.
4. Собрать router, наложить CORS (`Any` для origin, methods, headers).
5. Привязать TCP-слушатель к адресу из `DaemonConfig.base_url`.
6. Собрать router: nest `/client/v1`, `/gui/v1`, legacy `/v1` (alias client).
7. Запустить `axum::serve` в задаче Tokio с graceful shutdown по oneshot.

## Параметры

| Параметр | Описание | Значение по умолчанию |
|----------|----------|------------------------|
| `DAEMON_BASE_URL` / `base_url` | Базовый URL bind-адреса | `http://127.0.0.1:8765` |
| `DATABASE_URL` / `database_url` | URL SQLite для sqlx | `sqlite:<repo>/database/image-saver-daemon.db` |
| `RUST_LOG` | Фильтр `EnvFilter` | `image_saver_daemon=info,tower_http=info` |

## Ограничения

- Хост в base URL должен быть IP loopback.
- URL обязан содержать хост и порт.
- Пул SQLite создаётся с `max_connections = 1`.
- `set_pool` — once per process; повторный старт в том же процессе не поддерживается.
- При ошибке конфигурации возвращается `std::io::ErrorKind::InvalidInput`.

## Связанные документы

- [Запуск](run.md)
- [SQLite-хранилище](infrastructure/sqlite_files.md)
- [Маршруты](interface/http/routes.md)
- [Миграции](migrations.md)
