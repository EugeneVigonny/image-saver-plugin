import plus_icon_url from "../../assets/content/plus-svgrepo-com.svg?url";
import ok_icon_url from "../../assets/content/ok-svgrepo-com.svg?url";
import spinner_icon_url from "../../assets/content/spinner-svgrepo-com.svg?url";
import error_icon_url from "../../assets/content/error-svgrepo-com.svg?url";
import { suggested_name_from_image_url } from "../shared/naming";
import {
  daemon_image_exists,
  daemon_save_image_from_url
} from "../shared/daemon_client";
import { create_logger } from "../shared/logger";
import { IMAGE_SAVER_ROOT_ATTR } from "./constants";
import { make_job_dedup_key } from "../shared/job_dedup_key";
import { extract_gallery_stem_from_url } from "./extract_gallery_stem";
import { find_batch_queue } from "./find_batch_queue";
import { resolve_image_url_from_element } from "./resolve_image_url";
import type { OutcomeCacheRegistry } from "./outcome_cache";
import type { SaveImageOptions } from "../shared/daemon_client";

const log = create_logger("content");
const daemon_max_long_edge_key = "daemon_max_long_edge";
const daemon_quality_key = "daemon_quality";
const default_max_long_edge = 1920;
const default_quality = 85;

type OverlayVisual = "idle" | "saving" | "saved" | "error" | "hidden";

export type OverlayDeps = Readonly<{
  outcome_cache: OutcomeCacheRegistry;
  in_flight: Set<string>;
}>;

function error_to_text(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const row = error as { message?: unknown; code?: unknown };
    const message = typeof row.message === "string" ? row.message : "Unknown error";
    const code = typeof row.code === "string" ? row.code : "";
    return code.length > 0 ? `${message} (${code})` : message;
  }
  return error instanceof Error ? error.message : String(error);
}

function normalize_max_long_edge(input: unknown): number {
  if (typeof input !== "number" || !Number.isFinite(input)) {
    return default_max_long_edge;
  }
  return Math.min(8192, Math.max(1, Math.round(input)));
}

function normalize_quality(input: unknown): number {
  if (typeof input !== "number" || !Number.isFinite(input)) {
    return default_quality;
  }
  return Math.min(100, Math.max(1, Math.round(input)));
}

async function load_save_image_options(): Promise<SaveImageOptions> {
  const bag = await browser.storage.local.get([daemon_max_long_edge_key, daemon_quality_key]);
  return {
    max_long_edge: normalize_max_long_edge(bag[daemon_max_long_edge_key]),
    quality: normalize_quality(bag[daemon_quality_key])
  };
}

function unwrap_target_image(img: HTMLImageElement): void {
  const wrap = img.closest(`[${IMAGE_SAVER_ROOT_ATTR}]`);
  if (!(wrap instanceof HTMLElement)) {
    return;
  }
  const wrapped_node = wrap.firstElementChild;
  if (wrapped_node === null) {
    wrap.remove();
    img.classList.remove("image-saver-plugin__target");
    return;
  }
  const parent = wrap.parentNode;
  if (parent === null) {
    return;
  }
  parent.insertBefore(wrapped_node, wrap);
  wrap.remove();
  img.classList.remove("image-saver-plugin__target");
}

function ensure_wrap(img: HTMLImageElement): HTMLElement | null {
  const target: HTMLElement =
    img.parentElement instanceof HTMLPictureElement ? img.parentElement : img;

  const existing = target.parentElement;
  if (existing !== null && existing.getAttribute(IMAGE_SAVER_ROOT_ATTR) !== null) {
    return existing;
  }
  const parent = target.parentNode;
  if (parent === null) {
    return null;
  }
  const wrap = document.createElement("span");
  wrap.setAttribute(IMAGE_SAVER_ROOT_ATTR, "");
  wrap.className = "image-saver-plugin__wrap";
  img.classList.add("image-saver-plugin__target");
  parent.insertBefore(wrap, target);
  wrap.appendChild(target);
  return wrap;
}

function create_icon_layer(src: string, alt: string, extra_class?: string): HTMLImageElement {
  const el = document.createElement("img");
  el.className =
    "image-saver-plugin__icon-layer" + (extra_class !== undefined ? ` ${extra_class}` : "");
  el.src = src;
  el.alt = alt;
  el.setAttribute("data-image-saver-visible", "false");
  return el;
}

function stem_from_file_name(file_name: string): string | null {
  const trimmed = file_name.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const dot = trimmed.lastIndexOf(".");
  const stem = dot > 0 ? trimmed.slice(0, dot) : trimmed;
  return stem.length > 0 ? stem : null;
}

/** Обертка вокруг страничного `img`: кнопка «сохранить», визуальные стадии, вызов `queue_save`. */
export class ImageOverlayController {
  private readonly img: HTMLImageElement;
  private readonly deps: OverlayDeps;
  private wrap: HTMLElement | null = null;
  private toolbar_post: HTMLElement | null = null;
  private toolbar_gallery: HTMLElement | null = null;
  private button: HTMLButtonElement | null = null;
  private close_tab_button: HTMLButtonElement | null = null;
  private next_page_button: HTMLButtonElement | null = null;
  private icon_plus: HTMLImageElement | null = null;
  private icon_ok: HTMLImageElement | null = null;
  private icon_spinner: HTMLImageElement | null = null;
  private icon_error: HTMLImageElement | null = null;
  private bound_click: (ev: MouseEvent) => void;
  private bound_close_tab_click: (ev: MouseEvent) => void;
  private bound_next_page_click: (ev: MouseEvent) => void;
  private bound_image_load: () => void;
  private visual_state: OverlayVisual = "hidden";

  constructor(img: HTMLImageElement, deps: OverlayDeps) {
    this.img = img;
    this.deps = deps;
    this.bound_click = (ev: MouseEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
      void this.on_click();
    };
    this.bound_close_tab_click = (ev: MouseEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
      void browser.runtime.sendMessage({ type: "ui.close_current_tab" }).catch((error: unknown) => {
        log.warn("ui.close_current_tab failed", { error });
      });
    };
    this.bound_next_page_click = (ev: MouseEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
      void browser.runtime.sendMessage({ type: "ui.focus_next_tab" }).catch((error: unknown) => {
        log.warn("ui.focus_next_tab failed", { error });
      });
    };
    this.bound_image_load = () => {
      void this.refresh();
    };
    this.mount();
  }

  private mount(): void {
    this.wrap = ensure_wrap(this.img);
    if (this.wrap === null) {
      return;
    }

    const toolbar_post = document.createElement("div");
    toolbar_post.className = "image-saver-plugin__toolbar-post";
    this.toolbar_post = toolbar_post;

    const toolbar_gallery = document.createElement("div");
    toolbar_gallery.className = "image-saver-plugin__toolbar-gallery";
    this.toolbar_gallery = toolbar_gallery;

    const close_btn = document.createElement("button");
    close_btn.type = "button";
    close_btn.className = "image-saver-plugin__btn-close-tab";
    close_btn.setAttribute("aria-label", "Закрыть вкладку");
    close_btn.textContent = "×";
    close_btn.title = "Закрыть текущую вкладку";
    close_btn.addEventListener("click", this.bound_close_tab_click);
    this.close_tab_button = close_btn;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "image-saver-plugin__btn";
    btn.setAttribute("aria-label", "Сохранить изображение");

    this.icon_plus = create_icon_layer(plus_icon_url, "Добавить в очередь");
    this.icon_ok = create_icon_layer(ok_icon_url, "Сохранено");
    this.icon_spinner = create_icon_layer(
      spinner_icon_url,
      "Сохранение…",
      "image-saver-plugin__spinner"
    );
    this.icon_error = create_icon_layer(error_icon_url, "Ошибка сохранения");

    btn.append(this.icon_plus, this.icon_ok, this.icon_spinner, this.icon_error);
    btn.addEventListener("click", this.bound_click);
    this.button = btn;

    const next_btn = document.createElement("button");
    next_btn.type = "button";
    next_btn.className = "image-saver-plugin__btn-next-tab";
    next_btn.setAttribute("aria-label", "Следующая вкладка");
    next_btn.textContent = "›";
    next_btn.addEventListener("click", this.bound_next_page_click);
    this.next_page_button = next_btn;

    toolbar_post.append(close_btn, btn, next_btn);
    this.wrap.append(toolbar_gallery, toolbar_post);

    this.img.addEventListener("load", this.bound_image_load);

    void this.refresh();
  }

  /** Пост vs галерея: разные DOM-группы и координаты (основная кнопка перемещается между ними). */
  private sync_toolbar_groups(in_gallery: boolean): void {
    if (
      this.toolbar_post === null ||
      this.toolbar_gallery === null ||
      this.button === null ||
      this.next_page_button === null
    ) {
      return;
    }
    if (in_gallery) {
      this.toolbar_gallery.appendChild(this.button);
      this.toolbar_post.style.display = "none";
      this.toolbar_gallery.style.display = "block";
      return;
    }
    this.toolbar_post.insertBefore(this.button, this.next_page_button);
    this.toolbar_gallery.style.display = "none";
    this.toolbar_post.style.display = "block";
  }

  /** Пересчитать URL/`saved` после мутаций DOM или storage. */
  async refresh(): Promise<void> {
    if (this.button === null || this.wrap === null) {
      return;
    }
    await this.deps.outcome_cache.ensure_loaded();
    const source_page_url = globalThis.location.href;
    const raw_image_url = (this.img.currentSrc || this.img.src || "").trim();
    let absolute_image_url: string | null = null;
    if (raw_image_url.length > 0) {
      try {
        absolute_image_url = new URL(raw_image_url, source_page_url).href;
      } catch {
        absolute_image_url = null;
      }
    }

    if (absolute_image_url !== null) {
      const gallery_stem = extract_gallery_stem_from_url(absolute_image_url);
      if (gallery_stem !== null) {
        if (this.wrap !== null) {
          this.wrap.dataset["imageSaverGallery"] = "true";
        }
        this.sync_toolbar_groups(true);
        this.set_gallery_compact_mode(true);
        this.set_visual("hidden");
        try {
          const matches = await find_batch_queue.enqueue(gallery_stem);
          if (matches.length > 0) {
            this.set_visual("saved");
            const tooltip = matches.join(", ");
            this.button.title = tooltip;
            this.button.setAttribute("aria-label", `Файл найден: ${tooltip}`);
          } else {
            this.set_visual("hidden");
          }
        } catch (error: unknown) {
          const detail = error_to_text(error);
          this.button.title = detail;
          this.button.setAttribute("aria-label", `Ошибка проверки: ${detail}`);
          this.set_visual("error");
        }
        return;
      }
    }
    if (this.wrap !== null) {
      delete this.wrap.dataset["imageSaverGallery"];
    }
    this.sync_toolbar_groups(false);
    this.set_gallery_compact_mode(false);

    const resolved = resolve_image_url_from_element(this.img, source_page_url);
    if (!resolved.ok) {
      this.set_visual("hidden");
      return;
    }
    const suggested_name = suggested_name_from_image_url(resolved.url);
    const key = make_job_dedup_key(resolved.url, suggested_name);
    if (this.deps.outcome_cache.has_saved(key)) {
      this.set_visual("saved");
      return;
    }
    if (this.deps.in_flight.has(key)) {
      this.set_visual("saving");
      return;
    }
    this.set_visual("saving");
    try {
      const already_exists = await daemon_image_exists(suggested_name);
      if (already_exists) {
        await this.deps.outcome_cache.set_saved(key);
        this.set_visual("saved");
        return;
      }
      this.set_visual("idle");
    } catch (error: unknown) {
      const detail = error_to_text(error);
      this.button.title = detail;
      this.button.setAttribute("aria-label", `Ошибка проверки: ${detail}`);
      this.set_visual("error");
    }
  }

  dispose(): void {
    if (this.close_tab_button !== null) {
      this.close_tab_button.removeEventListener("click", this.bound_close_tab_click);
      this.close_tab_button = null;
    }
    if (this.next_page_button !== null) {
      this.next_page_button.removeEventListener("click", this.bound_next_page_click);
      this.next_page_button = null;
    }
    if (this.button !== null) {
      this.button.removeEventListener("click", this.bound_click);
      this.button = null;
    }
    if (this.toolbar_post !== null) {
      this.toolbar_post.remove();
      this.toolbar_post = null;
    }
    if (this.toolbar_gallery !== null) {
      this.toolbar_gallery.remove();
      this.toolbar_gallery = null;
    }
    this.img.removeEventListener("load", this.bound_image_load);
    this.icon_plus = null;
    this.icon_ok = null;
    this.icon_spinner = null;
    this.icon_error = null;
    unwrap_target_image(this.img);
    this.wrap = null;
  }

  private set_visible_layer(which: "plus" | "ok" | "spinner" | "error" | "none"): void {
    const layers = [this.icon_plus, this.icon_ok, this.icon_spinner, this.icon_error] as const;
    for (const layer of layers) {
      if (layer === null) {
        continue;
      }
      layer.setAttribute("data-image-saver-visible", "false");
    }
    const map = {
      plus: this.icon_plus,
      ok: this.icon_ok,
      spinner: this.icon_spinner,
      error: this.icon_error,
      none: null
    } as const;
    const target = map[which];
    if (target !== null) {
      target.setAttribute("data-image-saver-visible", "true");
    }
  }

  private set_gallery_compact_mode(enabled: boolean): void {
    if (this.button === null) {
      return;
    }
    this.button.classList.toggle("image-saver-plugin__btn--compact", enabled);
  }

  private set_visual(state: OverlayVisual): void {
    if (this.button === null || this.wrap === null) {
      return;
    }
    this.visual_state = state;
    this.wrap.classList.remove(
      "image-saver-plugin__wrap--saved",
      "image-saver-plugin__wrap--busy",
      "image-saver-plugin__wrap--unsupported"
    );
    this.button.classList.remove("image-saver-plugin__btn--error");
    this.button.disabled = false;
    this.button.removeAttribute("aria-disabled");
    if (state !== "error") {
      this.button.title = "";
      this.button.setAttribute("aria-label", "Сохранить изображение");
    }

    if (state === "hidden") {
      this.wrap.classList.add("image-saver-plugin__wrap--unsupported");
      this.set_visible_layer("none");
    } else if (state === "idle") {
      this.set_visible_layer("plus");
    } else if (state === "saving") {
      this.wrap.classList.add("image-saver-plugin__wrap--busy");
      this.set_visible_layer("spinner");
      this.button.disabled = true;
    } else if (state === "saved") {
      this.wrap.classList.add("image-saver-plugin__wrap--saved");
      this.set_visible_layer("ok");
      this.button.disabled = true;
    } else if (state === "error") {
      this.button.classList.add("image-saver-plugin__btn--error");
      this.set_visible_layer("error");
      this.button.setAttribute("aria-disabled", "true");
    }
    this.sync_auxiliary_buttons();
  }

  private sync_auxiliary_buttons(): void {
    if (this.wrap === null) {
      return;
    }
    const in_gallery = this.wrap.dataset["imageSaverGallery"] === "true";
    if (in_gallery) {
      return;
    }
    const hide = this.visual_state === "hidden";

    if (this.close_tab_button !== null) {
      if (hide) {
        this.close_tab_button.style.display = "none";
      } else {
        this.close_tab_button.style.display = "flex";
      }
    }

    if (this.next_page_button === null) {
      return;
    }
    if (hide) {
      this.next_page_button.style.display = "none";
      return;
    }
    this.next_page_button.style.display = "flex";
    this.next_page_button.disabled = false;
    this.next_page_button.title =
      "Следующая вкладка по порядку на панели (Ctrl+Tab в Chrome может идти по MRU)";
  }

  /**
   * `source_page_url` — URL страницы на момент клика.
   */
  private async on_click(): Promise<void> {
    if (this.button === null) {
      return;
    }
    if (this.visual_state === "error") {
      return;
    }
    await this.deps.outcome_cache.ensure_loaded();
    const source_page_url = globalThis.location.href;
    const resolved = resolve_image_url_from_element(this.img, source_page_url);
    if (!resolved.ok) {
      return;
    }
    const suggested_name = suggested_name_from_image_url(resolved.url);
    // `resolved.url` — тот же канонический URL, что в `refresh` / `resolve_image_url` (dedup §6.2).
    const key = make_job_dedup_key(resolved.url, suggested_name);
    if (this.deps.outcome_cache.has_saved(key)) {
      return;
    }
    if (this.deps.in_flight.has(key)) {
      return;
    }

    this.deps.in_flight.add(key);
    this.set_visual("saving");
    try {
      const already_exists = await daemon_image_exists(suggested_name);
      if (already_exists) {
        await this.deps.outcome_cache.set_saved(key);
        this.set_visual("saved");
        return;
      }

      const options = await load_save_image_options();
      await daemon_save_image_from_url({
        file_name: suggested_name,
        image_url: resolved.url,
        source_page_url,
        options
      });
      const saved_stem = stem_from_file_name(suggested_name);
      if (saved_stem !== null) {
        find_batch_queue.set_cached_hit(saved_stem, suggested_name);
      }
      await this.deps.outcome_cache.set_saved(key);
      this.set_visual("saved");
      return;
    } catch (error) {
      const detail = error_to_text(error);
      log.warn("save rejected", {
        detail,
        source_page_url,
        error
      });
      this.button.title = detail;
      this.button.setAttribute("aria-label", `Ошибка сохранения: ${detail}`);
      this.set_visual("error");
      await this.deps.outcome_cache.set_failed(key, detail);
    } finally {
      this.deps.in_flight.delete(key);
    }
  }
}
