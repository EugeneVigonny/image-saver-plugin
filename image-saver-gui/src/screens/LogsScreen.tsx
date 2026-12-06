import { useCallback, useEffect, useMemo, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useAppStore } from "@/store/appStore";
import { logApiAudience } from "@/store/logAudience";
import type { LogApiAudience, LogFilter } from "@/store/types";
import "./LogsScreen.css";

const API_FILTER_OPTIONS: { id: LogApiAudience; label: string }[] = [
  { id: "client", label: "API клиента" },
  { id: "gui", label: "API GUI" },
  { id: "other", label: "прочее" },
];

export function LogsScreen() {
  const route = useAppStore((s) => s.route);
  const logBuffer = useAppStore((s) => s.logBuffer);
  const errorCount = useAppStore((s) => s.errorCount);
  const warnCount = useAppStore((s) => s.warnCount);
  const sessionStartedAt = useAppStore((s) => s.sessionStartedAt);
  const logsUi = useAppStore((s) => s.logsUi);
  const setLogsUi = useAppStore((s) => s.setLogsUi);
  const setLogFilter = useAppStore((s) => s.setLogFilter);
  const parentRef = useRef<HTMLDivElement>(null);
  /** Ignore scroll events caused by programmatic stick-to-bottom. */
  const programmaticScrollRef = useRef(false);

  const filtered = useMemo(() => {
    return logBuffer.filter((e) => {
      if (logsUi.filter !== "all" && e.level !== logsUi.filter) return false;
      return logsUi.apiFilter[logApiAudience(e)];
    });
  }, [logBuffer, logsUi.filter, logsUi.apiFilter]);

  const toggleApiFilter = (id: LogApiAudience) => {
    setLogsUi({
      apiFilter: { ...logsUi.apiFilter, [id]: !logsUi.apiFilter[id] },
    });
  };

  const virtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 28,
    overscan: 12,
  });

  const scrollToBottom = useCallback(() => {
    if (filtered.length === 0) return;
    programmaticScrollRef.current = true;
    virtualizer.scrollToIndex(filtered.length - 1, { align: "end" });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        programmaticScrollRef.current = false;
      });
    });
  }, [filtered.length, virtualizer]);

  useEffect(() => {
    if (route !== "logs") return;
    if (logsUi.autoScrollPaused) return;
    scrollToBottom();
  }, [filtered.length, logsUi.autoScrollPaused, route, scrollToBottom]);

  const onScroll = () => {
    if (programmaticScrollRef.current) return;
    const el = parentRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    if (atBottom) {
      if (logsUi.autoScrollPaused) {
        setLogsUi({ autoScrollPaused: false, pendingWhilePaused: 0 });
      }
      return;
    }
    if (!logsUi.autoScrollPaused) {
      setLogsUi({ autoScrollPaused: true });
    }
  };

  const follow = () => {
    setLogsUi({ autoScrollPaused: false, pendingWhilePaused: 0 });
    scrollToBottom();
  };

  return (
    <div className="screen logs-screen" hidden={route !== "logs"}>
      <div className="logs-stats">
        <div className="logs-stats__row">
          <span>
            errors: <strong className="danger">{errorCount}</strong>
          </span>
          <span>warns: {warnCount}</span>
          <span className="mono muted">
            started: {new Date(sessionStartedAt).toLocaleString()}
          </span>
        </div>
        <div className="logs-stats__row">
          <label>
            level{" "}
            <select
              value={logsUi.filter}
              onChange={(e) => setLogFilter(e.target.value as LogFilter)}
            >
              <option value="all">all</option>
              <option value="error">error</option>
              <option value="warn">warn</option>
              <option value="info">info</option>
              <option value="debug">debug</option>
            </select>
          </label>
          <fieldset className="logs-api-filter">
            <legend>API</legend>
            {API_FILTER_OPTIONS.map((opt) => (
              <label key={opt.id} className="logs-api-filter__item">
                <input
                  type="checkbox"
                  checked={logsUi.apiFilter[opt.id]}
                  onChange={() => toggleApiFilter(opt.id)}
                />
                {opt.label}
              </label>
            ))}
          </fieldset>
          {logsUi.autoScrollPaused ? (
            <button type="button" className="btn" onClick={follow}>
              Следить
            </button>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={() => setLogsUi({ autoScrollPaused: true })}
            >
              Пауза
            </button>
          )}
          {logsUi.autoScrollPaused && logsUi.pendingWhilePaused > 0 ? (
            <button type="button" className="badge-new" onClick={follow}>
              +{logsUi.pendingWhilePaused} новых
            </button>
          ) : null}
          <span className="muted">Сессия GUI</span>
        </div>
      </div>

      <div className="logs-list" ref={parentRef} onScroll={onScroll}>
        {filtered.length === 0 ? (
          <p className="muted logs-empty">Событий пока нет</p>
        ) : (
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {virtualizer.getVirtualItems().map((item) => {
              const row = filtered[item.index];
              return (
                <div
                  key={row.id}
                  className={
                    row.level === "error"
                      ? "log-row log-row--error"
                      : row.level === "warn"
                        ? "log-row log-row--warn"
                        : "log-row"
                  }
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: `${item.size}px`,
                    transform: `translateY(${item.start}px)`,
                  }}
                >
                  <span className="mono">{row.ts}</span>{" "}
                  <span className="log-level">{row.level.toUpperCase()}</span>{" "}
                  <span className="muted">{row.source}</span> {row.message}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
