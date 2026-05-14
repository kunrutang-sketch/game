import { getPublicDemoLoadingBackgrounds } from "../assets/BackgroundArt";

const OverlayId = "ink-wuxia-loading";
const ProgressFillSelector = ".ink-wuxia-loading__bar-fill";
const StatusSelector = ".ink-wuxia-loading__status";
const PercentSelector = ".ink-wuxia-loading__percent";
const LoadingBackgrounds = getPublicDemoLoadingBackgrounds().map((background) => ({
  id: background.id,
  url: background.url,
}));
const FallbackLoadingBackground = LoadingBackgrounds.find((background) => background.id === "cloudMonastery") ?? {
  id: "cloudMonastery",
  url: "/assets/backgrounds/time/cloudMonastery/cloudMonastery-dawn.webp",
};

export function showDocumentLoadingOverlay(status = "\u8f7d\u5165\u6c5f\u6e56", progress: number | null = null) {
  if (typeof document === "undefined") return;

  const overlay = ensureOverlay();
  if (overlay.classList.contains("ink-wuxia-loading--hidden") || !overlay.dataset.loadingBackgroundId) {
    applyRandomLoadingBackground(overlay);
  }
  overlay.classList.remove("ink-wuxia-loading--hidden");
  overlay.setAttribute("aria-hidden", "false");
  setDocumentLoadingProgress(progress, status);
}

export function setDocumentLoadingProgress(progress: number | null, status?: string) {
  if (typeof document === "undefined") return;

  const overlay = document.getElementById(OverlayId);
  if (!overlay) return;

  const normalizedProgress = typeof progress === "number" ? clampProgress(progress) : null;
  const fill = overlay.querySelector<HTMLElement>(ProgressFillSelector);
  const statusNode = overlay.querySelector<HTMLElement>(StatusSelector);
  const percentNode = overlay.querySelector<HTMLElement>(PercentSelector);

  overlay.classList.toggle("ink-wuxia-loading--indeterminate", normalizedProgress === null);

  if (fill && normalizedProgress !== null) {
    fill.style.setProperty("--loading-progress", normalizedProgress.toFixed(3));
  }
  if (status && statusNode) {
    statusNode.textContent = status;
  }
  if (percentNode) {
    percentNode.textContent = normalizedProgress === null ? "" : `${Math.round(normalizedProgress * 100)}%`;
  }
}

export function hideDocumentLoadingOverlay() {
  if (typeof document === "undefined") return;

  const overlay = document.getElementById(OverlayId);
  if (!overlay) return;
  overlay.classList.add("ink-wuxia-loading--hidden");
  overlay.setAttribute("aria-hidden", "true");
}

function ensureOverlay(): HTMLElement {
  const existing = document.getElementById(OverlayId);
  if (existing) return existing;

  const overlay = document.createElement("div");
  overlay.id = OverlayId;
  overlay.className = "ink-wuxia-loading ink-wuxia-loading--indeterminate";
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-live", "polite");
  overlay.innerHTML = `
    <div class="ink-wuxia-loading__shade"></div>
    <div class="ink-wuxia-loading__content">
      <div class="ink-wuxia-loading__title">\u8e0f\u5165\u6c5f\u6e56</div>
      <div class="ink-wuxia-loading__status">\u8f7d\u5165\u6c5f\u6e56</div>
      <div class="ink-wuxia-loading__bar" aria-hidden="true">
        <div class="ink-wuxia-loading__bar-fill"></div>
      </div>
      <div class="ink-wuxia-loading__percent"></div>
    </div>
  `;
  applyRandomLoadingBackground(overlay);
  document.body.appendChild(overlay);
  return overlay;
}

function clampProgress(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function applyRandomLoadingBackground(overlay: HTMLElement) {
  const background = pickRandomLoadingBackground();
  overlay.dataset.loadingBackgroundId = background.id;
  overlay.style.setProperty("--loading-bg-url", `url("${background.url}")`);
}

function pickRandomLoadingBackground() {
  if (LoadingBackgrounds.length === 0) return FallbackLoadingBackground;

  return LoadingBackgrounds[Math.floor(Math.random() * LoadingBackgrounds.length)] ?? FallbackLoadingBackground;
}
