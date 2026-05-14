import type { MapArtSurfaceThemeId } from "../assets/MapArt";

export type CollisionThemeId = "desert" | "snow" | "rainCanal";
export type NormalizedPoint = readonly [number, number];

export type CollisionShape =
  | {
      type: "rect";
      x: number;
      y: number;
      width: number;
      height: number;
    }
  | {
      type: "ellipse";
      cx: number;
      cy: number;
      rx: number;
      ry: number;
    }
  | {
      type: "polygon";
      points: readonly NormalizedPoint[];
    };

export const DesertLoulanCollisionShapes: readonly CollisionShape[] = [
  rect(0.22, 0.1, 0.18, 0.05),
  rect(0.39, 0.06, 0.07, 0.13),
  rect(0.57, 0.06, 0.07, 0.13),
  rect(0.64, 0.1, 0.17, 0.05),
  rect(0.03, 0.26, 0.18, 0.05),
  rect(0.03, 0.26, 0.05, 0.17),
  rect(0.17, 0.29, 0.05, 0.14),
  rect(0.05, 0.4, 0.14, 0.04),
  rect(0.73, 0.25, 0.17, 0.05),
  rect(0.73, 0.25, 0.05, 0.16),
  rect(0.86, 0.28, 0.05, 0.14),
  rect(0.76, 0.4, 0.13, 0.04),
  rect(0.05, 0.44, 0.12, 0.15),
  rect(0.84, 0.46, 0.11, 0.14),
  rect(0.0, 0.64, 0.23, 0.04),
  rect(0.77, 0.64, 0.19, 0.04),
  rect(0.42, 0.68, 0.05, 0.13),
  rect(0.54, 0.68, 0.05, 0.13),
  rect(0.46, 0.75, 0.09, 0.04),
  rect(0.05, 0.77, 0.16, 0.05),
  rect(0.05, 0.77, 0.05, 0.17),
  rect(0.17, 0.8, 0.05, 0.14),
  rect(0.07, 0.93, 0.13, 0.04),
  rect(0.75, 0.77, 0.17, 0.05),
  rect(0.75, 0.77, 0.05, 0.17),
  rect(0.88, 0.79, 0.05, 0.15),
  rect(0.77, 0.93, 0.13, 0.04),
  ellipse(0.36, 0.32, 0.04, 0.045),
  ellipse(0.71, 0.84, 0.045, 0.04),
  ellipse(0.55, 0.47, 0.04, 0.035),
  ellipse(0.31, 0.59, 0.05, 0.035),
  ellipse(0.39, 0.95, 0.04, 0.03),
];

export const SnowMountainCollisionShapes: readonly CollisionShape[] = [
  polygon([
    [0.25, 0.0],
    [0.57, 0.0],
    [0.58, 0.1],
    [0.49, 0.16],
    [0.33, 0.17],
    [0.24, 0.08],
  ]),
  polygon([
    [0.62, 0.12],
    [0.76, 0.1],
    [0.82, 0.2],
    [0.74, 0.28],
    [0.64, 0.27],
  ]),
  polygon([
    [0.55, 0.43],
    [0.78, 0.4],
    [0.91, 0.54],
    [0.77, 0.65],
    [0.58, 0.58],
  ]),
  polygon([
    [0.81, 0.66],
    [1.0, 0.61],
    [1.0, 0.81],
    [0.91, 0.78],
    [0.83, 0.73],
  ]),
  polygon([
    [0.48, 0.84],
    [0.72, 0.81],
    [0.78, 0.94],
    [0.62, 1.0],
    [0.46, 0.96],
  ]),
  ellipse(0.06, 0.12, 0.08, 0.1),
  ellipse(0.05, 0.41, 0.08, 0.08),
  ellipse(0.42, 0.36, 0.09, 0.08),
  ellipse(0.73, 0.52, 0.08, 0.08),
  ellipse(0.08, 0.78, 0.09, 0.11),
  ellipse(0.38, 0.92, 0.09, 0.08),
  ellipse(0.9, 0.1, 0.1, 0.07),
  rect(0.14, 0.1, 0.06, 0.18),
  rect(0.88, 0.66, 0.08, 0.18),
  rect(0.17, 0.34, 0.09, 0.035),
  rect(0.5, 0.56, 0.13, 0.035),
  ellipse(0.22, 0.52, 0.045, 0.035),
  ellipse(0.29, 0.73, 0.04, 0.035),
];

export const RainCanalCollisionShapes: readonly CollisionShape[] = [
  rect(0.08, 0.22, 0.28, 0.045),
  rect(0.48, 0.22, 0.44, 0.045),
  rect(0.18, 0.34, 0.045, 0.22),
  rect(0.18, 0.68, 0.045, 0.22),
  rect(0.72, 0.32, 0.045, 0.2),
  rect(0.72, 0.64, 0.045, 0.24),
  rect(0.34, 0.76, 0.28, 0.04),
  rect(0.73, 0.76, 0.18, 0.04),
  ellipse(0.39, 0.38, 0.045, 0.035),
  ellipse(0.62, 0.58, 0.04, 0.032),
  ellipse(0.1, 0.72, 0.05, 0.04),
  ellipse(0.88, 0.43, 0.045, 0.036),
];

export function getCollisionThemeId(surfaceThemeId: MapArtSurfaceThemeId | undefined): CollisionThemeId | null {
  if (surfaceThemeId === "desert") return "desert";
  if (surfaceThemeId === "snow") return "snow";
  if (surfaceThemeId === "rainCanal") return "rainCanal";
  return null;
}

export function getCollisionShapesForTheme(themeId: CollisionThemeId): readonly CollisionShape[] {
  if (themeId === "desert") return DesertLoulanCollisionShapes;
  if (themeId === "rainCanal") return RainCanalCollisionShapes;
  return SnowMountainCollisionShapes;
}

export function containsNormalizedPoint(shape: CollisionShape, u: number, v: number): boolean {
  switch (shape.type) {
    case "rect":
      return u >= shape.x && u <= shape.x + shape.width && v >= shape.y && v <= shape.y + shape.height;
    case "ellipse": {
      const dx = (u - shape.cx) / shape.rx;
      const dy = (v - shape.cy) / shape.ry;
      return dx * dx + dy * dy <= 1;
    }
    case "polygon":
      return containsPolygonPoint(shape.points, u, v);
  }
}

function containsPolygonPoint(points: readonly NormalizedPoint[], u: number, v: number): boolean {
  let inside = false;
  for (let current = 0, previous = points.length - 1; current < points.length; previous = current++) {
    const [currentX, currentY] = points[current] ?? [0, 0];
    const [previousX, previousY] = points[previous] ?? [0, 0];
    if (currentY > v === previousY > v) continue;

    const intersectX = ((previousX - currentX) * (v - currentY)) / (previousY - currentY) + currentX;
    if (u < intersectX) inside = !inside;
  }
  return inside;
}

function rect(x: number, y: number, width: number, height: number): CollisionShape {
  return { type: "rect", x, y, width, height };
}

function ellipse(cx: number, cy: number, rx: number, ry: number): CollisionShape {
  return { type: "ellipse", cx, cy, rx, ry };
}

function polygon(points: readonly NormalizedPoint[]): CollisionShape {
  return { type: "polygon", points };
}
