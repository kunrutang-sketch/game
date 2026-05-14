export const NightReignArtManifestKey = "night_reign_art_manifest";
export const NightReignArtManifestUrl = "/assets/maps/night-reign-art/manifest.json";

export type MapArtLayer = "base" | "chunk" | "poi" | "prop";
export type MapArtSurfaceThemeId =
  | "grass"
  | "desert"
  | "snow"
  | "rainCanal"
  | "cloudTemple"
  | "tombGarden"
  | "miasmaSwamp"
  | (string & {});

export interface MapArtWorldBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MapArtPlacement {
  id: string;
  url: string;
  x: number;
  y: number;
  width: number;
  height: number;
  depth?: number;
  alpha?: number;
  enabled?: boolean;
  routeAnchor?: boolean;
  routeAnchorLabel?: string;
  routeAnchorX?: number;
  routeAnchorY?: number;
  routeAnchorPriority?: number;
}

export interface MapArtLoadedPlacement extends MapArtPlacement {
  key: string;
  layer: MapArtLayer;
  surfaceThemeId?: MapArtSurfaceThemeId;
}

export interface MapArtRouteAnchor {
  id: string;
  label: string;
  x: number;
  y: number;
  priority: number;
}

export interface MapArtSurfaceTheme {
  id: MapArtSurfaceThemeId;
  label?: string;
  surfaceMaster?: string;
  baseChunks?: MapArtPlacement[];
  chunks?: MapArtPlacement[];
  poiPlates?: MapArtPlacement[];
  props?: MapArtPlacement[];
}

export type MapArtSurfaceMode = "single-master-sliced" | "layered-overlays";

export interface MapArtManifest {
  version: number;
  assetRevision?: string;
  enabled?: boolean;
  surfaceMode?: MapArtSurfaceMode;
  defaultSurfaceTheme?: MapArtSurfaceThemeId;
  surfaceThemes?: MapArtSurfaceTheme[];
  surfaceMaster?: string;
  sourceTilemap?: string;
  world?: MapArtWorldBounds;
  tileLayerAlpha?: number;
  decalLayerAlpha?: number;
  collisionLayerAlpha?: number;
  showCollisionLayer?: boolean;
  baseChunkSize?: number;
  chunkSize?: number | null;
  baseChunks?: MapArtPlacement[];
  chunks?: MapArtPlacement[];
  poiPlates?: MapArtPlacement[];
  props?: MapArtPlacement[];
}

export interface MapArtEntryOptions {
  surfaceThemeId?: MapArtSurfaceThemeId;
  surfaceThemeIds?: MapArtSurfaceThemeId[];
}

export interface MapArtStreamingSelectionOptions {
  bounds: MapArtWorldBounds;
  limit?: number;
  textureExists?: (key: string) => boolean;
  loadedTextureKeys?: ReadonlySet<string>;
  pendingTextureKeys?: ReadonlySet<string>;
  pendingGlobalTextureKeys?: ReadonlySet<string>;
}

const MapArtStreamingLayerPriority: Record<MapArtLayer, number> = {
  base: 0,
  poi: 1,
  prop: 2,
  chunk: 3,
};

export function getMapArtTextureKey(layer: MapArtLayer, id: string, revision?: number | string): string {
  const safeId = id
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const safeRevision = `${revision ?? ""}`
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `night_reign_art_${layer}_${safeId || "asset"}${safeRevision ? `_v_${safeRevision}` : ""}`;
}

export function getEnabledMapArtEntries(
  manifest: MapArtManifest | undefined,
  options: MapArtEntryOptions = {},
): MapArtLoadedPlacement[] {
  if (!manifest || manifest.enabled === false) return [];

  const revision = manifest.assetRevision ?? manifest.version;
  const surfaceTheme = getSurfaceTheme(manifest, options.surfaceThemeId);
  const baseChunks = surfaceTheme?.baseChunks ?? manifest.baseChunks;
  return [
    ...getLayerEntries("base", baseChunks, revision, surfaceTheme?.id),
    ...getLayerEntries("chunk", manifest.chunks, revision),
    ...getLayerEntries("poi", manifest.poiPlates, revision),
    ...getLayerEntries("prop", manifest.props, revision),
    ...getLayerEntries("chunk", surfaceTheme?.chunks, revision, surfaceTheme?.id),
    ...getLayerEntries("poi", surfaceTheme?.poiPlates, revision, surfaceTheme?.id),
    ...getLayerEntries("prop", surfaceTheme?.props, revision, surfaceTheme?.id),
  ];
}

export function getPreloadMapArtEntries(
  manifest: MapArtManifest | undefined,
  options: MapArtEntryOptions = {},
): MapArtLoadedPlacement[] {
  if (!manifest || manifest.enabled === false) return [];

  const revision = manifest.assetRevision ?? manifest.version;
  const requestedThemeIds = new Set(options.surfaceThemeIds ?? []);
  const themes =
    requestedThemeIds.size > 0
      ? (manifest.surfaceThemes ?? []).filter((theme) => requestedThemeIds.has(theme.id))
      : (manifest.surfaceThemes ?? []);
  const themeBaseEntries = themes.flatMap((theme) => getLayerEntries("base", theme.baseChunks, revision, theme.id));
  const themeExtraEntries = themes.flatMap((theme) => [
    ...getLayerEntries("chunk", theme.chunks, revision, theme.id),
    ...getLayerEntries("poi", theme.poiPlates, revision, theme.id),
    ...getLayerEntries("prop", theme.props, revision, theme.id),
  ]);

  return [
    ...(themeBaseEntries.length > 0 ? themeBaseEntries : getLayerEntries("base", manifest.baseChunks, revision)),
    ...getLayerEntries("chunk", manifest.chunks, revision),
    ...getLayerEntries("poi", manifest.poiPlates, revision),
    ...getLayerEntries("prop", manifest.props, revision),
    ...themeExtraEntries,
  ];
}

export function selectMapArtStreamingEntries(
  entries: readonly MapArtLoadedPlacement[],
  options: MapArtStreamingSelectionOptions,
): MapArtLoadedPlacement[] {
  const limit = Math.max(0, Math.floor(options.limit ?? 4));
  if (limit === 0) return [];

  const selectedKeys = new Set<string>();
  return entries
    .filter((entry) => intersectsBounds(entry, options.bounds))
    .filter((entry) => !options.textureExists?.(entry.key))
    .filter((entry) => !options.loadedTextureKeys?.has(entry.key))
    .filter((entry) => !options.pendingTextureKeys?.has(entry.key))
    .filter((entry) => !options.pendingGlobalTextureKeys?.has(entry.key))
    .sort((a, b) => compareStreamingEntries(a, b, options.bounds))
    .filter((entry) => {
      if (selectedKeys.has(entry.key)) return false;
      selectedKeys.add(entry.key);
      return true;
    })
    .slice(0, limit);
}

export function getMapArtRouteAnchors(
  entries: readonly MapArtLoadedPlacement[],
  options: { limit?: number } = {},
): MapArtRouteAnchor[] {
  const selectedIds = new Set<string>();
  const limit = Math.max(0, Math.floor(options.limit ?? Number.POSITIVE_INFINITY));
  if (limit === 0) return [];

  return entries
    .filter((entry) => entry.routeAnchor === true && (entry.layer === "poi" || entry.layer === "prop"))
    .map((entry) => ({
      id: `map_art_${entry.id}`,
      label: entry.routeAnchorLabel?.trim() || toTitleLabel(entry.id),
      x: Number.isFinite(entry.routeAnchorX) ? Number(entry.routeAnchorX) : entry.x + entry.width / 2,
      y: Number.isFinite(entry.routeAnchorY) ? Number(entry.routeAnchorY) : entry.y + entry.height / 2,
      priority: Number.isFinite(entry.routeAnchorPriority) ? Number(entry.routeAnchorPriority) : 100,
    }))
    .filter((anchor) => Number.isFinite(anchor.x) && Number.isFinite(anchor.y))
    .sort((a, b) => a.priority - b.priority || a.label.localeCompare(b.label) || a.id.localeCompare(b.id))
    .filter((anchor) => {
      if (selectedIds.has(anchor.id)) return false;
      selectedIds.add(anchor.id);
      return true;
    })
    .slice(0, limit);
}

export function getMapArtSurfaceThemeIdForBackground(backgroundId: string | undefined): MapArtSurfaceThemeId {
  const id = backgroundId?.toLowerCase() ?? "";
  if (id.includes("snow") || id.includes("frost") || id.includes("ice")) return "snow";
  if (id.includes("desert") || id.includes("borderpass") || id.includes("xiyu")) return "desert";
  if (id.includes("poison") || id.includes("miasma") || id.includes("swamp") || id.includes("lotusmarsh")) {
    return "miasmaSwamp";
  }
  if (id.includes("tomb") || id.includes("cavern")) return "tombGarden";
  if (id.includes("cloud") || id.includes("taoist") || id.includes("thunder") || id.includes("cliff")) {
    return "cloudTemple";
  }
  if (
    id.includes("rainy") ||
    id.includes("canal") ||
    id.includes("huizhou") ||
    id.includes("riverside") ||
    id.includes("dock") ||
    id.includes("waterside") ||
    id.includes("suzhou") ||
    id.includes("westlake")
  ) {
    return "rainCanal";
  }
  return "grass";
}

function getSurfaceTheme(
  manifest: MapArtManifest,
  requestedThemeId: MapArtSurfaceThemeId | undefined,
): MapArtSurfaceTheme | undefined {
  const themes = manifest.surfaceThemes ?? [];
  if (themes.length === 0) return undefined;

  const defaultThemeId = manifest.defaultSurfaceTheme ?? "grass";
  return (
    themes.find((theme) => theme.id === requestedThemeId) ??
    themes.find((theme) => theme.id === defaultThemeId) ??
    themes[0]
  );
}

function compareStreamingEntries(
  a: MapArtLoadedPlacement,
  b: MapArtLoadedPlacement,
  bounds: MapArtWorldBounds,
): number {
  return (
    MapArtStreamingLayerPriority[a.layer] - MapArtStreamingLayerPriority[b.layer] ||
    getEntryDistanceToBoundsCenterSq(a, bounds) - getEntryDistanceToBoundsCenterSq(b, bounds) ||
    a.y - b.y ||
    a.x - b.x ||
    a.id.localeCompare(b.id)
  );
}

function getEntryDistanceToBoundsCenterSq(
  entry: Pick<MapArtLoadedPlacement, "x" | "y" | "width" | "height">,
  bounds: MapArtWorldBounds,
): number {
  const entryCenterX = entry.x + entry.width / 2;
  const entryCenterY = entry.y + entry.height / 2;
  const boundsCenterX = bounds.x + bounds.width / 2;
  const boundsCenterY = bounds.y + bounds.height / 2;
  const dx = entryCenterX - boundsCenterX;
  const dy = entryCenterY - boundsCenterY;
  return dx * dx + dy * dy;
}

function intersectsBounds(
  entry: Pick<MapArtLoadedPlacement, "x" | "y" | "width" | "height">,
  bounds: MapArtWorldBounds,
): boolean {
  return (
    entry.x < bounds.x + bounds.width &&
    entry.x + entry.width > bounds.x &&
    entry.y < bounds.y + bounds.height &&
    entry.y + entry.height > bounds.y
  );
}

function toTitleLabel(id: string): string {
  return id
    .split(/[-_]+/g)
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getLayerEntries(
  layer: MapArtLayer,
  placements: MapArtPlacement[] | undefined,
  revision?: number | string,
  surfaceThemeId?: MapArtSurfaceThemeId,
): MapArtLoadedPlacement[] {
  return (placements ?? []).filter(isUsablePlacement).map((placement) => ({
    ...placement,
    key: getMapArtTextureKey(layer, placement.id, revision),
    layer,
    ...(surfaceThemeId ? { surfaceThemeId } : {}),
  }));
}

function isUsablePlacement(placement: MapArtPlacement): boolean {
  return (
    placement.enabled !== false &&
    typeof placement.id === "string" &&
    placement.id.trim().length > 0 &&
    typeof placement.url === "string" &&
    placement.url.trim().length > 0 &&
    Number.isFinite(placement.x) &&
    Number.isFinite(placement.y) &&
    Number.isFinite(placement.width) &&
    Number.isFinite(placement.height) &&
    placement.width > 0 &&
    placement.height > 0
  );
}
