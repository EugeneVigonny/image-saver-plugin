import { useEffect } from "react";
import { ApiError, api } from "@/api/http";
import { useAppStore } from "@/store/appStore";
import "./MainScreen.css";

export function MainScreen() {
  const route = useAppStore((s) => s.route);
  const active = route === "main";
  const main = useAppStore((s) => s.main);
  const daemonBaseUrl = useAppStore((s) => s.daemonBaseUrl);
  const sessionStartedAt = useAppStore((s) => s.sessionStartedAt);
  const errorCount = useAppStore((s) => s.errorCount);
  const setMain = useAppStore((s) => s.setMain);
  const setRoute = useAppStore((s) => s.setRoute);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const tick = async () => {
      const started = performance.now();
      try {
        const health = await api.health();
        if (cancelled) return;
        const latencyMs = Math.round(performance.now() - started);
        setMain({
          online: health.ok,
          version: health.version,
          protocol: health.protocol,
          latencyMs,
          stale: false,
        });
      } catch {
        if (cancelled) return;
        setMain({
          online: false,
          latencyMs: null,
          stale: true,
          lastUpdate: new Date().toISOString(),
        });
        return;
      }

      let saveDir: string | null = null;
      let saveDirConfigured = false;
      try {
        const dir = await api.saveDirectory();
        if (cancelled) return;
        saveDir = dir.path;
        saveDirConfigured = true;
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && error.code === "E_NOT_CONFIGURED") {
          saveDirConfigured = false;
          saveDir = null;
        }
      }

      let filesCount: number | null = null;
      try {
        const info = await api.imagesInfo();
        if (cancelled) return;
        filesCount = info.count;
      } catch {
        if (cancelled) return;
      }

      setMain({
        saveDir,
        saveDirConfigured,
        filesCount,
        lastUpdate: new Date().toISOString(),
      });
    };

    void tick();
    const id = window.setInterval(() => void tick(), 2000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [active, setMain]);

  return (
    <div className="screen main-screen" hidden={!active}>
      <div className="main-screen__meta">
        last update:{" "}
        <span className="mono">
          {main.lastUpdate ? new Date(main.lastUpdate).toLocaleString() : "—"}
        </span>
        {main.stale ? <span className="badge badge--warn"> stale</span> : null}
      </div>

      <section className="card">
        <h2>Связь с демоном</h2>
        <p>
          <span
            className={
              main.online ? "status status--ok" : "status status--err"
            }
          >
            {main.online ? "Online" : "Offline"}
          </span>
          {main.latencyMs !== null ? (
            <span className="mono"> · {main.latencyMs} ms</span>
          ) : null}
        </p>
        <dl className="kv">
          <dt>version</dt>
          <dd className="mono">{main.version || "—"}</dd>
          <dt>protocol</dt>
          <dd className="mono">{main.protocol ?? "—"}</dd>
          <dt>base URL</dt>
          <dd className="mono">{daemonBaseUrl}</dd>
        </dl>
      </section>

      <section className="card">
        <h2>Каталог сохранения</h2>
        {main.saveDirConfigured && main.saveDir ? (
          <p className="mono path">{main.saveDir}</p>
        ) : (
          <p className="warn">не настроен</p>
        )}
        <p className="muted">Каталог задаёт клиент (расширение). GUI только отображает.</p>
      </section>

      <section className="card">
        <h2>База данных</h2>
        <p className="stat">{main.filesCount ?? "—"}</p>
        <p className="muted">записей в таблице files</p>
      </section>

      <section className="card">
        <h2>Сессия GUI</h2>
        <dl className="kv">
          <dt>started</dt>
          <dd className="mono">{new Date(sessionStartedAt).toLocaleString()}</dd>
          <dt>errors</dt>
          <dd className="stat-inline danger">{errorCount}</dd>
        </dl>
        <button type="button" className="btn" onClick={() => setRoute("logs")}>
          Открыть логи
        </button>
      </section>
    </div>
  );
}
