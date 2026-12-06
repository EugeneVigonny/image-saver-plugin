import { useAppStore } from "@/store/appStore";

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { daemonBaseUrl, pushLog } = useAppStore.getState();
  const method = (options.method ?? "GET").toUpperCase();
  const url = `${daemonBaseUrl.replace(/\/$/, "")}${path}`;
  const started = performance.now();

  try {
    const response = await fetch(url, {
      method,
      headers:
        options.body !== undefined
          ? { "content-type": "application/json" }
          : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
    const latency = Math.round(performance.now() - started);
    const text = await response.text();
    let json: unknown = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        pushLog(
          "error",
          "http",
          `${method} ${path} → invalid JSON (${response.status}) ${latency}ms`,
        );
        throw new ApiError("invalid JSON", response.status);
      }
    }

    if (!response.ok) {
      const code =
        json &&
        typeof json === "object" &&
        "code" in json &&
        typeof (json as { code: unknown }).code === "string"
          ? (json as { code: string }).code
          : undefined;
      const errMsg =
        json &&
        typeof json === "object" &&
        "error" in json &&
        typeof (json as { error: unknown }).error === "string"
          ? (json as { error: string }).error
          : response.statusText;
      // Expected GUI poll states (e.g. save-directory not set yet) must not inflate errorCount.
      const level = code === "E_NOT_CONFIGURED" ? "info" : "error";
      pushLog(
        level,
        "http",
        `${method} ${path} → ${response.status}${code ? ` ${code}` : ""} ${latency}ms`,
      );
      throw new ApiError(errMsg || `HTTP ${response.status}`, response.status, code);
    }

    pushLog("info", "http", `${method} ${path} → ${response.status} ${latency}ms`);
    return json as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const latency = Math.round(performance.now() - started);
    const message = error instanceof Error ? error.message : String(error);
    pushLog("error", "http", `${method} ${path} → network error: ${message} ${latency}ms`);
    throw error;
  }
}

export type HealthResponse = {
  ok: boolean;
  version: string;
  protocol: number;
};

export type SaveDirectoryResponse = {
  ok: boolean;
  path: string;
};

export type ImagesInfoResponse = {
  ok: boolean;
  count: number;
};

export type ImagesPageResponse = {
  ok: boolean;
  page: number;
  page_size: number;
  result: import("@/store/types").StoredFileRecord[];
};

export type DeleteImageResponse = {
  ok: boolean;
  deleted_id: number;
};

export const api = {
  health: (signal?: AbortSignal) =>
    request<HealthResponse>("/gui/v1/health", { signal }),
  saveDirectory: (signal?: AbortSignal) =>
    request<SaveDirectoryResponse>("/gui/v1/save-directory", { signal }),
  imagesInfo: (signal?: AbortSignal) =>
    request<ImagesInfoResponse>("/gui/v1/images/info", { signal }),
  imagesPage: (page: number, pageSize: number, signal?: AbortSignal) =>
    request<ImagesPageResponse>(
      `/gui/v1/images?page=${page}&page_size=${pageSize}`,
      { signal },
    ),
  deleteImage: (id: number, signal?: AbortSignal) =>
    request<DeleteImageResponse>(`/gui/v1/images/${id}`, {
      method: "DELETE",
      signal,
    }),
};

export async function timedHealth(): Promise<{
  data: HealthResponse;
  latencyMs: number;
}> {
  const started = performance.now();
  // health is logged inside request; measure around it
  const data = await api.health();
  return { data, latencyMs: Math.round(performance.now() - started) };
}
