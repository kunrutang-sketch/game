export type ParticlePresetId = "inkDrop" | "swordQi" | "spark" | "healing" | "poisonMist";

export type ParticlePreset = {
  id: ParticlePresetId;
  colors: number[];
  alpha: { from: number; to: number };
  scale: { from: number; to: number };
  speed: { min: number; max: number };
  lifeMs: { min: number; max: number };
  spreadRadians: number;
  blendMode: "normal" | "add" | "multiply";
};

export const ParticlePresets: Record<ParticlePresetId, ParticlePreset> = {
  inkDrop: {
    id: "inkDrop",
    colors: [0x11100e, 0x2a241f, 0x433a31],
    alpha: { from: 0.42, to: 0 },
    scale: { from: 0.2, to: 0.42 },
    speed: { min: 18, max: 88 },
    lifeMs: { min: 420, max: 900 },
    spreadRadians: Math.PI * 2,
    blendMode: "multiply",
  },
  swordQi: {
    id: "swordQi",
    colors: [0xf3eee2, 0xf3dfab, 0xb8dce2],
    alpha: { from: 0.76, to: 0 },
    scale: { from: 0.12, to: 0.28 },
    speed: { min: 80, max: 210 },
    lifeMs: { min: 220, max: 520 },
    spreadRadians: Math.PI * 0.7,
    blendMode: "add",
  },
  spark: {
    id: "spark",
    colors: [0xe8874b, 0xf3dfab, 0xffb08a],
    alpha: { from: 0.86, to: 0 },
    scale: { from: 0.1, to: 0.22 },
    speed: { min: 70, max: 190 },
    lifeMs: { min: 180, max: 420 },
    spreadRadians: Math.PI * 1.2,
    blendMode: "add",
  },
  healing: {
    id: "healing",
    colors: [0xf3dfab, 0xf8efdc, 0xa8d8bd],
    alpha: { from: 0.72, to: 0 },
    scale: { from: 0.12, to: 0.34 },
    speed: { min: 24, max: 92 },
    lifeMs: { min: 560, max: 1100 },
    spreadRadians: Math.PI * 2,
    blendMode: "add",
  },
  poisonMist: {
    id: "poisonMist",
    colors: [0x71b36b, 0x7f4fa8, 0xa8d8bd],
    alpha: { from: 0.46, to: 0 },
    scale: { from: 0.18, to: 0.56 },
    speed: { min: 16, max: 98 },
    lifeMs: { min: 620, max: 1240 },
    spreadRadians: Math.PI * 2,
    blendMode: "add",
  },
};
