import type { MapArtSurfaceThemeId } from "../assets/MapArt";
import { containsNormalizedPoint, getCollisionShapesForTheme, getCollisionThemeId } from "./BiomeCollisionShapes";
import type { TileCollisionBounds, TileCollisionGrid } from "./TileCollision";

export interface CreateBiomeCollisionGridOptions {
  tileWidth?: number;
  tileHeight?: number;
}

const DefaultTileSize = 64;

export function createBiomeCollisionGrid(
  surfaceThemeId: MapArtSurfaceThemeId | undefined,
  bounds: TileCollisionBounds,
  options: CreateBiomeCollisionGridOptions = {},
): TileCollisionGrid | null {
  const themeId = getCollisionThemeId(surfaceThemeId);
  if (!themeId) return null;

  const tileWidth = options.tileWidth ?? DefaultTileSize;
  const tileHeight = options.tileHeight ?? tileWidth;
  const width = Math.ceil(bounds.width / tileWidth);
  const height = Math.ceil(bounds.height / tileHeight);
  const shapes = getCollisionShapesForTheme(themeId);
  const data = Array.from({ length: width * height }, (_, index) => {
    const tileX = index % width;
    const tileY = Math.floor(index / width);
    const u = (tileX + 0.5) / width;
    const v = (tileY + 0.5) / height;
    return shapes.some((shape) => containsNormalizedPoint(shape, u, v)) ? 1 : 0;
  });

  return {
    originX: bounds.x,
    originY: bounds.y,
    width,
    height,
    tileWidth,
    tileHeight,
    data,
  };
}
