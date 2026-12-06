import { create } from "zustand";
import type {
  GalleryState,
  LogEvent,
  LogFilter,
  LogLevel,
  LogsUiState,
  MainState,
  Route,
  Theme,
  StoredFileRecord,
  PreviewStatus,
} from "./types";

const THEME_KEY = "image-saver-theme";
const LOG_CAP = 10_000;

function loadTheme(): Theme {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    /* ignore */
  }
  return "dark";
}

function applyTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
}

const initialTheme = loadTheme();
applyTheme(initialTheme);

const initialMain: MainState = {
  online: false,
  version: "",
  protocol: null,
  latencyMs: null,
  saveDir: null,
  saveDirConfigured: false,
  filesCount: null,
  lastUpdate: null,
  stale: false,
};

const initialGallery: GalleryState = {
  page: 1,
  pageSize: 50,
  rows: [],
  knownCount: 0,
  pendingNewCount: 0,
  notifyVisible: false,
  selectedId: null,
  previewOpen: false,
  previewStatus: "idle",
  previewUrl: null,
  previewSize: null,
  previewByteLength: null,
  previewError: null,
  previewRequestId: 0,
  lastTableUpdate: null,
  loading: false,
  scrollTop: 0,
};

const initialLogsUi: LogsUiState = {
  filter: "all",
  apiFilter: { client: true, gui: false, other: false },
  autoScrollPaused: false,
  pendingWhilePaused: 0,
  scrollOffset: 0,
};

type AppStore = {
  route: Route;
  theme: Theme;
  daemonBaseUrl: string;
  sessionStartedAt: string;
  logBuffer: LogEvent[];
  errorCount: number;
  warnCount: number;
  nextLogId: number;
  main: MainState;
  gallery: GalleryState;
  logsUi: LogsUiState;
  setRoute: (route: Route) => void;
  setTheme: (theme: Theme) => void;
  pushLog: (level: LogLevel, source: string, message: string) => void;
  setMain: (patch: Partial<MainState>) => void;
  setGallery: (patch: Partial<GalleryState>) => void;
  setLogsUi: (patch: Partial<LogsUiState>) => void;
  setGalleryRows: (rows: StoredFileRecord[], knownCount: number) => void;
  closePreview: () => void;
  openPreviewLoading: (id: number) => number;
  setPreviewReady: (
    requestId: number,
    url: string,
    meta?: {
      size?: { width: number; height: number } | null;
      byteLength?: number | null;
    },
  ) => void;
  setPreviewError: (requestId: number, message: string) => void;
  setLogFilter: (filter: LogFilter) => void;
};

function nowIso(): string {
  return new Date().toISOString();
}

function formatTs(d = new Date()): string {
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
}

export const useAppStore = create<AppStore>((set, get) => ({
  route: "main",
  theme: initialTheme,
  daemonBaseUrl: "http://127.0.0.1:8765",
  sessionStartedAt: nowIso(),
  logBuffer: [],
  errorCount: 0,
  warnCount: 0,
  nextLogId: 1,
  main: initialMain,
  gallery: initialGallery,
  logsUi: initialLogsUi,

  setRoute: (route) => {
    const { gallery } = get();
    if (route !== "gallery" && gallery.previewOpen) {
      if (gallery.previewUrl) URL.revokeObjectURL(gallery.previewUrl);
      set({
        route,
        gallery: {
          ...gallery,
          previewOpen: false,
          previewStatus: "idle",
          previewUrl: null,
          previewSize: null,
          previewByteLength: null,
          previewError: null,
          selectedId: null,
        },
      });
      return;
    }
    set({ route });
  },

  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
  },

  pushLog: (level, source, message) => {
    set((state) => {
      const event: LogEvent = {
        id: state.nextLogId,
        ts: formatTs(),
        level,
        source,
        message,
      };
      const buffer = [...state.logBuffer, event];
      while (buffer.length > LOG_CAP) buffer.shift();
      let { errorCount, warnCount } = state;
      if (level === "error") errorCount += 1;
      if (level === "warn") warnCount += 1;
      const logsUi = { ...state.logsUi };
      if (logsUi.autoScrollPaused) {
        logsUi.pendingWhilePaused += 1;
      }
      return {
        logBuffer: buffer,
        nextLogId: state.nextLogId + 1,
        errorCount,
        warnCount,
        logsUi,
      };
    });
  },

  setMain: (patch) => set((s) => ({ main: { ...s.main, ...patch } })),

  setGallery: (patch) => set((s) => ({ gallery: { ...s.gallery, ...patch } })),

  setLogsUi: (patch) => set((s) => ({ logsUi: { ...s.logsUi, ...patch } })),

  setGalleryRows: (rows, knownCount) =>
    set((s) => ({
      gallery: {
        ...s.gallery,
        rows,
        knownCount,
        pendingNewCount: 0,
        notifyVisible: false,
        lastTableUpdate: nowIso(),
        loading: false,
      },
    })),

  closePreview: () => {
    const { gallery } = get();
    if (gallery.previewUrl) URL.revokeObjectURL(gallery.previewUrl);
    set({
      gallery: {
        ...gallery,
        previewOpen: false,
        previewStatus: "idle" as PreviewStatus,
        previewUrl: null,
        previewSize: null,
        previewByteLength: null,
        previewError: null,
        selectedId: null,
      },
    });
  },

  openPreviewLoading: (id) => {
    const requestId = get().gallery.previewRequestId + 1;
    const { gallery } = get();
    if (gallery.previewUrl) URL.revokeObjectURL(gallery.previewUrl);
    set({
      gallery: {
        ...gallery,
        selectedId: id,
        previewOpen: true,
        previewStatus: "loading",
        previewUrl: null,
        previewSize: null,
        previewByteLength: null,
        previewError: null,
        previewRequestId: requestId,
      },
    });
    return requestId;
  },

  setPreviewReady: (requestId, url, meta = {}) => {
    const { gallery } = get();
    if (requestId !== gallery.previewRequestId) {
      URL.revokeObjectURL(url);
      return;
    }
    if (gallery.previewUrl) URL.revokeObjectURL(gallery.previewUrl);
    set({
      gallery: {
        ...gallery,
        previewStatus: "ready",
        previewUrl: url,
        previewSize: meta.size ?? null,
        previewByteLength: meta.byteLength ?? null,
        previewError: null,
      },
    });
  },

  setPreviewError: (requestId, message) => {
    const { gallery } = get();
    if (requestId !== gallery.previewRequestId) return;
    set({
      gallery: {
        ...gallery,
        previewStatus: "error",
        previewError: message,
        previewUrl: null,
        previewSize: null,
        previewByteLength: null,
      },
    });
  },

  setLogFilter: (filter) =>
    set((s) => ({ logsUi: { ...s.logsUi, filter } })),
}));

export { LOG_CAP, formatTs };
