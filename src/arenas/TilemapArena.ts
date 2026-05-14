import Phaser from "phaser";
import { Arena, type MapRouteAnchor, type MapSpawnRegion } from "./Arena";
import { DefaultBambooArenaBackgroundId, type ArenaBackgroundId } from "../assets/BackgroundArt";
import {
  SurvivalMapLayerNames,
  SurvivalTilemapKey,
  SurvivalTilesetImageKey,
  SurvivalTilesetName,
} from "../assets/SurvivalMap";
import { FirstRouteBeaconDistance } from "../game/MapEncounterPlacement";
import {
  getEnabledMapArtEntries,
  getMapArtRouteAnchors,
  getMapArtSurfaceThemeIdForBackground,
  NightReignArtManifestKey,
  selectMapArtStreamingEntries,
  type MapArtLoadedPlacement,
  type MapArtManifest,
} from "../assets/MapArt";
import {
  createTileCollisionGridFromTiledMap,
  isTileCollisionPointWalkable,
  mergeTileCollisionGrids,
  resolveTileCollisionMovement,
  type TileCollisionPoint,
  type TileCollisionGrid,
  type TiledMapData,
} from "../game/TileCollision";
import { createBiomeCollisionGrid } from "../game/BiomeCollision";
import type { Player } from "../entities/Player";
import { isSceneLoaderBusy } from "../utils/SceneLoaderState";

type TilemapObject = {
  name?: string;
  type?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
};

type TileLayerDataTile = {
  index?: number;
};

type TilemapLayerDataSource = Phaser.Tilemaps.TilemapLayer & {
  layer?: {
    width?: number;
    height?: number;
    baseTileWidth?: number;
    baseTileHeight?: number;
    data?: TileLayerDataTile[][];
  };
};

type CollisionTile = {
  collides?: boolean;
  index?: number;
  properties?: {
    collides?: boolean;
  };
};

type TilemapLayerWithWorldLookup = Phaser.Tilemaps.TilemapLayer & {
  getTileAtWorldXY(worldX: number, worldY: number, nonNull?: boolean): CollisionTile | null;
};

export interface MapArtDebugEntry {
  id: string;
  key: string;
  layer: MapArtLoadedPlacement["layer"];
  x: number;
  y: number;
  width: number;
  height: number;
  depth?: number;
  alpha?: number;
  textureExists: boolean;
  imageCreated: boolean;
  imageVisible?: boolean;
  imageX?: number;
  imageY?: number;
  imageDisplayWidth?: number;
  imageDisplayHeight?: number;
}

const PendingGlobalMapArtTextureKeys = new Set<string>();
const MapArtStreamingPadding = 1536;
const MapArtStreamingBatchSize = 12;
const MapArtCoreBaseBatchSize = 4;
const MapArtOverlayBatchSize = 8;
const InitialMapArtWarmupPadding = 2200;
const InitialMapArtWarmupBatchSize = 24;
const MapArtWarmupAttemptCount = 90;
const MapArtWarmupIntervalMs = 80;
const MapArtTestAttemptCount = 600;
const MapArtTestIntervalMs = 100;

/** Large survival arena backed by an editable Tiled JSON map and a collision layer. */
export class TilemapArena extends Arena {
  private map: Phaser.Tilemaps.Tilemap | null = null;
  private collisionLayer: Phaser.Tilemaps.TilemapLayer | null = null;
  private collisionGrid: TileCollisionGrid | null = null;
  private lastWalkablePoint: TileCollisionPoint | null = null;
  private mapArtEntries: MapArtLoadedPlacement[] = [];
  private mapArtImages = new Map<string, Phaser.GameObjects.Image>();
  private pendingMapArtTextureKeys = new Set<string>();
  private hasDeferredBaseMapArt = false;
  private mapArtLoadInProgress = false;
  private mapArtLoadRetryScheduled = false;

  constructor(
    scene: Phaser.Scene,
    arena: Phaser.Geom.Rectangle,
    private readonly configuredBackgroundId: ArenaBackgroundId = DefaultBambooArenaBackgroundId,
  ) {
    super(scene, arena);
  }

  createGround(): void {
    this.map = this.scene.make.tilemap({ key: SurvivalTilemapKey });
    const tileset = this.map.addTilesetImage(SurvivalTilesetName, SurvivalTilesetImageKey);

    if (!tileset) {
      this.createImageBackground(this.configuredBackgroundId);
      return;
    }

    const ground = this.map.createLayer(SurvivalMapLayerNames.ground, tileset, this.arena.x, this.arena.y);
    ground?.setDepth(-28);

    const decals = this.map.createLayer(SurvivalMapLayerNames.decals, tileset, this.arena.x, this.arena.y);
    decals?.setDepth(-18);

    this.collisionLayer = this.map.createLayer(SurvivalMapLayerNames.collision, tileset, this.arena.x, this.arena.y);
    this.collisionLayer?.setDepth(-9).setCollisionByProperty({ collides: true });
    const tiledCollisionGrid = this.createCollisionGrid(this.collisionLayer);
    const surfaceThemeId = getMapArtSurfaceThemeIdForBackground(this.configuredBackgroundId);
    const biomeCollisionGrid = createBiomeCollisionGrid(surfaceThemeId, this.arena, {
      tileWidth: this.map.tileWidth,
      tileHeight: this.map.tileHeight,
    });
    this.collisionGrid = mergeTileCollisionGrids(tiledCollisionGrid, biomeCollisionGrid);
    const artManifest = this.createMapArt();
    if (artManifest) {
      const tileAlpha = artManifest.tileLayerAlpha ?? 0.14;
      ground?.setAlpha(this.clampAlpha(this.hasDeferredBaseMapArt ? Math.max(tileAlpha, 0.1) : tileAlpha));
      decals?.setAlpha(this.clampAlpha(artManifest.decalLayerAlpha ?? 0.2));
      this.collisionLayer
        ?.setAlpha(this.clampAlpha(artManifest.collisionLayerAlpha ?? 0))
        .setVisible(artManifest.showCollisionLayer === true);
    }

    const border = this.scene.add.graphics().setDepth(-7);
    border.lineStyle(4, 0x262018, 0.55);
    border.strokeRect(this.arena.x + 10, this.arena.y + 10, this.arena.width - 20, this.arena.height - 20);
  }

  createDecorations(): void {
    const pois = this.getObjects(SurvivalMapLayerNames.pointsOfInterest);
    for (const poi of pois) {
      const position = this.getObjectCenter(poi);
      if (!poi.name || !position) continue;
      this.scene.add
        .text(position.x, position.y - 26, poi.name, {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "22px",
          color: "#33281d",
          stroke: "#e5dcc6",
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(-4)
        .setAlpha(0.68);
    }
  }

  createTitle(): void {
    this.scene.add
      .text(-110, -260, "黑夜江湖", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "34px",
        color: "#33281d",
      })
      .setAlpha(0.62);
  }

  getSpawnRegions(): MapSpawnRegion[] {
    return this.getObjects(SurvivalMapLayerNames.spawnRegions)
      .map((object, index) => {
        const position = this.getObjectCenter(object);
        if (!position) return null;
        const id = object.name ?? `spawn_${index + 1}`;
        const width = typeof object.width === "number" ? object.width : 0;
        const height = typeof object.height === "number" ? object.height : 0;
        const spawnPosition = this.findSpawnExitPosition(position, width, height);
        return {
          id,
          label: this.formatObjectLabel(id),
          ...spawnPosition,
          width,
          height,
          role: this.getSpawnRegionRole(id),
        };
      })
      .filter((region): region is MapSpawnRegion => region !== null);
  }

  getCollisionLayer(): Phaser.Tilemaps.TilemapLayer | null {
    return this.collisionLayer;
  }

  isPointWalkable(x: number, y: number): boolean {
    const clearance = 24;
    const probes = [
      [0, 0],
      [-clearance, 0],
      [clearance, 0],
      [0, -clearance],
      [0, clearance],
      [-clearance * 0.72, -clearance * 0.72],
      [clearance * 0.72, -clearance * 0.72],
      [-clearance * 0.72, clearance * 0.72],
      [clearance * 0.72, clearance * 0.72],
    ];

    const grid = this.collisionGrid;
    if (grid) {
      return isTileCollisionPointWalkable(grid, x, y);
    }

    const layer = this.collisionLayer as TilemapLayerWithWorldLookup | null;
    if (!layer) return true;

    return probes.every(([dx, dy]) => {
      const tile = layer.getTileAtWorldXY(x + dx, y + dy) as CollisionTile | null;
      return !tile || ((tile.index ?? -1) <= 0 && !tile.collides && !tile.properties?.collides);
    });
  }

  getRouteAnchors(): MapRouteAnchor[] {
    const tiledAnchors = this.getObjects(SurvivalMapLayerNames.pointsOfInterest)
      .map((object, index) => {
        const position = this.getObjectCenter(object);
        if (!position) return null;
        const width = typeof object.width === "number" ? object.width : 0;
        const height = typeof object.height === "number" ? object.height : 0;
        const anchorPosition = this.findSpawnExitPosition(position, width, height);
        return {
          id: object.name ?? `poi_${index + 1}`,
          label: object.name ?? `地点 ${index + 1}`,
          ...anchorPosition,
        };
      })
      .filter((anchor): anchor is MapRouteAnchor => anchor !== null);
    const mapArtAnchors = getMapArtRouteAnchors(this.mapArtEntries, { limit: 8 })
      .map((anchor) => {
        const position = this.findSpawnExitPosition(anchor, 384, 384);
        return {
          id: anchor.id,
          label: anchor.label,
          ...position,
        };
      })
      .filter((anchor) => this.isInsideRouteBounds(anchor));

    return [...tiledAnchors, ...mapArtAnchors];
  }

  update(player: Player, _time: number, _delta: number): void {
    this.updateMapArtStreaming();
    this.resolvePlayerCollision(player);
  }

  preloadMapArtAround(x: number, y: number): Promise<string> {
    return this.preloadMapArtInBounds(
      x,
      y,
      InitialMapArtWarmupPadding,
      InitialMapArtWarmupBatchSize,
      MapArtWarmupAttemptCount,
      MapArtWarmupIntervalMs,
    );
  }

  async preloadMapArtForTest(x: number, y: number, padding = 1024, limit = 16): Promise<string> {
    if (!import.meta.env.DEV) return "unavailable outside dev";
    return this.preloadMapArtInBounds(x, y, padding, limit, MapArtTestAttemptCount, MapArtTestIntervalMs);
  }

  private async preloadMapArtInBounds(
    x: number,
    y: number,
    padding: number,
    limit: number,
    attempts: number,
    intervalMs: number,
  ): Promise<string> {
    if (this.mapArtEntries.length === 0) return "no map art";
    if (!Number.isFinite(x) || !Number.isFinite(y)) return `invalid position: ${x}, ${y}`;
    const bounds = {
      x: x - padding,
      y: y - padding,
      width: padding * 2,
      height: padding * 2,
    };

    for (let attempt = 0; attempt < attempts; attempt++) {
      this.syncLoadedMapArtImages();
      const unreadyEntries = this.getUnreadyMapArtEntries(bounds, limit);
      if (unreadyEntries.length === 0) {
        this.syncLoadedMapArtImages();
        return `ready after ${attempt + 1} checks`;
      }

      const entriesToLoad = this.getMapArtStreamingEntries(bounds, limit);
      if (entriesToLoad.length > 0 && !this.mapArtLoadInProgress && !isSceneLoaderBusy(this.scene)) {
        this.startMapArtStreaming(entriesToLoad);
      }

      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, intervalMs);
      });
    }

    this.syncLoadedMapArtImages();
    const remainingEntries = this.getUnreadyMapArtEntries(bounds, limit);
    if (remainingEntries.length === 0) return "ready after final sync";
    const remainingIds = remainingEntries
      .slice(0, 4)
      .map((entry) => entry.id)
      .join(", ");
    return `timeout with ${remainingEntries.length} visible entries still pending: ${remainingIds}`;
  }

  getMapArtDebugForTest(x?: number, y?: number, padding = 1024): MapArtDebugEntry[] {
    if (!import.meta.env.DEV) return [];
    const hasBounds = Number.isFinite(x) && Number.isFinite(y);
    const bounds =
      hasBounds && typeof x === "number" && typeof y === "number"
        ? { x: x - padding, y: y - padding, width: padding * 2, height: padding * 2 }
        : null;

    return this.mapArtEntries
      .filter((entry) => !bounds || this.entryIntersectsBounds(entry, bounds))
      .map((entry) => {
        const image = this.mapArtImages.get(entry.key);
        return {
          id: entry.id,
          key: entry.key,
          layer: entry.layer,
          x: entry.x,
          y: entry.y,
          width: entry.width,
          height: entry.height,
          depth: entry.depth,
          alpha: entry.alpha,
          textureExists: this.scene.textures.exists(entry.key),
          imageCreated: Boolean(image),
          ...(image
            ? {
                imageVisible: image.visible,
                imageX: image.x,
                imageY: image.y,
                imageDisplayWidth: image.displayWidth,
                imageDisplayHeight: image.displayHeight,
              }
            : {}),
        };
      });
  }

  private getObjects(layerName: string): TilemapObject[] {
    const objectLayer = this.map?.getObjectLayer(layerName);
    return objectLayer?.objects ?? [];
  }

  private createMapArt(): MapArtManifest | null {
    const manifest = this.scene.cache.json.get(NightReignArtManifestKey) as MapArtManifest | undefined;
    const surfaceThemeId = getMapArtSurfaceThemeIdForBackground(this.configuredBackgroundId);
    this.mapArtEntries = getEnabledMapArtEntries(manifest, { surfaceThemeId }).filter(
      (entry) =>
        entry.layer === "base" ||
        entry.surfaceThemeId === surfaceThemeId ||
        (surfaceThemeId === "grass" && entry.surfaceThemeId === undefined),
    );
    this.hasDeferredBaseMapArt = this.mapArtEntries.some(
      (entry) => entry.layer === "base" && !this.scene.textures.exists(entry.key),
    );
    if (!manifest || this.mapArtEntries.length === 0) return null;

    for (const entry of this.mapArtEntries) {
      if (this.scene.textures.exists(entry.key)) {
        this.createMapArtImage(entry);
      }
    }

    this.updateMapArtStreaming();
    return manifest;
  }

  private createMapArtImage(entry: MapArtLoadedPlacement): Phaser.GameObjects.Image {
    const existing = this.mapArtImages.get(entry.key);
    if (existing) return existing;

    const image = this.scene.add
      .image(entry.x, entry.y, entry.key)
      .setOrigin(0, 0)
      .setDepth(entry.depth ?? this.getDefaultMapArtDepth(entry.layer))
      .setAlpha(this.clampAlpha(entry.alpha ?? 1));
    image.displayWidth = entry.width;
    image.displayHeight = entry.height;
    this.mapArtImages.set(entry.key, image);
    return image;
  }

  private updateMapArtStreaming(): void {
    if (this.mapArtEntries.length === 0 || this.mapArtLoadInProgress) return;

    const view = this.scene.cameras.main.worldView;
    const viewBounds = { x: view.x, y: view.y, width: view.width, height: view.height };
    const paddedBounds = {
      x: view.x - MapArtStreamingPadding,
      y: view.y - MapArtStreamingPadding,
      width: view.width + MapArtStreamingPadding * 2,
      height: view.height + MapArtStreamingPadding * 2,
    };
    const entriesToLoad = this.getMapArtStreamingEntriesForView(viewBounds, paddedBounds);

    if (entriesToLoad.length === 0) return;
    if (isSceneLoaderBusy(this.scene)) {
      this.scheduleMapArtStreamingRetry();
      return;
    }

    this.startMapArtStreaming(entriesToLoad);
  }

  private getMapArtStreamingEntriesForView(
    viewBounds: { x: number; y: number; width: number; height: number },
    paddedBounds: { x: number; y: number; width: number; height: number },
  ) {
    const selected: MapArtLoadedPlacement[] = [];
    const selectedKeys = new Set<string>();
    const appendEntries = (entries: MapArtLoadedPlacement[]) => {
      for (const entry of entries) {
        if (selectedKeys.has(entry.key) || selected.length >= MapArtStreamingBatchSize) continue;
        selectedKeys.add(entry.key);
        selected.push(entry);
      }
    };

    const unselectedEntries = (predicate: (entry: MapArtLoadedPlacement) => boolean) =>
      this.mapArtEntries.filter((entry) => !selectedKeys.has(entry.key) && predicate(entry));

    appendEntries(
      this.getMapArtStreamingEntries(
        viewBounds,
        MapArtCoreBaseBatchSize,
        unselectedEntries((entry) => entry.layer === "base"),
      ),
    );

    appendEntries(
      this.getMapArtStreamingEntries(
        paddedBounds,
        MapArtOverlayBatchSize,
        unselectedEntries((entry) => entry.layer === "poi" || entry.layer === "prop"),
      ),
    );

    appendEntries(
      this.getMapArtStreamingEntries(
        paddedBounds,
        MapArtStreamingBatchSize - selected.length,
        unselectedEntries((entry) => entry.layer === "base" || entry.layer === "chunk"),
      ),
    );

    return selected;
  }

  private getMapArtStreamingEntries(
    bounds: { x: number; y: number; width: number; height: number },
    limit: number,
    entries: readonly MapArtLoadedPlacement[] = this.mapArtEntries,
  ) {
    this.syncLoadedMapArtImages();
    return selectMapArtStreamingEntries(entries, {
      bounds,
      limit,
      textureExists: (key) => this.scene.textures.exists(key),
      loadedTextureKeys: new Set(this.mapArtImages.keys()),
      pendingTextureKeys: this.pendingMapArtTextureKeys,
      pendingGlobalTextureKeys: PendingGlobalMapArtTextureKeys,
    });
  }

  private getUnreadyMapArtEntries(bounds: { x: number; y: number; width: number; height: number }, limit: number) {
    this.syncLoadedMapArtImages();
    return selectMapArtStreamingEntries(this.mapArtEntries, {
      bounds,
      limit,
      textureExists: (key) => this.scene.textures.exists(key),
      loadedTextureKeys: new Set(this.mapArtImages.keys()),
    });
  }

  private entryIntersectsBounds(
    entry: Pick<MapArtLoadedPlacement, "x" | "y" | "width" | "height">,
    bounds: { x: number; y: number; width: number; height: number },
  ): boolean {
    return (
      entry.x < bounds.x + bounds.width &&
      entry.x + entry.width > bounds.x &&
      entry.y < bounds.y + bounds.height &&
      entry.y + entry.height > bounds.y
    );
  }

  private syncLoadedMapArtImages() {
    for (const entry of this.mapArtEntries) {
      if (this.scene.textures.exists(entry.key)) {
        this.createMapArtImage(entry);
      }
    }
  }

  private startMapArtStreaming(entriesToLoad: MapArtLoadedPlacement[]) {
    this.mapArtLoadInProgress = true;
    const queuedEntries: MapArtLoadedPlacement[] = [];
    for (const entry of entriesToLoad) {
      if (
        this.scene.textures.exists(entry.key) ||
        this.pendingMapArtTextureKeys.has(entry.key) ||
        PendingGlobalMapArtTextureKeys.has(entry.key)
      ) {
        continue;
      }
      this.pendingMapArtTextureKeys.add(entry.key);
      PendingGlobalMapArtTextureKeys.add(entry.key);
      this.scene.load.image(entry.key, entry.url);
      queuedEntries.push(entry);
    }
    if (queuedEntries.length === 0) {
      this.mapArtLoadInProgress = false;
      return;
    }
    this.scene.load.once("complete", () => {
      this.scene.time.delayedCall(16, () => {
        for (const entry of queuedEntries) {
          this.pendingMapArtTextureKeys.delete(entry.key);
          PendingGlobalMapArtTextureKeys.delete(entry.key);
          if (this.scene.textures.exists(entry.key)) {
            this.createMapArtImage(entry);
          }
        }
        this.mapArtLoadInProgress = false;
      });
    });
    this.scene.load.start();
  }

  private scheduleMapArtStreamingRetry() {
    if (this.mapArtLoadRetryScheduled) return;
    this.mapArtLoadRetryScheduled = true;
    this.scene.time.delayedCall(140, () => {
      this.mapArtLoadRetryScheduled = false;
      this.updateMapArtStreaming();
    });
  }

  private getDefaultMapArtDepth(layer: MapArtLoadedPlacement["layer"]): number {
    if (layer === "base") return -29;
    if (layer === "chunk") return -17;
    if (layer === "poi") return -16;
    return -8;
  }

  private clampAlpha(value: number): number {
    return Phaser.Math.Clamp(value, 0, 1);
  }

  private createCollisionGrid(layer: Phaser.Tilemaps.TilemapLayer | null): TileCollisionGrid | null {
    const layerData = (layer as TilemapLayerDataSource | null)?.layer;
    if (layerData?.data && layerData.data.length > 0) {
      const width = layerData.width ?? layerData.data[0]?.length ?? 0;
      const height = layerData.height ?? layerData.data.length;
      if (width > 0 && height > 0) {
        return {
          originX: this.arena.x,
          originY: this.arena.y,
          width,
          height,
          tileWidth: layerData.baseTileWidth ?? this.map?.tileWidth ?? 64,
          tileHeight: layerData.baseTileHeight ?? this.map?.tileHeight ?? 64,
          data: layerData.data.flatMap((row) => row.map((tile) => tile.index ?? -1)),
        };
      }
    }

    const raw = this.scene.cache.json.get(SurvivalTilemapKey) as TiledMapData | undefined;
    return createTileCollisionGridFromTiledMap(raw, {
      layerName: SurvivalMapLayerNames.collision,
      originX: this.arena.x,
      originY: this.arena.y,
    });
  }

  private resolvePlayerCollision(player: Player): void {
    const grid = this.collisionGrid;
    if (!grid) return;

    const current = { x: player.body.x, y: player.body.y };
    if (isTileCollisionPointWalkable(grid, current.x, current.y)) {
      this.lastWalkablePoint = current;
      return;
    }

    const previous = this.lastWalkablePoint ?? current;
    const resolved = resolveTileCollisionMovement(grid, previous, current);
    player.body.setPosition(resolved.x, resolved.y);
    player.setVelocity(0, 0);
    if (isTileCollisionPointWalkable(grid, resolved.x, resolved.y)) {
      this.lastWalkablePoint = resolved;
    }
  }

  private findSpawnExitPosition(
    center: Pick<MapRouteAnchor, "x" | "y">,
    width: number,
    height: number,
  ): Pick<MapRouteAnchor, "x" | "y"> {
    if (this.hasLongWalkableRay(center)) return center;

    const maxRadius = Math.max(width, height, 384);
    const step = 32;
    for (let radius = step; radius <= maxRadius; radius += step) {
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 12) {
        const point = {
          x: center.x + Math.cos(angle) * radius,
          y: center.y + Math.sin(angle) * radius,
        };
        if (!this.isPointWalkable(point.x, point.y)) continue;
        if (this.hasLongWalkableRay(point)) return point;
      }
    }

    return center;
  }

  private hasLongWalkableRay(from: Pick<MapRouteAnchor, "x" | "y">): boolean {
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 24) {
      const to = {
        x: from.x + Math.cos(angle) * FirstRouteBeaconDistance,
        y: from.y + Math.sin(angle) * FirstRouteBeaconDistance,
      };
      if (!this.isInsideRouteBounds(to)) continue;
      if (this.isStraightPathWalkable(from, to)) return true;
    }
    return false;
  }

  private isStraightPathWalkable(from: Pick<MapRouteAnchor, "x" | "y">, to: Pick<MapRouteAnchor, "x" | "y">): boolean {
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.max(1, Math.ceil(distance / 64));
    for (let i = 1; i <= steps; i++) {
      const amount = i / steps;
      const x = from.x + (to.x - from.x) * amount;
      const y = from.y + (to.y - from.y) * amount;
      if (!this.isPointWalkable(x, y)) return false;
    }
    return true;
  }

  private isInsideRouteBounds(point: Pick<MapRouteAnchor, "x" | "y">): boolean {
    const margin = 220;
    return (
      point.x >= this.arena.x + margin &&
      point.x <= this.arena.x + this.arena.width - margin &&
      point.y >= this.arena.y + margin &&
      point.y <= this.arena.y + this.arena.height - margin
    );
  }

  private getObjectCenter(object: TilemapObject | undefined): { x: number; y: number } | null {
    if (!object || typeof object.x !== "number" || typeof object.y !== "number") return null;

    const width = typeof object.width === "number" ? object.width : 0;
    const height = typeof object.height === "number" ? object.height : 0;
    return {
      x: this.arena.x + object.x + width / 2,
      y: this.arena.y + object.y + height / 2,
    };
  }

  private getSpawnRegionRole(id: string): MapSpawnRegion["role"] {
    if (id === "solo_start") return "solo";
    if (id.startsWith("player_spawn")) return "player";
    return "generic";
  }

  private formatObjectLabel(id: string): string {
    return id
      .split("_")
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }
}
