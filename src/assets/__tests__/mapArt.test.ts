import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Levels } from "../../config/GameConfig";
import {
  getEnabledMapArtEntries,
  getMapArtRouteAnchors,
  getMapArtSurfaceThemeIdForBackground,
  getPreloadMapArtEntries,
  selectMapArtStreamingEntries,
  type MapArtLoadedPlacement,
  type MapArtManifest,
} from "../MapArt";

const placement = (id: string, url: string) => ({
  id,
  url,
  x: 0,
  y: 0,
  width: 128,
  height: 128,
});

const manifest: MapArtManifest = {
  version: 1,
  assetRevision: "test",
  enabled: true,
  defaultSurfaceTheme: "grass",
  surfaceThemes: [
    {
      id: "grass",
      baseChunks: [placement("grass-base", "/grass.webp")],
      poiPlates: [placement("grass-poi", "/grass-poi.webp")],
      props: [placement("grass-prop", "/grass-prop.webp")],
    },
    { id: "desert", baseChunks: [placement("desert-base", "/desert.webp")] },
    { id: "snow", baseChunks: [placement("snow-base", "/snow.webp")] },
    {
      id: "rainCanal",
      baseChunks: [placement("rain-canal-base", "/rain-canal.webp")],
      poiPlates: [placement("rain-canal-poi", "/rain-canal-poi.webp")],
      props: [placement("rain-canal-prop", "/rain-canal-prop.webp")],
    },
    {
      id: "cloudTemple",
      baseChunks: [placement("cloud-temple-base", "/cloud-temple.webp")],
    },
    { id: "tombGarden", baseChunks: [placement("tomb-garden-base", "/tomb-garden.webp")] },
    { id: "miasmaSwamp", baseChunks: [placement("miasma-swamp-base", "/miasma-swamp.webp")] },
  ],
  chunks: [placement("shared-detail", "/detail.webp")],
  poiPlates: [],
  props: [],
};

describe("MapArt", () => {
  it("maps configured backgrounds to the intended surface themes", () => {
    expect(getMapArtSurfaceThemeIdForBackground("karstRiverbank")).toBe("grass");
    expect(getMapArtSurfaceThemeIdForBackground("desertBorderPass")).toBe("desert");
    expect(getMapArtSurfaceThemeIdForBackground("snowMoonLake")).toBe("snow");
    expect(getMapArtSurfaceThemeIdForBackground("rainyCanalTown")).toBe("rainCanal");
    expect(getMapArtSurfaceThemeIdForBackground("cloudMonastery")).toBe("cloudTemple");
    expect(getMapArtSurfaceThemeIdForBackground("ancientTombCavern")).toBe("tombGarden");
    expect(getMapArtSurfaceThemeIdForBackground("poisonMiasmaSwamp")).toBe("miasmaSwamp");
  });

  it("keeps shipped terrain themes reachable from level progression", () => {
    const configuredThemes = Levels.map((level) => getMapArtSurfaceThemeIdForBackground(level.background));

    expect(configuredThemes).toEqual([
      "grass",
      "desert",
      "snow",
      "rainCanal",
      "cloudTemple",
      "tombGarden",
      "miasmaSwamp",
    ]);
    expect(new Set(configuredThemes).size).toBe(configuredThemes.length);
  });

  it("uses only the requested terrain theme's overlay entries", () => {
    const entries = getEnabledMapArtEntries(manifest, { surfaceThemeId: "rainCanal" });

    expect(entries.map((entry) => entry.id)).toEqual([
      "rain-canal-base",
      "shared-detail",
      "rain-canal-poi",
      "rain-canal-prop",
    ]);
    expect(entries[0]?.layer).toBe("base");
    expect(entries[1]?.layer).toBe("chunk");
    expect(entries[2]?.surfaceThemeId).toBe("rainCanal");
    expect(entries[3]?.surfaceThemeId).toBe("rainCanal");
  });

  it("keeps grass scenic overlays off non-grass terrain themes", () => {
    const entries = getEnabledMapArtEntries(manifest, { surfaceThemeId: "desert" });

    expect(entries.map((entry) => entry.id)).toEqual(["desert-base", "shared-detail"]);
  });

  it("preloads only requested theme base chunks plus theme-local overlay entries", () => {
    const entries = getPreloadMapArtEntries(manifest, { surfaceThemeIds: ["grass", "snow", "rainCanal"] });

    expect(entries.map((entry) => entry.id)).toEqual([
      "grass-base",
      "snow-base",
      "rain-canal-base",
      "shared-detail",
      "grass-poi",
      "grass-prop",
      "rain-canal-poi",
      "rain-canal-prop",
    ]);
  });

  it("streams visible base, POI, and prop entries in priority order", () => {
    const entries: MapArtLoadedPlacement[] = [
      { ...placement("visible-prop", "/visible-prop.webp"), key: "prop", layer: "prop", x: 128, y: 96 },
      { ...placement("offscreen-prop", "/offscreen-prop.webp"), key: "offscreen", layer: "prop", x: 2048, y: 2048 },
      { ...placement("visible-poi", "/visible-poi.webp"), key: "poi", layer: "poi", x: 96, y: 96 },
      { ...placement("visible-base", "/visible-base.webp"), key: "base", layer: "base", x: 0, y: 0 },
      { ...placement("pending-base", "/pending-base.webp"), key: "pending", layer: "base", x: 32, y: 32 },
      { ...placement("loaded-prop", "/loaded-prop.webp"), key: "loaded", layer: "prop", x: 48, y: 48 },
    ];

    const selected = selectMapArtStreamingEntries(entries, {
      bounds: { x: 0, y: 0, width: 512, height: 512 },
      limit: 4,
      textureExists: (key) => key === "already_loaded",
      loadedTextureKeys: new Set(["loaded"]),
      pendingTextureKeys: new Set(["pending"]),
    });

    expect(selected.map((entry) => entry.id)).toEqual(["visible-base", "visible-poi", "visible-prop"]);
  });

  it("prioritizes entries closest to the active view center within each layer", () => {
    const entries: MapArtLoadedPlacement[] = [
      { ...placement("far-prop", "/far-prop.webp"), key: "far", layer: "prop", x: 0, y: 0 },
      { ...placement("center-prop", "/center-prop.webp"), key: "center", layer: "prop", x: 192, y: 192 },
    ];

    const selected = selectMapArtStreamingEntries(entries, {
      bounds: { x: 0, y: 0, width: 512, height: 512 },
      limit: 1,
    });

    expect(selected.map((entry) => entry.id)).toEqual(["center-prop"]);
  });

  it("turns marked POI and prop art into prioritized route anchors", () => {
    const entries: MapArtLoadedPlacement[] = [
      {
        ...placement("tea-terrace", "/tea.webp"),
        key: "tea",
        layer: "prop",
        routeAnchor: true,
        routeAnchorLabel: "Tea Terrace Pavilion",
        routeAnchorX: 320,
        routeAnchorY: 384,
        routeAnchorPriority: 2,
      },
      {
        ...placement("old-shrine", "/shrine.webp"),
        key: "shrine",
        layer: "poi",
        routeAnchor: true,
        routeAnchorPriority: 1,
      },
      {
        ...placement("surface", "/surface.webp"),
        key: "surface",
        layer: "base",
        routeAnchor: true,
      },
    ];

    expect(getMapArtRouteAnchors(entries)).toEqual([
      {
        id: "map_art_old-shrine",
        label: "Old Shrine",
        x: 64,
        y: 64,
        priority: 1,
      },
      {
        id: "map_art_tea-terrace",
        label: "Tea Terrace Pavilion",
        x: 320,
        y: 384,
        priority: 2,
      },
    ]);
  });

  it("keeps shipped map art manifest labels readable for text-state smoke", () => {
    const shippedManifest = JSON.parse(
      readFileSync(new URL("../../../public/assets/maps/night-reign-art/manifest.json", import.meta.url), "utf8"),
    ) as MapArtManifest;
    const labels: string[] = [];

    for (const theme of shippedManifest.surfaceThemes ?? []) {
      if (theme.label) labels.push(theme.label);
      for (const entry of [...(theme.poiPlates ?? []), ...(theme.props ?? [])]) {
        const namedEntry = entry as typeof entry & { poiName?: string };
        if (namedEntry.poiName) labels.push(namedEntry.poiName);
        if (entry.routeAnchorLabel) labels.push(entry.routeAnchorLabel);
      }
    }

    expect(labels).toEqual(expect.arrayContaining(["草野竹庭", "竹花庭院", "北岭瀑布", "雨巷水镇", "瘴泽莲沼"]));
    expect(labels.filter((label) => /\?{3,}|�|浠婃棩|鎸戞垬/.test(label))).toEqual([]);
  });
});
