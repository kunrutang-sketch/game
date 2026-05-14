import { describe, expect, it } from "vitest";
import { createBiomeCollisionGrid } from "../BiomeCollision";
import { isTileCollisionPointWalkable } from "../TileCollision";

const WorldBounds = { x: -3072, y: -3072, width: 6144, height: 6144 };
const SourceImageSize = 1254;

describe("BiomeCollision", () => {
  it("keeps Loulan desert collision broad and physical", () => {
    const grid = createBiomeCollisionGrid("desert", WorldBounds);

    expect(grid).not.toBeNull();
    expect(isWalkable(grid, pointFromSourceImage(625, 625))).toBe(true);
    expect(isWalkable(grid, pointFromSourceImage(535, 130))).toBe(false);
    expect(isWalkable(grid, pointFromSourceImage(455, 395))).toBe(false);
    expect(isWalkable(grid, pointFromSourceImage(1120, 180))).toBe(true);
  });

  it("uses natural northeast and Xinjiang snow obstacles instead of ruin-room collision", () => {
    const grid = createBiomeCollisionGrid("snow", WorldBounds);

    expect(grid).not.toBeNull();
    expect(isWalkable(grid, pointFromSourceImage(625, 625))).toBe(true);
    expect(isWalkable(grid, pointFromSourceImage(470, 100))).toBe(false);
    expect(isWalkable(grid, pointFromSourceImage(90, 150))).toBe(false);
    expect(isWalkable(grid, pointFromSourceImage(1070, 260))).toBe(true);
  });

  it("adds rainy canal lane collision without blocking the central combat street", () => {
    const grid = createBiomeCollisionGrid("rainCanal", WorldBounds);

    expect(grid).not.toBeNull();
    expect(isWalkable(grid, pointFromSourceImage(625, 625))).toBe(true);
    expect(isWalkable(grid, pointFromSourceImage(240, 280))).toBe(false);
    expect(isWalkable(grid, pointFromSourceImage(950, 955))).toBe(false);
    expect(isWalkable(grid, pointFromSourceImage(1075, 200))).toBe(true);
  });

  it("does not add biome art collision to grass", () => {
    expect(createBiomeCollisionGrid("grass", WorldBounds)).toBeNull();
  });
});

function pointFromSourceImage(x: number, y: number) {
  return {
    x: WorldBounds.x + (x / SourceImageSize) * WorldBounds.width,
    y: WorldBounds.y + (y / SourceImageSize) * WorldBounds.height,
  };
}

function isWalkable(grid: ReturnType<typeof createBiomeCollisionGrid>, point: { x: number; y: number }) {
  return isTileCollisionPointWalkable(grid, point.x, point.y, 0);
}
