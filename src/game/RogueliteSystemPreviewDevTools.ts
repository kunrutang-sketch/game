import {
  createRogueliteSystemPreview,
  formatRogueliteSystemPreviewSummary,
  serializeRogueliteSystemPreview,
  type RogueliteSystemPreview,
} from "./RogueliteSystemPreview";

export interface RogueliteSystemPreviewDevTools {
  getSystemPreview: () => string;
  getSystemPreviewSummary: () => string;
  copySystemPreview: () => Promise<string>;
  showSystemPreview: () => string;
  hideSystemPreview: () => string;
  toggleSystemPreview: () => string;
}

declare global {
  interface Window {
    __inkWuxiaSystems?: RogueliteSystemPreviewDevTools;
  }
}

const PanelId = "ink-wuxia-system-preview-panel";

let panelElement: HTMLDivElement | null = null;
let keyboardRegistered = false;

export function registerRogueliteSystemPreviewDevTools(): RogueliteSystemPreviewDevTools {
  const tools = createDevTools();
  window.__inkWuxiaSystems = tools;

  const tuningTools = window.__inkWuxiaTuning as Record<string, unknown> | undefined;
  if (tuningTools) {
    Object.assign(tuningTools, tools);
  }

  registerKeyboardShortcut(tools);
  console.info("Ink Wuxia system preview ready: F8 or window.__inkWuxiaSystems.toggleSystemPreview()");

  return tools;
}

function createDevTools(): RogueliteSystemPreviewDevTools {
  const readPreview = () => createRogueliteSystemPreview();
  const readSummary = () => formatRogueliteSystemPreviewSummary(readPreview());

  return {
    getSystemPreview: () => serializeRogueliteSystemPreview(readPreview()),
    getSystemPreviewSummary: () => readSummary(),
    copySystemPreview: async () => {
      const text = serializeRogueliteSystemPreview(readPreview());
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
      console.info(readSummary());
      return text;
    },
    showSystemPreview: () => {
      const preview = readPreview();
      renderPanel(preview);
      const summary = formatRogueliteSystemPreviewSummary(preview);
      console.info(summary);
      return summary;
    },
    hideSystemPreview: () => {
      removePanel();
      return "System preview hidden.";
    },
    toggleSystemPreview: () => {
      if (panelElement?.isConnected) {
        removePanel();
        return "System preview hidden.";
      }

      const preview = readPreview();
      renderPanel(preview);
      return formatRogueliteSystemPreviewSummary(preview);
    },
  };
}

function registerKeyboardShortcut(tools: RogueliteSystemPreviewDevTools): void {
  if (keyboardRegistered) return;
  keyboardRegistered = true;

  window.addEventListener("keydown", (event) => {
    if (event.key !== "F8") return;
    event.preventDefault();
    event.stopPropagation();
    tools.toggleSystemPreview();
  });
}

function renderPanel(preview: RogueliteSystemPreview): void {
  if (!panelElement) {
    panelElement = document.createElement("div");
    panelElement.id = PanelId;
    Object.assign(panelElement.style, {
      position: "fixed",
      top: "16px",
      right: "16px",
      zIndex: "9999",
      width: "min(520px, calc(100vw - 32px))",
      maxHeight: "calc(100vh - 32px)",
      overflow: "auto",
      boxSizing: "border-box",
      padding: "14px",
      border: "1px solid rgba(238, 226, 200, 0.35)",
      borderRadius: "8px",
      background: "rgba(20, 18, 15, 0.94)",
      color: "#f2ead8",
      fontFamily: '"Microsoft YaHei", "PingFang SC", system-ui, sans-serif',
      fontSize: "12px",
      lineHeight: "1.45",
      boxShadow: "0 18px 48px rgba(0, 0, 0, 0.35)",
      pointerEvents: "auto",
    });
  }

  replaceChildren(panelElement, createPanelContent(preview));
  document.body.appendChild(panelElement);
}

function createPanelContent(preview: RogueliteSystemPreview): HTMLElement[] {
  const children: HTMLElement[] = [];
  const header = document.createElement("div");
  Object.assign(header.style, {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    marginBottom: "10px",
  });

  const title = document.createElement("div");
  title.textContent = "Roguelite System Preview";
  Object.assign(title.style, {
    fontSize: "14px",
    fontWeight: "700",
  });

  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Hide";
  close.title = "Hide system preview";
  Object.assign(close.style, {
    border: "1px solid rgba(238, 226, 200, 0.35)",
    borderRadius: "6px",
    background: "rgba(238, 226, 200, 0.12)",
    color: "#f2ead8",
    padding: "4px 8px",
    cursor: "pointer",
  });
  close.addEventListener("click", removePanel);

  header.append(title, close);
  children.push(header);

  children.push(
    createSection("Run Target", [
      `${preview.runTarget.minMinutes}-${preview.runTarget.maxMinutes} min standard run`,
      `${preview.runTarget.routeEncounterCount} route encounters, ${preview.runTarget.routeChoiceCount} choices each`,
      `Nightlord route add limit: ${preview.runTarget.nightlordAddSpawnLimit}`,
    ]),
  );

  children.push(
    createSection(
      "Calamity",
      preview.calamityTiers.map(
        (tier) =>
          `${tier.label}: hp x${tier.enemyHealthMultiplier}, poise x${tier.enemyPoiseMultiplier}, delay x${
            tier.attackDelayMultiplier
          }, affixes ${formatInlineList(tier.affixLabels)}`,
      ),
    ),
  );

  children.push(
    createSection(
      "Nightlords",
      preview.nightlords.map(
        (nightlord) =>
          `${nightlord.label}: ${nightlord.explicitRouteCount} explicit routes, ${nightlord.fallbackRouteCount} fallback routes`,
      ),
    ),
  );

  children.push(
    createSection(
      "Sects",
      preview.sects.map(
        (sect) =>
          `${sect.label}: ${sect.combatRole}, ${sect.startingWeaponId}, weights ${formatInlineList(
            sect.insightWeightLabels,
          )}, sample ${formatInlineList(sect.sampleInsights.map((insight) => insight.label))}`,
      ),
    ),
  );

  const hint = document.createElement("div");
  hint.textContent = "F8 toggles this panel. Console: window.__inkWuxiaSystems.getSystemPreviewSummary()";
  Object.assign(hint.style, {
    marginTop: "10px",
    color: "rgba(242, 234, 216, 0.65)",
  });
  children.push(hint);

  return children;
}

function createSection(titleText: string, lines: readonly string[]): HTMLElement {
  const section = document.createElement("section");
  Object.assign(section.style, {
    paddingTop: "10px",
    marginTop: "10px",
    borderTop: "1px solid rgba(238, 226, 200, 0.18)",
  });

  const title = document.createElement("div");
  title.textContent = titleText;
  Object.assign(title.style, {
    marginBottom: "6px",
    color: "#d8bd83",
    fontWeight: "700",
  });
  section.appendChild(title);

  for (const line of lines) {
    const item = document.createElement("div");
    item.textContent = line;
    Object.assign(item.style, {
      marginTop: "4px",
      color: "#f2ead8",
    });
    section.appendChild(item);
  }

  return section;
}

function replaceChildren(parent: HTMLElement, children: readonly HTMLElement[]): void {
  parent.textContent = "";
  parent.append(...children);
}

function removePanel(): void {
  panelElement?.remove();
}

function formatInlineList(values: readonly string[]): string {
  return values.length > 0 ? values.join("/") : "none";
}
