import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { readFile } from "@tauri-apps/plugin-fs";
import { api } from "@/api/http";
import { BlobUrlLru } from "@/lib/blobUrlLru";
import { useAppStore } from "@/store/appStore";
import type { StoredFileRecord } from "@/store/types";
import "./GalleryScreen.css";

const PREVIEWABLE_EXTS = new Set(["jpg", "jpeg", "png", "gif", "webp"]);
const HOVER_DELAY_MS = 400;
const HOVER_CACHE = new BlobUrlLru(50);
const HOVER_OFFSET = 14;
const HOVER_MAX_W = 660;
const HOVER_MAX_H = 540;
const DELETE_COOLDOWN_MS = 500;

type HoverTip = {
  rowId: number;
  url: string;
  x: number;
  y: number;
};

function mimeForExt(ext: string): string {
  const e = ext.toLowerCase();
  if (e === "jpg" || e === "jpeg") return "image/jpeg";
  if (e === "png") return "image/png";
  if (e === "gif") return "image/gif";
  if (e === "webp") return "image/webp";
  return "application/octet-stream";
}

function isPreviewable(ext: string): boolean {
  return PREVIEWABLE_EXTS.has(ext.toLowerCase());
}

function clampHoverPos(x: number, y: number): { x: number; y: number } {
  const maxX = window.innerWidth - HOVER_MAX_W - 8;
  const maxY = window.innerHeight - HOVER_MAX_H - 8;
  return {
    x: Math.max(8, Math.min(x + HOVER_OFFSET, maxX)),
    y: Math.max(8, Math.min(y + HOVER_OFFSET, maxY)),
  };
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

/** Human-readable size: КБ below 1 МБ, else МБ; ≤2 fraction digits. */
function formatByteLength(bytes: number): string {
  const useMb = bytes >= 1024 * 1024;
  const value = useMb ? bytes / (1024 * 1024) : bytes / 1024;
  const formatted = value.toLocaleString("ru-RU", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  });
  return `${formatted} ${useMb ? "МБ" : "КБ"}`;
}

function PaginationBar({ onRefresh }: { onRefresh: () => void }) {
  const gallery = useAppStore((s) => s.gallery);
  const setGallery = useAppStore((s) => s.setGallery);
  const totalPages = Math.max(
    1,
    Math.ceil((gallery.knownCount || 0) / gallery.pageSize) || 1,
  );

  const go = (page: number) => {
    const next = Math.min(Math.max(1, page), totalPages);
    if (next !== gallery.page) setGallery({ page: next });
  };

  return (
    <div className="pager">
      <div className="pager__inner">
        <label className="pager__size">
          <span className="pager__label">На странице</span>
          <select
            value={gallery.pageSize}
            onChange={(e) => {
              const pageSize = Number(e.target.value);
              setGallery({ pageSize, page: 1 });
            }}
          >
            {[25, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="pager__nav">
          <button
            type="button"
            className="pager__btn"
            onClick={() => go(1)}
            disabled={gallery.page <= 1}
            aria-label="Первая страница"
          >
            «
          </button>
          <button
            type="button"
            className="pager__btn"
            onClick={() => go(gallery.page - 1)}
            disabled={gallery.page <= 1}
            aria-label="Предыдущая страница"
          >
            ‹
          </button>
          <span className="mono pager__status">
            {gallery.page} / {totalPages}
          </span>
          <button
            type="button"
            className="pager__btn"
            onClick={() => go(gallery.page + 1)}
            disabled={gallery.page >= totalPages}
            aria-label="Следующая страница"
          >
            ›
          </button>
          <button
            type="button"
            className="pager__btn"
            onClick={() => go(totalPages)}
            disabled={gallery.page >= totalPages}
            aria-label="Последняя страница"
          >
            »
          </button>
          <input
            className="pager__jump mono"
            type="number"
            min={1}
            max={totalPages}
            value={gallery.page}
            onChange={(e) => go(Number(e.target.value) || 1)}
            aria-label="Номер страницы"
          />
        </div>
        <div className="pager__actions">
          <span className="muted mono pager__updated">
            {gallery.lastTableUpdate
              ? new Date(gallery.lastTableUpdate).toLocaleTimeString()
              : "—"}
          </span>
          <button type="button" className="btn pager__refresh" onClick={onRefresh}>
            Обновить
          </button>
        </div>
      </div>
    </div>
  );
}

export function GalleryScreen() {
  const route = useAppStore((s) => s.route);
  const gallery = useAppStore((s) => s.gallery);
  const setGallery = useAppStore((s) => s.setGallery);
  const setGalleryRows = useAppStore((s) => s.setGalleryRows);
  const closePreview = useAppStore((s) => s.closePreview);
  const openPreviewLoading = useAppStore((s) => s.openPreviewLoading);
  const setPreviewReady = useAppStore((s) => s.setPreviewReady);
  const setPreviewError = useAppStore((s) => s.setPreviewError);
  const pushLog = useAppStore((s) => s.pushLog);
  const loadSeq = useRef(0);
  const [menuRowId, setMenuRowId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [hoverTip, setHoverTip] = useState<HoverTip | null>(null);
  const [focusRowId, setFocusRowId] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const tableWrapRef = useRef<HTMLDivElement>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const hoverSeqRef = useRef(0);
  const cursorRef = useRef({ x: 0, y: 0 });
  const hoverRowIdRef = useRef<number | null>(null);
  const focusRowIdRef = useRef<number | null>(null);
  const deletingIdRef = useRef<number | null>(null);
  const deleteCooldownUntilRef = useRef(0);
  /** After page flip from preview arrows: open first/last row once that page is loaded. */
  const pendingPreviewPageNavRef = useRef<{
    edge: "first" | "last";
    page: number;
  } | null>(null);

  useEffect(() => {
    focusRowIdRef.current = focusRowId;
  }, [focusRowId]);

  useEffect(() => {
    deletingIdRef.current = deletingId;
  }, [deletingId]);

  const scrollFocusIntoView = useCallback((id: number) => {
    const el = tableWrapRef.current?.querySelector(
      `[data-row-id="${id}"]`,
    );
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: "nearest" });
    }
  }, []);

  const clearHoverTimer = useCallback(() => {
    if (hoverTimerRef.current != null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const hideHoverTip = useCallback(() => {
    clearHoverTimer();
    hoverSeqRef.current += 1;
    hoverRowIdRef.current = null;
    setHoverTip(null);
  }, [clearHoverTimer]);

  const loadTable = useCallback(
    async (opts?: { page?: number; pageSize?: number }) => {
      const state = useAppStore.getState().gallery;
      const page = opts?.page ?? state.page;
      const pageSize = opts?.pageSize ?? state.pageSize;
      const seq = ++loadSeq.current;
      setGallery({ loading: true });
      try {
        const [pageRes, info] = await Promise.all([
          api.imagesPage(page, pageSize),
          api.imagesInfo(),
        ]);
        if (seq !== loadSeq.current) return;
        // Do not write page/pageSize back — that used to trip a skip-flag and
        // force a second click before navigation applied.
        setGalleryRows(pageRes.result, info.count);
      } catch (error) {
        if (seq !== loadSeq.current) return;
        setGallery({ loading: false });
        const message = error instanceof Error ? error.message : String(error);
        pushLog("error", "gallery", `load failed: ${message}`);
      }
    },
    [pushLog, setGallery, setGalleryRows],
  );

  useEffect(() => {
    HOVER_CACHE.setCapacity(gallery.pageSize);
  }, [gallery.pageSize]);

  useEffect(() => {
    if (route !== "gallery") return;
    void loadTable({ page: gallery.page, pageSize: gallery.pageSize });
  }, [gallery.page, gallery.pageSize, route, loadTable]);

  useEffect(() => {
    const rows = gallery.rows;
    if (rows.length === 0) {
      setFocusRowId(null);
      return;
    }
    setFocusRowId((prev) =>
      prev != null && rows.some((r) => r.id === prev) ? prev : rows[0].id,
    );
  }, [gallery.rows]);

  useEffect(() => {
    const tick = async () => {
      try {
        const info = await api.imagesInfo();
        const { gallery: g } = useAppStore.getState();
        if (g.knownCount > 0 && info.count > g.knownCount) {
          setGallery({
            pendingNewCount: info.count - g.knownCount,
            notifyVisible: true,
          });
        } else if (g.knownCount === 0 && info.count > 0 && g.rows.length === 0) {
          // no table loaded yet — ignore notify
        } else if (info.count > g.knownCount) {
          setGallery({
            pendingNewCount: info.count - g.knownCount,
            notifyVisible: true,
          });
        }
      } catch {
        /* http logs */
      }
    };
    const id = window.setInterval(() => void tick(), 4000);
    return () => window.clearInterval(id);
  }, [setGallery]);

  useEffect(() => {
    if (menuRowId == null) return;
    hideHoverTip();
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (menuRef.current && target && menuRef.current.contains(target)) return;
      setMenuRowId(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuRowId(null);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuRowId, hideHoverTip]);

  useEffect(() => {
    if (gallery.previewOpen) hideHoverTip();
  }, [gallery.previewOpen, hideHoverTip]);

  useEffect(() => {
    const el = tableWrapRef.current;
    if (!el) return;
    const onScroll = () => hideHoverTip();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [hideHoverTip]);

  const selectedRow = gallery.rows.find((r) => r.id === gallery.selectedId);

  const showHoverForRow = useCallback(
    async (row: StoredFileRecord) => {
      if (!isPreviewable(row.extension)) return;
      const cached = HOVER_CACHE.get(row.id);
      if (cached) {
        const pos = clampHoverPos(cursorRef.current.x, cursorRef.current.y);
        setHoverTip({ rowId: row.id, url: cached, ...pos });
        return;
      }
      const seq = ++hoverSeqRef.current;
      try {
        const bytes = await readFile(row.path);
        if (seq !== hoverSeqRef.current || hoverRowIdRef.current !== row.id) {
          return;
        }
        const blob = new Blob([new Uint8Array(bytes)], {
          type: mimeForExt(row.extension),
        });
        const url = URL.createObjectURL(blob);
        HOVER_CACHE.set(row.id, url);
        const pos = clampHoverPos(cursorRef.current.x, cursorRef.current.y);
        setHoverTip({ rowId: row.id, url, ...pos });
      } catch {
        /* silent: hover tip is best-effort */
      }
    },
    [],
  );

  const onRowMouseEnter = (row: StoredFileRecord) => {
    if (gallery.previewOpen || menuRowId != null || deletingId != null) return;
    if (!isPreviewable(row.extension)) return;
    hoverRowIdRef.current = row.id;
    clearHoverTimer();
    hoverTimerRef.current = window.setTimeout(() => {
      void showHoverForRow(row);
    }, HOVER_DELAY_MS);
  };

  const onRowMouseMove = (e: ReactMouseEvent) => {
    cursorRef.current = { x: e.clientX, y: e.clientY };
    setHoverTip((prev) => {
      if (!prev) return prev;
      const pos = clampHoverPos(e.clientX, e.clientY);
      if (prev.x === pos.x && prev.y === pos.y) return prev;
      return { ...prev, ...pos };
    });
  };

  const onRowMouseLeave = () => {
    hideHoverTip();
  };

  const openPreview = useCallback(
    async (row: StoredFileRecord) => {
      setFocusRowId(row.id);
      hideHoverTip();
      const requestId = openPreviewLoading(row.id);
      if (!isPreviewable(row.extension)) {
        setPreviewError(requestId, `unsupported type: ${row.extension}`);
        pushLog("warn", "preview", `unsupported type ${row.full_name}`);
        return;
      }
      try {
        const bytes = await readFile(row.path);
        const blob = new Blob([new Uint8Array(bytes)], {
          type: mimeForExt(row.extension),
        });
        const bitmap = await createImageBitmap(blob);
        const size = { width: bitmap.width, height: bitmap.height };
        bitmap.close();
        const url = URL.createObjectURL(blob);
        setPreviewReady(requestId, url, { size, byteLength: blob.size });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setPreviewError(requestId, message);
        pushLog("error", "preview", `read failed ${row.full_name}: ${message}`);
      }
    },
    [
      hideHoverTip,
      openPreviewLoading,
      pushLog,
      setPreviewError,
      setPreviewReady,
    ],
  );

  const deleteRow = useCallback(
    async (row: StoredFileRecord, opts: { openNext: boolean }) => {
      if (deletingIdRef.current != null) return;
      setMenuRowId(null);
      hideHoverTip();

      const gBefore = useAppStore.getState().gallery;
      const deletedIdx = gBefore.rows.findIndex((r) => r.id === row.id);
      const pageBefore = gBefore.page;
      const pageSize = gBefore.pageSize;

      setDeletingId(row.id);
      try {
        await api.deleteImage(row.id);
        HOVER_CACHE.delete(row.id);
        pushLog("info", "gallery", `deleted ${row.full_name} (id=${row.id})`);

        if (!opts.openNext) {
          if (useAppStore.getState().gallery.selectedId === row.id) {
            closePreview();
          }
          await loadTable({ page: pageBefore, pageSize });
          deleteCooldownUntilRef.current = performance.now() + DELETE_COOLDOWN_MS;
          return;
        }

        deleteCooldownUntilRef.current = performance.now() + DELETE_COOLDOWN_MS;
        await loadTable({ page: pageBefore, pageSize });

        let { rows, page } = useAppStore.getState().gallery;
        if (rows.length === 0) {
          if (page > 1) {
            const prevPage = page - 1;
            setGallery({ page: prevPage });
            await loadTable({ page: prevPage, pageSize });
            rows = useAppStore.getState().gallery.rows;
            if (rows.length === 0) {
              closePreview();
              return;
            }
            await openPreview(rows[rows.length - 1]);
            return;
          }
          closePreview();
          return;
        }

        const nextIdx =
          deletedIdx < 0
            ? 0
            : Math.min(deletedIdx, rows.length - 1);
        await openPreview(rows[nextIdx]);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        pushLog("error", "gallery", `delete failed ${row.full_name}: ${message}`);
        setActionError(`Не удалось удалить «${row.full_name}»: ${message}`);
      } finally {
        setDeletingId(null);
      }
    },
    [
      hideHoverTip,
      closePreview,
      loadTable,
      openPreview,
      pushLog,
      setGallery,
    ],
  );

  useEffect(() => {
    if (!gallery.previewOpen) {
      pendingPreviewPageNavRef.current = null;
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;

      if (deletingIdRef.current != null) {
        if (
          e.key === "Delete" ||
          e.key === "Backspace" ||
          e.key === "ArrowLeft" ||
          e.key === "ArrowRight" ||
          e.key === "Enter" ||
          e.key === "Escape"
        ) {
          e.preventDefault();
        }
        return;
      }

      if (e.key === "Escape" || e.key === "Enter") {
        e.preventDefault();
        closePreview();
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        if (e.repeat) return;
        if (performance.now() < deleteCooldownUntilRef.current) return;
        const g = useAppStore.getState().gallery;
        const row = g.rows.find((r) => r.id === g.selectedId);
        if (row) void deleteRow(row, { openNext: true });
        return;
      }

      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const g = useAppStore.getState().gallery;
      if (g.loading || pendingPreviewPageNavRef.current != null) return;
      const { rows, selectedId, page, pageSize, knownCount } = g;
      const idx = rows.findIndex((r) => r.id === selectedId);
      if (idx < 0) return;
      const delta = e.key === "ArrowLeft" ? -1 : 1;
      const nextIdx = idx + delta;
      if (nextIdx >= 0 && nextIdx < rows.length) {
        void openPreview(rows[nextIdx]);
        return;
      }
      const totalPages = Math.max(1, Math.ceil((knownCount || 0) / pageSize) || 1);
      if (delta === 1) {
        if (page >= totalPages) return;
        const nextPage = page + 1;
        pendingPreviewPageNavRef.current = { edge: "first", page: nextPage };
        // loading:true immediately so we don't open rows[0] from the old page
        if (g.previewUrl) URL.revokeObjectURL(g.previewUrl);
        setGallery({
          page: nextPage,
          loading: true,
          previewStatus: "loading",
          previewUrl: null,
          previewSize: null,
          previewByteLength: null,
          previewError: null,
        });
        return;
      }
      if (page <= 1) return;
      const prevPage = page - 1;
      pendingPreviewPageNavRef.current = { edge: "last", page: prevPage };
      if (g.previewUrl) URL.revokeObjectURL(g.previewUrl);
      setGallery({
        page: prevPage,
        loading: true,
        previewStatus: "loading",
        previewUrl: null,
        previewSize: null,
        previewByteLength: null,
        previewError: null,
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [gallery.previewOpen, closePreview, openPreview, deleteRow, setGallery]);

  useEffect(() => {
    const intent = pendingPreviewPageNavRef.current;
    if (!intent || !gallery.previewOpen || gallery.loading) return;
    if (gallery.page !== intent.page) return;
    if (gallery.rows.length === 0) {
      pendingPreviewPageNavRef.current = null;
      return;
    }
    pendingPreviewPageNavRef.current = null;
    const row =
      intent.edge === "first"
        ? gallery.rows[0]
        : gallery.rows[gallery.rows.length - 1];
    void openPreview(row);
  }, [
    gallery.rows,
    gallery.loading,
    gallery.previewOpen,
    gallery.page,
    openPreview,
  ]);

  useEffect(() => {
    if (route !== "gallery" || gallery.previewOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;
      if (menuRowId != null) return;
      const rows = useAppStore.getState().gallery.rows;
      if (rows.length === 0) return;

      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "Home" ||
        e.key === "End"
      ) {
        e.preventDefault();
        hideHoverTip();
        const idx = rows.findIndex((r) => r.id === focusRowIdRef.current);
        let nextIdx = idx < 0 ? 0 : idx;
        if (e.key === "ArrowDown") {
          nextIdx = Math.min(rows.length - 1, (idx < 0 ? -1 : idx) + 1);
        } else if (e.key === "ArrowUp") {
          nextIdx = Math.max(0, idx < 0 ? 0 : idx - 1);
        } else if (e.key === "Home") {
          nextIdx = 0;
        } else {
          nextIdx = rows.length - 1;
        }
        const id = rows[nextIdx].id;
        setFocusRowId(id);
        requestAnimationFrame(() => scrollFocusIntoView(id));
        return;
      }

      if (e.key === "Enter") {
        e.preventDefault();
        const id = focusRowIdRef.current;
        const row = id != null ? rows.find((r) => r.id === id) : undefined;
        if (row) void openPreview(row);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    route,
    gallery.previewOpen,
    menuRowId,
    hideHoverTip,
    openPreview,
    scrollFocusIntoView,
  ]);

  const refreshCurrent = () => {
    void loadTable();
  };

  const refreshFromNotify = () => {
    if (gallery.page === 1) {
      void loadTable({ page: 1, pageSize: gallery.pageSize });
      return;
    }
    setGallery({ page: 1 });
  };

  return (
    <div className="screen gallery-screen" hidden={route !== "gallery"}>
      <PaginationBar onRefresh={refreshCurrent} />
      <div className="gallery-body">
        <div className="gallery-table-wrap" ref={tableWrapRef}>
          {gallery.loading ? <div className="muted">Загрузка…</div> : null}
          <table className="gallery-table">
            <thead>
              <tr>
                <th className="col-num">#</th>
                <th className="col-id">ID</th>
                <th className="col-name">Имя</th>
                <th className="col-ext">Тип</th>
                <th className="col-created">Создано</th>
                <th className="col-path">Путь</th>
                <th className="col-menu" aria-label="Меню" />
              </tr>
            </thead>
            <tbody>
              {gallery.rows.length === 0 && !gallery.loading ? (
                <tr>
                  <td colSpan={7} className="muted">
                    Нет записей
                  </td>
                </tr>
              ) : (
                gallery.rows.map((row, index) => (
                  <tr
                    key={row.id}
                    data-row-id={row.id}
                    className={[
                      gallery.selectedId === row.id ? "row--selected" : "",
                      focusRowId === row.id ? "row--focused" : "",
                    ]
                      .filter(Boolean)
                      .join(" ") || undefined}
                    onClick={() => void openPreview(row)}
                    onMouseEnter={() => onRowMouseEnter(row)}
                    onMouseMove={onRowMouseMove}
                    onMouseLeave={onRowMouseLeave}
                  >
                    <td className="mono col-num">{index + 1}</td>
                    <td className="mono col-id">{row.id}</td>
                    <td className="col-name" title={row.full_name}>
                      {row.full_name}
                    </td>
                    <td className="col-ext">
                      <span className="ext">{row.extension}</span>
                    </td>
                    <td className="mono col-created">{row.created_at}</td>
                    <td className="mono path-cell" title={row.path}>
                      {row.path}
                    </td>
                    <td className="col-menu">
                      {deletingId === row.id ? (
                        <span
                          className="row-menu__spinner"
                          aria-label="Удаление…"
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        <div
                          className="row-menu"
                          ref={menuRowId === row.id ? menuRef : undefined}
                        >
                          <button
                            type="button"
                            className="row-menu__btn"
                            aria-label="Меню строки"
                            aria-expanded={menuRowId === row.id}
                            disabled={deletingId != null}
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuRowId((prev) =>
                                prev === row.id ? null : row.id,
                              );
                            }}
                          >
                            ⋮
                          </button>
                          {menuRowId === row.id ? (
                            <div
                              className="row-menu__dropdown"
                              role="menu"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                className="row-menu__item row-menu__item--danger"
                                role="menuitem"
                                onClick={() =>
                                  void deleteRow(row, { openNext: false })
                                }
                            >
                              Удалить
                            </button>
                            </div>
                          ) : null}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {gallery.notifyVisible && gallery.pendingNewCount > 0 ? (
          <aside className="gallery-notify">
            <p>
              Добавлено {gallery.pendingNewCount} новых изображений. Обновите
              таблицу.
            </p>
            <button type="button" className="btn" onClick={refreshFromNotify}>
              Обновить
            </button>
          </aside>
        ) : null}
        {actionError ? (
          <aside
            className={
              gallery.notifyVisible && gallery.pendingNewCount > 0
                ? "gallery-notify gallery-notify--error gallery-notify--below"
                : "gallery-notify gallery-notify--error"
            }
            role="alert"
          >
            <p>{actionError}</p>
            <button
              type="button"
              className="btn"
              onClick={() => setActionError(null)}
            >
              Закрыть
            </button>
          </aside>
        ) : null}
      </div>
      <PaginationBar onRefresh={refreshCurrent} />

      {hoverTip ? (
        <div
          className="hover-tip"
          style={{ left: hoverTip.x, top: hoverTip.y }}
          aria-hidden
        >
          <img src={hoverTip.url} alt="" />
        </div>
      ) : null}

      {gallery.previewOpen ? (
        <div
          className="preview-overlay"
          onClick={() => closePreview()}
          role="presentation"
        >
          <div className="preview-modal" role="dialog" aria-modal="true">
            {gallery.previewStatus === "loading" ? (
              <p className="muted">Загрузка…</p>
            ) : null}
            {gallery.previewStatus === "error" ? (
              <p className="danger">{gallery.previewError}</p>
            ) : null}
            {gallery.previewStatus === "ready" && gallery.previewUrl ? (
              <img src={gallery.previewUrl} alt="" />
            ) : null}
            <div className="preview-caption muted mono" title={selectedRow?.path}>
              <span className="preview-caption__size">
                {gallery.previewByteLength != null
                  ? formatByteLength(gallery.previewByteLength)
                  : ""}
              </span>
              <span className="preview-caption__name">
                {deletingId != null && deletingId === gallery.selectedId ? (
                  <span
                    className="preview-caption__spinner"
                    aria-label="Удаление…"
                  />
                ) : null}
                <span className="preview-caption__name-text">
                  {selectedRow?.full_name ??
                    (gallery.selectedId != null
                      ? `id=${gallery.selectedId}`
                      : "")}
                </span>
              </span>
              <span className="preview-caption__dims">
                {gallery.previewSize
                  ? `${gallery.previewSize.width}×${gallery.previewSize.height}`
                  : ""}
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
