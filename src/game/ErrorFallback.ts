import { isExplicitDebugMode } from "./RuntimeFlags";

const ErrorOverlayId = "ink-wuxia-error-fallback";
const FriendlyMessage = "远征中断了，请重试，或返回主菜单。";
const StartupDetail = "游戏还没完成启动。";
const LoadDetail = "必要资源尚未加载完毕。";
const RuntimeDetail = "本次远征因意外问题中止。";
const PageDetail = "页面报告了一个意外问题。";

export type ErrorFallbackSource = "startup" | "boot-load" | "runtime" | "page" | "unhandled-rejection";

export type ErrorFallbackSnapshot = {
  mode: "error_fallback";
  status: "visible";
  source: ErrorFallbackSource;
  message: string;
  detail: string;
  actionLabels: string[];
  debugMode: boolean;
  diagnostic: ErrorFallbackDiagnostic | null;
};

export type ErrorFallbackDiagnostic = {
  name: string;
  message: string;
  stackPreview: string | null;
};

declare global {
  interface Window {
    render_game_to_text?: () => string;
  }
}

let currentSnapshot: ErrorFallbackSnapshot | null = null;
let globalHandlersInstalled = false;

export function installGlobalErrorFallback() {
  if (typeof window === "undefined" || globalHandlersInstalled) return;
  globalHandlersInstalled = true;

  window.addEventListener("error", (event) => {
    if (currentSnapshot) return;
    if (!isExplicitDebugMode()) event.preventDefault();
    showGameErrorFallback("page", event.error ?? event.message);
  });
  window.addEventListener("unhandledrejection", (event) => {
    if (currentSnapshot) return;
    if (!isExplicitDebugMode()) event.preventDefault();
    showGameErrorFallback("unhandled-rejection", event.reason);
  });
}

export function installErrorFallbackTextRenderer() {
  if (typeof window === "undefined") return;

  const previousRenderer = window.render_game_to_text;
  window.render_game_to_text = () => {
    const fallback = getGameErrorFallbackSnapshot();
    if (fallback) return JSON.stringify(fallback);
    return previousRenderer?.() ?? JSON.stringify({ mode: "booting" });
  };
}

export function showGameErrorFallback(source: ErrorFallbackSource, error: unknown) {
  if (currentSnapshot) return currentSnapshot;

  const snapshot = createErrorFallbackSnapshot(source, error);
  currentSnapshot = snapshot;
  renderErrorFallbackOverlay(snapshot);
  return snapshot;
}

export function clearGameErrorFallback() {
  currentSnapshot = null;
  if (typeof document === "undefined") return;
  document.getElementById(ErrorOverlayId)?.remove();
}

export function getGameErrorFallbackSnapshot(): ErrorFallbackSnapshot | null {
  return currentSnapshot;
}

export function createErrorFallbackSnapshot(
  source: ErrorFallbackSource,
  error: unknown,
  search = getCurrentSearch(),
): ErrorFallbackSnapshot {
  const debugMode = isExplicitDebugMode(search);
  return {
    mode: "error_fallback",
    status: "visible",
    source,
    message: FriendlyMessage,
    detail: getFriendlyDetail(source),
    actionLabels: ["重试", "主菜单"],
    debugMode,
    diagnostic: debugMode ? createDiagnostic(error) : null,
  };
}

function renderErrorFallbackOverlay(snapshot: ErrorFallbackSnapshot) {
  if (typeof document === "undefined") return;

  const overlay = ensureErrorOverlay();
  const title = overlay.querySelector<HTMLElement>(".ink-wuxia-error__title");
  const message = overlay.querySelector<HTMLElement>(".ink-wuxia-error__message");
  const detail = overlay.querySelector<HTMLElement>(".ink-wuxia-error__detail");
  const actions = overlay.querySelector<HTMLElement>(".ink-wuxia-error__actions");
  const debug = overlay.querySelector<HTMLElement>(".ink-wuxia-error__debug");

  if (title) title.textContent = "远征中断";
  if (message) message.textContent = snapshot.message;
  if (detail) detail.textContent = snapshot.detail;
  if (actions) {
    actions.replaceChildren(
      createActionButton(snapshot.actionLabels[0] ?? "重试", () => {
        window.location.reload();
      }),
      createActionButton(snapshot.actionLabels[1] ?? "主菜单", () => {
        window.location.assign(getMainMenuUrl());
      }),
    );
  }
  if (debug) {
    debug.hidden = !snapshot.debugMode || !snapshot.diagnostic;
    debug.textContent = snapshot.diagnostic
      ? [`${snapshot.diagnostic.name}: ${snapshot.diagnostic.message}`, snapshot.diagnostic.stackPreview ?? ""]
          .filter(Boolean)
          .join("\n")
      : "";
  }

  overlay.setAttribute("aria-hidden", "false");
}

function ensureErrorOverlay(): HTMLElement {
  const existing = document.getElementById(ErrorOverlayId);
  if (existing) return existing;

  const overlay = document.createElement("div");
  overlay.id = ErrorOverlayId;
  overlay.className = "ink-wuxia-error";
  overlay.setAttribute("role", "alertdialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-hidden", "true");
  overlay.innerHTML = `
    <div class="ink-wuxia-error__shade"></div>
    <section class="ink-wuxia-error__panel" aria-label="Game error">
      <p class="ink-wuxia-error__eyebrow">墨影江湖</p>
      <h1 class="ink-wuxia-error__title"></h1>
      <p class="ink-wuxia-error__message"></p>
      <p class="ink-wuxia-error__detail"></p>
      <div class="ink-wuxia-error__actions"></div>
      <pre class="ink-wuxia-error__debug" hidden></pre>
    </section>
  `;
  document.body.appendChild(overlay);
  return overlay;
}

function createActionButton(label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function getFriendlyDetail(source: ErrorFallbackSource): string {
  switch (source) {
    case "startup":
      return StartupDetail;
    case "boot-load":
      return LoadDetail;
    case "runtime":
      return RuntimeDetail;
    case "page":
    case "unhandled-rejection":
      return PageDetail;
  }
}

function createDiagnostic(error: unknown): ErrorFallbackDiagnostic {
  if (error instanceof Error) {
    return {
      name: error.name || "Error",
      message: error.message || "No message",
      stackPreview: error.stack ? error.stack.split("\n").slice(0, 8).join("\n") : null,
    };
  }

  if (typeof error === "object" && error !== null) {
    return {
      name: getObjectName(error),
      message: safeStringify(error),
      stackPreview: null,
    };
  }

  return {
    name: "Error",
    message: String(error),
    stackPreview: null,
  };
}

function getObjectName(value: object): string {
  const constructorName = value.constructor?.name;
  return constructorName && constructorName !== "Object" ? constructorName : "Error";
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

function getMainMenuUrl(): string {
  const url = new URL(window.location.href);
  url.searchParams.delete("player");
  url.searchParams.delete("errorFallback");
  url.searchParams.delete("simulateError");
  url.searchParams.delete("simulateErrorFallback");
  return url.toString();
}

function getCurrentSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}
