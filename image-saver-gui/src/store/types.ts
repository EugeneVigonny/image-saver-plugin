export type Route = "main" | "gallery" | "logs";
export type Theme = "light" | "dark";
export type LogLevel = "error" | "warn" | "info" | "debug";
export type LogFilter = "all" | LogLevel;

/** Audience of HTTP API reflected in log messages (`/client/v1` vs `/gui/v1`). */
export type LogApiAudience = "client" | "gui" | "other";

export type LogApiFilter = Record<LogApiAudience, boolean>;

export type LogEvent = {
  id: number;
  ts: string;
  level: LogLevel;
  source: string;
  message: string;
};

export type StoredFileRecord = {
  id: number;
  name: string;
  extension: string;
  full_name: string;
  path: string;
  hash: string;
  created_at: string;
  updated_at: string;
};

export type PreviewStatus = "idle" | "loading" | "ready" | "error";

export type MainState = {
  online: boolean;
  version: string;
  protocol: number | null;
  latencyMs: number | null;
  saveDir: string | null;
  saveDirConfigured: boolean;
  filesCount: number | null;
  lastUpdate: string | null;
  stale: boolean;
};

export type GalleryState = {
  page: number;
  pageSize: number;
  rows: StoredFileRecord[];
  knownCount: number;
  pendingNewCount: number;
  notifyVisible: boolean;
  selectedId: number | null;
  previewOpen: boolean;
  previewStatus: PreviewStatus;
  previewUrl: string | null;
  previewSize: { width: number; height: number } | null;
  previewByteLength: number | null;
  previewError: string | null;
  previewRequestId: number;
  lastTableUpdate: string | null;
  loading: boolean;
  scrollTop: number;
};

export type LogsUiState = {
  filter: LogFilter;
  /** Which API audiences are visible. Default: client only. */
  apiFilter: LogApiFilter;
  autoScrollPaused: boolean;
  pendingWhilePaused: number;
  scrollOffset: number;
};
