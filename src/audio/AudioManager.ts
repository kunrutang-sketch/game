/** 音效管理器：优先播放生成的 WAV 素材，未加载时用 Web Audio 合成兜底。 */

export type SoundId =
  | "whoosh-light"
  | "whoosh-heavy"
  | "impact-flesh"
  | "impact-guard"
  | "impact-parry"
  | "dash"
  | "qi-burst"
  | "poise-break"
  | "enemy-death"
  | "player-hurt"
  | "enemy-death-cry"
  | "player-hurt-cry-default"
  | "player-hurt-cry-female"
  | "player-hurt-cry-monk"
  | "player-hurt-cry-nun"
  | "player-death-cry-default"
  | "player-death-cry-female"
  | "player-death-cry-monk"
  | "player-death-cry-nun"
  | "ink-drop"
  | "counter"
  | "wave-start"
  | "victory"
  | "defeat"
  | "weapon-switch"
  | "enemy-windup"
  | "ui-confirm"
  | "skill-ink-burst"
  | "skill-shadow-step"
  | "skill-ink-rain"
  | "skill-iron-wall"
  | "skill-blade-storm"
  | "skill-phantom-blade"
  | "ultimate-tenThousandSwords"
  | "ultimate-diamondShatter"
  | "ultimate-dragonPierce"
  | "ultimate-skyNetTrap"
  | "ultimate-venomBurst"
  | "ultimate-mercifulLight"
  | "nightlord-phase-inkBlade-2"
  | "nightlord-phase-inkBlade-3"
  | "nightlord-phase-bloodMoonGeneral-2"
  | "nightlord-phase-bloodMoonGeneral-3"
  | "nightlord-phase-bloodMoonGeneral-4"
  | "nightlord-phase-emptyTempleAbbot-2"
  | "nightlord-phase-emptyTempleAbbot-3"
  | "nightlord-phase-emptyTempleAbbot-4"
  | "clutch-heartbeat"
  | "chain-iron"
  | "chain-steel"
  | "chain-diamond"
  | "enemy-range-enter"
  | "hybrid-activate"
  | "recap-grade-S"
  | "recap-grade-A";

export interface AudioPlayOptions {
  /** -1 左声道，1 右声道。 */
  pan?: number;
  /** 世界坐标 x；配合 listenerX/maxPanDistance 自动换算声像。 */
  x?: number;
  listenerX?: number;
  maxPanDistance?: number;
  volume?: number;
  playbackRate?: number;
  ignoreThrottle?: boolean;
}

export interface AudioSettings {
  muted: boolean;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
}

type SoundDefinition = {
  files: string[];
  volume: number;
  volumeJitter: number;
  rateJitter: number;
  cooldownMs: number;
};

type PlaybackParams = {
  pan: number;
  volume: number;
  playbackRate: number;
};

type MusicTrack = {
  title: string;
  root: number;
  scale: number[];
  bpm: number;
  beatsPerPhrase: number;
  trackPhrases: number;
  melody: number[][];
  bass: number[];
  accentBeats: number[];
  leadWave: OscillatorType;
  padWave: OscillatorType;
  leadVolume: number;
  padVolume: number;
  pulseVolume: number;
};

const AudioSettingsKey = "ink-wuxia-audio-settings";
const AssetBase = "/assets/audio/generated";

function variantFiles(id: string, count: number): string[] {
  if (count === 1) return [`${AssetBase}/${id}.wav`];
  return Array.from({ length: count }, (_, i) => `${AssetBase}/${id}-${String(i + 1).padStart(2, "0")}.wav`);
}

const SoundLibrary: Record<SoundId, SoundDefinition> = {
  "whoosh-light": {
    files: variantFiles("whoosh-light", 4),
    volume: 0.82,
    volumeJitter: 0.08,
    rateJitter: 0.05,
    cooldownMs: 28,
  },
  "whoosh-heavy": {
    files: variantFiles("whoosh-heavy", 4),
    volume: 0.9,
    volumeJitter: 0.07,
    rateJitter: 0.04,
    cooldownMs: 54,
  },
  "impact-flesh": {
    files: variantFiles("impact-flesh", 4),
    volume: 0.76,
    volumeJitter: 0.11,
    rateJitter: 0.06,
    cooldownMs: 42,
  },
  "impact-guard": {
    files: variantFiles("impact-guard", 3),
    volume: 0.72,
    volumeJitter: 0.08,
    rateJitter: 0.04,
    cooldownMs: 60,
  },
  "impact-parry": {
    files: variantFiles("impact-parry", 3),
    volume: 0.82,
    volumeJitter: 0.06,
    rateJitter: 0.035,
    cooldownMs: 80,
  },
  dash: { files: variantFiles("dash", 3), volume: 0.68, volumeJitter: 0.08, rateJitter: 0.045, cooldownMs: 45 },
  "qi-burst": {
    files: variantFiles("qi-burst", 4),
    volume: 0.86,
    volumeJitter: 0.06,
    rateJitter: 0.035,
    cooldownMs: 120,
  },
  "poise-break": {
    files: variantFiles("poise-break", 3),
    volume: 0.88,
    volumeJitter: 0.06,
    rateJitter: 0.03,
    cooldownMs: 100,
  },
  "enemy-death": {
    files: variantFiles("enemy-death", 3),
    volume: 0.68,
    volumeJitter: 0.08,
    rateJitter: 0.04,
    cooldownMs: 90,
  },
  "player-hurt": {
    files: variantFiles("player-hurt", 3),
    volume: 0.74,
    volumeJitter: 0.07,
    rateJitter: 0.035,
    cooldownMs: 120,
  },
  "enemy-death-cry": {
    files: variantFiles("enemy-death-cry", 4),
    volume: 0.48,
    volumeJitter: 0.1,
    rateJitter: 0.055,
    cooldownMs: 130,
  },
  "player-hurt-cry-default": {
    files: variantFiles("player-hurt-cry-default", 3),
    volume: 0.38,
    volumeJitter: 0.08,
    rateJitter: 0.04,
    cooldownMs: 260,
  },
  "player-hurt-cry-female": {
    files: variantFiles("player-hurt-cry-female", 3),
    volume: 0.36,
    volumeJitter: 0.08,
    rateJitter: 0.04,
    cooldownMs: 260,
  },
  "player-hurt-cry-monk": {
    files: variantFiles("player-hurt-cry-monk", 3),
    volume: 0.42,
    volumeJitter: 0.08,
    rateJitter: 0.035,
    cooldownMs: 260,
  },
  "player-hurt-cry-nun": {
    files: variantFiles("player-hurt-cry-nun", 3),
    volume: 0.35,
    volumeJitter: 0.08,
    rateJitter: 0.035,
    cooldownMs: 260,
  },
  "player-death-cry-default": {
    files: variantFiles("player-death-cry-default", 2),
    volume: 0.56,
    volumeJitter: 0.03,
    rateJitter: 0.02,
    cooldownMs: 900,
  },
  "player-death-cry-female": {
    files: variantFiles("player-death-cry-female", 2),
    volume: 0.52,
    volumeJitter: 0.03,
    rateJitter: 0.02,
    cooldownMs: 900,
  },
  "player-death-cry-monk": {
    files: variantFiles("player-death-cry-monk", 2),
    volume: 0.62,
    volumeJitter: 0.03,
    rateJitter: 0.018,
    cooldownMs: 900,
  },
  "player-death-cry-nun": {
    files: variantFiles("player-death-cry-nun", 2),
    volume: 0.5,
    volumeJitter: 0.03,
    rateJitter: 0.02,
    cooldownMs: 900,
  },
  "ink-drop": {
    files: variantFiles("ink-drop", 4),
    volume: 0.38,
    volumeJitter: 0.18,
    rateJitter: 0.12,
    cooldownMs: 34,
  },
  counter: { files: variantFiles("counter", 3), volume: 0.6, volumeJitter: 0.08, rateJitter: 0.045, cooldownMs: 42 },
  "wave-start": {
    files: variantFiles("wave-start", 2),
    volume: 0.72,
    volumeJitter: 0.04,
    rateJitter: 0.02,
    cooldownMs: 300,
  },
  victory: { files: variantFiles("victory", 1), volume: 0.82, volumeJitter: 0, rateJitter: 0, cooldownMs: 800 },
  defeat: { files: variantFiles("defeat", 1), volume: 0.82, volumeJitter: 0, rateJitter: 0, cooldownMs: 800 },
  "weapon-switch": {
    files: variantFiles("weapon-switch", 3),
    volume: 0.5,
    volumeJitter: 0.09,
    rateJitter: 0.05,
    cooldownMs: 90,
  },
  "enemy-windup": {
    files: variantFiles("enemy-windup", 3),
    volume: 0.36,
    volumeJitter: 0.12,
    rateJitter: 0.08,
    cooldownMs: 130,
  },
  "ui-confirm": {
    files: variantFiles("ui-confirm", 3),
    volume: 0.52,
    volumeJitter: 0.08,
    rateJitter: 0.05,
    cooldownMs: 80,
  },
  "skill-ink-burst": {
    files: variantFiles("skill-ink-burst", 4),
    volume: 0.9,
    volumeJitter: 0.06,
    rateJitter: 0.03,
    cooldownMs: 150,
  },
  "skill-shadow-step": {
    files: variantFiles("skill-shadow-step", 4),
    volume: 0.74,
    volumeJitter: 0.08,
    rateJitter: 0.045,
    cooldownMs: 70,
  },
  "skill-ink-rain": {
    files: variantFiles("skill-ink-rain", 4),
    volume: 0.72,
    volumeJitter: 0.08,
    rateJitter: 0.04,
    cooldownMs: 120,
  },
  "skill-iron-wall": {
    files: variantFiles("skill-iron-wall", 3),
    volume: 0.82,
    volumeJitter: 0.06,
    rateJitter: 0.03,
    cooldownMs: 150,
  },
  "skill-blade-storm": {
    files: variantFiles("skill-blade-storm", 4),
    volume: 0.86,
    volumeJitter: 0.07,
    rateJitter: 0.04,
    cooldownMs: 130,
  },
  "skill-phantom-blade": {
    files: variantFiles("skill-phantom-blade", 4),
    volume: 0.76,
    volumeJitter: 0.08,
    rateJitter: 0.045,
    cooldownMs: 130,
  },
  "ultimate-tenThousandSwords": {
    files: variantFiles("ultimate-tenThousandSwords", 1),
    volume: 0.92,
    volumeJitter: 0.02,
    rateJitter: 0.012,
    cooldownMs: 900,
  },
  "ultimate-diamondShatter": {
    files: variantFiles("ultimate-diamondShatter", 1),
    volume: 0.94,
    volumeJitter: 0.02,
    rateJitter: 0.012,
    cooldownMs: 900,
  },
  "ultimate-dragonPierce": {
    files: variantFiles("ultimate-dragonPierce", 1),
    volume: 0.9,
    volumeJitter: 0.02,
    rateJitter: 0.012,
    cooldownMs: 900,
  },
  "ultimate-skyNetTrap": {
    files: variantFiles("ultimate-skyNetTrap", 1),
    volume: 0.86,
    volumeJitter: 0.02,
    rateJitter: 0.012,
    cooldownMs: 900,
  },
  "ultimate-venomBurst": {
    files: variantFiles("ultimate-venomBurst", 1),
    volume: 0.88,
    volumeJitter: 0.02,
    rateJitter: 0.012,
    cooldownMs: 900,
  },
  "ultimate-mercifulLight": {
    files: variantFiles("ultimate-mercifulLight", 1),
    volume: 0.82,
    volumeJitter: 0.02,
    rateJitter: 0.012,
    cooldownMs: 900,
  },
  "nightlord-phase-inkBlade-2": {
    files: variantFiles("nightlord-phase-inkBlade-2", 1),
    volume: 0.78,
    volumeJitter: 0.02,
    rateJitter: 0.01,
    cooldownMs: 1200,
  },
  "nightlord-phase-inkBlade-3": {
    files: variantFiles("nightlord-phase-inkBlade-3", 1),
    volume: 0.86,
    volumeJitter: 0.02,
    rateJitter: 0.01,
    cooldownMs: 1200,
  },
  "nightlord-phase-bloodMoonGeneral-2": {
    files: variantFiles("nightlord-phase-bloodMoonGeneral-2", 1),
    volume: 0.82,
    volumeJitter: 0.02,
    rateJitter: 0.01,
    cooldownMs: 1200,
  },
  "nightlord-phase-bloodMoonGeneral-3": {
    files: variantFiles("nightlord-phase-bloodMoonGeneral-3", 1),
    volume: 0.88,
    volumeJitter: 0.02,
    rateJitter: 0.01,
    cooldownMs: 1200,
  },
  "nightlord-phase-bloodMoonGeneral-4": {
    files: variantFiles("nightlord-phase-bloodMoonGeneral-4", 1),
    volume: 0.94,
    volumeJitter: 0.02,
    rateJitter: 0.01,
    cooldownMs: 1200,
  },
  "nightlord-phase-emptyTempleAbbot-2": {
    files: variantFiles("nightlord-phase-emptyTempleAbbot-2", 1),
    volume: 0.8,
    volumeJitter: 0.02,
    rateJitter: 0.01,
    cooldownMs: 1200,
  },
  "nightlord-phase-emptyTempleAbbot-3": {
    files: variantFiles("nightlord-phase-emptyTempleAbbot-3", 1),
    volume: 0.84,
    volumeJitter: 0.02,
    rateJitter: 0.01,
    cooldownMs: 1200,
  },
  "nightlord-phase-emptyTempleAbbot-4": {
    files: variantFiles("nightlord-phase-emptyTempleAbbot-4", 1),
    volume: 0.9,
    volumeJitter: 0.02,
    rateJitter: 0.01,
    cooldownMs: 1200,
  },
  "clutch-heartbeat": {
    files: variantFiles("clutch-heartbeat", 1),
    volume: 0.72,
    volumeJitter: 0.03,
    rateJitter: 0.015,
    cooldownMs: 420,
  },
  "chain-iron": {
    files: variantFiles("chain-iron", 1),
    volume: 0.62,
    volumeJitter: 0.04,
    rateJitter: 0.02,
    cooldownMs: 160,
  },
  "chain-steel": {
    files: variantFiles("chain-steel", 1),
    volume: 0.7,
    volumeJitter: 0.04,
    rateJitter: 0.02,
    cooldownMs: 160,
  },
  "chain-diamond": {
    files: variantFiles("chain-diamond", 1),
    volume: 0.78,
    volumeJitter: 0.03,
    rateJitter: 0.015,
    cooldownMs: 220,
  },
  "enemy-range-enter": {
    files: variantFiles("enemy-range-enter", 1),
    volume: 0.28,
    volumeJitter: 0.04,
    rateJitter: 0.03,
    cooldownMs: 420,
  },
  "hybrid-activate": {
    files: variantFiles("hybrid-activate", 1),
    volume: 0.76,
    volumeJitter: 0.03,
    rateJitter: 0.015,
    cooldownMs: 600,
  },
  "recap-grade-S": {
    files: variantFiles("recap-grade-S", 1),
    volume: 0.82,
    volumeJitter: 0,
    rateJitter: 0,
    cooldownMs: 1000,
  },
  "recap-grade-A": {
    files: variantFiles("recap-grade-A", 1),
    volume: 0.72,
    volumeJitter: 0,
    rateJitter: 0,
    cooldownMs: 1000,
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function jitter(amount: number): number {
  return 1 + (Math.random() * 2 - 1) * amount;
}

function noteFrequency(root: number, scale: number[], degree: number): number {
  const octave = Math.floor(degree / scale.length);
  const index = ((degree % scale.length) + scale.length) % scale.length;
  return root * 2 ** ((scale[index] + octave * 12) / 12);
}

const MajorPentatonic = [0, 2, 4, 7, 9, 12, 14, 16];
const MinorPentatonic = [0, 3, 5, 7, 10, 12, 15, 17];
const SuspendedPentatonic = [0, 2, 5, 7, 9, 12, 14, 17];

const MusicTracks: MusicTrack[] = [
  {
    title: "竹影行",
    root: 220,
    scale: MajorPentatonic,
    bpm: 76,
    beatsPerPhrase: 8,
    trackPhrases: 10,
    melody: [
      [2, -1, 4, 5, -1, 4, 2, 1],
      [1, 2, -1, 4, 5, -1, 7, 5],
      [4, -1, 5, 7, -1, 5, 4, 2],
      [2, 1, -1, 0, 1, -1, 2, -1],
    ],
    bass: [0, 0, 3, 2],
    accentBeats: [0, 4],
    leadWave: "triangle",
    padWave: "sine",
    leadVolume: 0.036,
    padVolume: 0.022,
    pulseVolume: 0.018,
  },
  {
    title: "寒潭月",
    root: 196,
    scale: SuspendedPentatonic,
    bpm: 62,
    beatsPerPhrase: 8,
    trackPhrases: 9,
    melody: [
      [5, -1, -1, 4, 2, -1, 1, -1],
      [4, -1, 5, -1, 7, -1, 5, -1],
      [2, -1, 1, -1, 0, -1, 2, -1],
    ],
    bass: [0, 2, 0, -1],
    accentBeats: [0],
    leadWave: "sine",
    padWave: "triangle",
    leadVolume: 0.032,
    padVolume: 0.028,
    pulseVolume: 0.012,
  },
  {
    title: "雨巷疾",
    root: 247,
    scale: MinorPentatonic,
    bpm: 92,
    beatsPerPhrase: 8,
    trackPhrases: 12,
    melody: [
      [0, 2, 3, -1, 5, 3, 2, -1],
      [2, 3, 5, 7, -1, 5, 3, 2],
      [3, -1, 5, 7, 8, -1, 7, 5],
      [5, 3, 2, 0, -1, 2, 3, -1],
    ],
    bass: [0, 0, 2, 3],
    accentBeats: [0, 2, 4, 6],
    leadWave: "triangle",
    padWave: "triangle",
    leadVolume: 0.032,
    padVolume: 0.018,
    pulseVolume: 0.025,
  },
  {
    title: "铁刃夜",
    root: 174,
    scale: MinorPentatonic,
    bpm: 84,
    beatsPerPhrase: 8,
    trackPhrases: 10,
    melody: [
      [7, -1, 5, 3, -1, 2, 3, -1],
      [5, -1, 7, 8, -1, 7, 5, 3],
      [3, 5, -1, 7, 5, -1, 3, 2],
    ],
    bass: [0, 0, -2, 0],
    accentBeats: [0, 3, 4, 7],
    leadWave: "triangle",
    padWave: "sawtooth",
    leadVolume: 0.03,
    padVolume: 0.014,
    pulseVolume: 0.03,
  },
  {
    title: "夜主临",
    root: 146.83,
    scale: MinorPentatonic,
    bpm: 70,
    beatsPerPhrase: 8,
    trackPhrases: 9,
    melody: [
      [0, -1, 2, -1, 3, -1, 5, -1],
      [3, -1, 5, 7, -1, 5, 3, -1],
      [7, -1, 8, -1, 7, 5, -1, 3],
    ],
    bass: [0, -1, -2, -1],
    accentBeats: [0, 4, 6],
    leadWave: "sine",
    padWave: "sawtooth",
    leadVolume: 0.028,
    padVolume: 0.018,
    pulseVolume: 0.035,
  },
  {
    title: "松风渡",
    root: 207.65,
    scale: MajorPentatonic,
    bpm: 68,
    beatsPerPhrase: 8,
    trackPhrases: 10,
    melody: [
      [0, -1, 2, 4, -1, 5, 4, -1],
      [2, -1, 4, -1, 7, 5, -1, 4],
      [5, 7, -1, 5, 4, -1, 2, 0],
    ],
    bass: [0, 3, 2, 0],
    accentBeats: [0, 5],
    leadWave: "triangle",
    padWave: "sine",
    leadVolume: 0.034,
    padVolume: 0.026,
    pulseVolume: 0.014,
  },
  {
    title: "断桥雪",
    root: 185,
    scale: SuspendedPentatonic,
    bpm: 58,
    beatsPerPhrase: 8,
    trackPhrases: 8,
    melody: [
      [7, -1, -1, 5, -1, 4, -1, 2],
      [5, -1, 7, -1, 9, -1, 7, -1],
      [4, -1, 2, -1, 1, -1, 0, -1],
    ],
    bass: [0, -1, 2, -1],
    accentBeats: [0],
    leadWave: "sine",
    padWave: "triangle",
    leadVolume: 0.029,
    padVolume: 0.032,
    pulseVolume: 0.01,
  },
  {
    title: "孤城鼓",
    root: 164.81,
    scale: MinorPentatonic,
    bpm: 96,
    beatsPerPhrase: 8,
    trackPhrases: 12,
    melody: [
      [0, -1, 3, 5, -1, 3, 2, -1],
      [3, 5, 7, -1, 5, 3, -1, 2],
      [5, -1, 7, 8, 7, -1, 5, 3],
      [2, 3, -1, 5, 3, 2, 0, -1],
    ],
    bass: [0, 0, -2, 2],
    accentBeats: [0, 2, 3, 6],
    leadWave: "triangle",
    padWave: "sawtooth",
    leadVolume: 0.031,
    padVolume: 0.014,
    pulseVolume: 0.036,
  },
  {
    title: "花影偷香",
    root: 233.08,
    scale: MinorPentatonic,
    bpm: 88,
    beatsPerPhrase: 8,
    trackPhrases: 11,
    melody: [
      [2, 3, -1, 5, -1, 7, 5, -1],
      [3, -1, 5, 3, 2, -1, 0, -1],
      [5, 7, 8, -1, 7, 5, 3, -1],
    ],
    bass: [0, 2, 3, 2],
    accentBeats: [1, 4, 6],
    leadWave: "triangle",
    padWave: "sine",
    leadVolume: 0.033,
    padVolume: 0.019,
    pulseVolume: 0.022,
  },
  {
    title: "云台问剑",
    root: 261.63,
    scale: MajorPentatonic,
    bpm: 82,
    beatsPerPhrase: 8,
    trackPhrases: 10,
    melody: [
      [0, 2, 4, 5, -1, 7, 5, 4],
      [2, -1, 4, 7, -1, 9, 7, -1],
      [5, 4, 2, -1, 0, 2, -1, 4],
    ],
    bass: [0, 0, 3, 4],
    accentBeats: [0, 4, 7],
    leadWave: "triangle",
    padWave: "triangle",
    leadVolume: 0.034,
    padVolume: 0.02,
    pulseVolume: 0.024,
  },
  {
    title: "荒寺钟",
    root: 130.81,
    scale: SuspendedPentatonic,
    bpm: 54,
    beatsPerPhrase: 8,
    trackPhrases: 8,
    melody: [
      [0, -1, -1, 2, -1, 5, -1, -1],
      [3, -1, 2, -1, 0, -1, -1, -1],
      [5, -1, 7, -1, 5, -1, 3, -1],
    ],
    bass: [0, -2, 0, -1],
    accentBeats: [0, 4],
    leadWave: "sine",
    padWave: "sawtooth",
    leadVolume: 0.026,
    padVolume: 0.019,
    pulseVolume: 0.032,
  },
  {
    title: "星河步",
    root: 220,
    scale: SuspendedPentatonic,
    bpm: 104,
    beatsPerPhrase: 8,
    trackPhrases: 12,
    melody: [
      [0, 2, 5, -1, 7, 5, 2, -1],
      [2, 5, 7, 9, -1, 7, 5, 2],
      [5, -1, 7, 9, 10, -1, 9, 7],
      [7, 5, 2, 0, -1, 2, 5, -1],
    ],
    bass: [0, 2, 4, 2],
    accentBeats: [0, 2, 4, 6],
    leadWave: "triangle",
    padWave: "triangle",
    leadVolume: 0.03,
    padVolume: 0.016,
    pulseVolume: 0.028,
  },
];

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private muted = false;
  private masterVolume = 1;
  private sfxVolume = 0.78;
  private musicVolume = 0.25;
  private musicPlaying = false;
  private musicTimer: ReturnType<typeof setTimeout> | null = null;
  private musicTrackIndex = -1;
  private musicPhraseIndex = 0;
  private musicTrackEndsAt = 0;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly loading = new Set<string>();
  private readonly lastPlayedAt = new Map<SoundId, number>();

  /** 延迟初始化；浏览器通常需要在用户交互之后才能真正恢复 AudioContext。 */
  init() {
    if (this.ctx) return;
    this.loadSettings();
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.connect(this.masterGain);
    this.musicGain = this.ctx.createGain();
    this.musicGain.connect(this.masterGain);
    this.applyGainSettings();
    this.preload();
  }

  resume() {
    if (this.ctx?.state === "suspended") void this.ctx.resume();
  }

  preload() {
    if (!this.ctx) return;
    for (const definition of Object.values(SoundLibrary)) {
      for (const file of definition.files) this.loadSample(file);
    }
  }

  play(id: SoundId, options: AudioPlayOptions = {}) {
    if (this.muted) return;
    if (!this.ctx) this.init();
    this.resume();
    if (!this.ctx) return;

    const definition = SoundLibrary[id];
    const nowMs = this.nowMs();
    const lastPlayed = this.lastPlayedAt.get(id) ?? -Infinity;
    if (!options.ignoreThrottle && nowMs - lastPlayed < definition.cooldownMs) return;
    this.lastPlayedAt.set(id, nowMs);

    const params: PlaybackParams = {
      pan: this.resolvePan(options),
      volume: clamp((options.volume ?? 1) * definition.volume * jitter(definition.volumeJitter), 0, 1.5),
      playbackRate: clamp((options.playbackRate ?? 1) * jitter(definition.rateJitter), 0.5, 1.8),
    };

    const file = definition.files[Math.floor(Math.random() * definition.files.length)];
    if (file && this.playSample(file, this.ctx.currentTime, params)) return;
    if (file) this.loadSample(file);
    this.playSynthFallback(id, this.ctx.currentTime, params);
  }

  startMusic() {
    if (this.musicPlaying) return;
    if (!this.ctx) this.init();
    this.resume();
    if (!this.ctx) return;
    this.preload();
    this.musicPlaying = true;
    if (this.musicTrackEndsAt <= this.ctx.currentTime) {
      this.musicTrackIndex = this.pickRandomMusicTrackIndex();
      this.musicPhraseIndex = 0;
      this.musicTrackEndsAt = 0;
    }
    this.scheduleMusicLoop();
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  toggleMute(): boolean {
    if (!this.ctx) this.init();
    this.muted = !this.muted;
    this.applyGainSettings();
    this.saveSettings();
    return this.muted;
  }

  setMasterVolume(value: number) {
    this.masterVolume = clamp(value, 0, 1);
    this.applyGainSettings();
    this.saveSettings();
  }

  setSfxVolume(value: number) {
    this.sfxVolume = clamp(value, 0, 1);
    this.applyGainSettings();
    this.saveSettings();
  }

  setMusicVolume(value: number) {
    this.musicVolume = clamp(value, 0, 1);
    this.applyGainSettings();
    this.saveSettings();
  }

  get isMuted() {
    return this.muted;
  }

  getSettings(): AudioSettings {
    this.loadSettings();
    return {
      muted: this.muted,
      masterVolume: this.masterVolume,
      sfxVolume: this.sfxVolume,
      musicVolume: this.musicVolume,
    };
  }

  private playSample(file: string, t: number, params: PlaybackParams): boolean {
    const buffer = this.buffers.get(file);
    if (!this.ctx || !buffer) return false;

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = params.playbackRate;
    source.connect(this.createSfxOutput(params.pan, params.volume));
    source.start(t);
    return true;
  }

  private loadSample(file: string) {
    if (!this.ctx || this.buffers.has(file) || this.loading.has(file)) return;

    this.loading.add(file);
    void fetch(file)
      .then((response) => {
        if (!response.ok) throw new Error(`Unable to load audio asset: ${file}`);
        return response.arrayBuffer();
      })
      .then((data) => this.ctx?.decodeAudioData(data))
      .then((buffer) => {
        if (buffer) this.buffers.set(file, buffer);
      })
      .catch(() => {
        /* Synth fallback remains available if an asset is missing or still loading. */
      })
      .finally(() => {
        this.loading.delete(file);
      });
  }

  private createSfxOutput(pan: number, volume: number): GainNode {
    if (!this.ctx || !this.sfxGain) throw new Error("AudioManager must be initialized before playback");

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    if (typeof this.ctx.createStereoPanner === "function") {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(clamp(pan, -1, 1), this.ctx.currentTime);
      gain.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      gain.connect(this.sfxGain);
    }
    return gain;
  }

  private resolvePan(options: AudioPlayOptions): number {
    if (typeof options.pan === "number" && Number.isFinite(options.pan)) return clamp(options.pan, -1, 1);
    if (
      typeof options.x === "number" &&
      Number.isFinite(options.x) &&
      typeof options.listenerX === "number" &&
      Number.isFinite(options.listenerX)
    ) {
      const maxPanDistance = Math.max(1, options.maxPanDistance ?? 420);
      return clamp((options.x - options.listenerX) / maxPanDistance, -0.85, 0.85);
    }
    return 0;
  }

  private playSynthFallback(id: SoundId, t: number, params: PlaybackParams) {
    switch (id) {
      case "whoosh-light":
        this.playWhoosh(t, 800, 200, 0.12 * params.volume, 0.08, params.pan);
        break;
      case "whoosh-heavy":
        this.playWhoosh(t, 500, 120, 0.18 * params.volume, 0.14, params.pan);
        break;
      case "impact-flesh":
        this.playImpact(t, 120, 0.22 * params.volume, 0.06, params.pan);
        break;
      case "impact-guard":
        this.playImpact(t, 280, 0.18 * params.volume, 0.1, params.pan);
        this.playTone(t, 440, 0.06 * params.volume, 0.08, "triangle", params.pan);
        break;
      case "impact-parry":
        this.playTone(t, 660, 0.12 * params.volume, 0.15, "square", params.pan);
        this.playTone(t, 880, 0.08 * params.volume, 0.1, "sine", params.pan);
        this.playNoise(t, 0.06 * params.volume, 0.08, params.pan);
        break;
      case "dash":
        this.playWhoosh(t, 1200, 400, 0.1 * params.volume, 0.06, params.pan);
        this.playTone(t, 200, 0.04 * params.volume, 0.05, "sine", params.pan);
        break;
      case "qi-burst":
        this.playQiBurst(t, params);
        break;
      case "poise-break":
        this.playTone(t, 180, 0.15 * params.volume, 0.25, "sawtooth", params.pan);
        this.playTone(t, 90, 0.1 * params.volume, 0.3, "sine", params.pan);
        this.playNoise(t, 0.12 * params.volume, 0.15, params.pan);
        break;
      case "enemy-death":
        this.playTone(t, 300, 0.08 * params.volume, 0.2, "sawtooth", params.pan);
        this.playTone(t, 150, 0.12 * params.volume, 0.25, "sine", params.pan);
        this.playNoise(t, 0.08 * params.volume, 0.12, params.pan);
        break;
      case "player-hurt":
        this.playTone(t, 200, 0.1 * params.volume, 0.18, "sawtooth", params.pan);
        this.playImpact(t, 80, 0.15 * params.volume, 0.08, params.pan);
        break;
      case "enemy-death-cry":
        this.playVoiceCry(t, params, 240, 82, 0.52, 0.18);
        this.playTone(t + 0.18, 90, 0.04 * params.volume, 0.34, "sine", params.pan);
        this.playNoise(t + 0.32, 0.04 * params.volume, 0.28, params.pan);
        break;
      case "player-hurt-cry-default":
        this.playVoiceCry(t, params, 330, 188, 0.28, 0.12);
        break;
      case "player-hurt-cry-female":
        this.playVoiceCry(t, params, 420, 246, 0.24, 0.105);
        break;
      case "player-hurt-cry-monk":
        this.playVoiceCry(t, params, 255, 132, 0.34, 0.15);
        break;
      case "player-hurt-cry-nun":
        this.playVoiceCry(t, params, 365, 210, 0.26, 0.1);
        break;
      case "player-death-cry-default":
        this.playVoiceCry(t + 0.04, params, 285, 112, 0.62, 0.16);
        this.playTone(t + 0.34, 120, 0.05 * params.volume, 0.38, "sine", params.pan);
        this.playNoise(t + 0.5, 0.04 * params.volume, 0.3, params.pan);
        break;
      case "player-death-cry-female":
        this.playVoiceCry(t + 0.04, params, 380, 158, 0.56, 0.145);
        this.playTone(t + 0.3, 150, 0.035 * params.volume, 0.34, "sine", params.pan);
        this.playNoise(t + 0.45, 0.032 * params.volume, 0.26, params.pan);
        break;
      case "player-death-cry-monk":
        this.playVoiceCry(t + 0.04, params, 230, 78, 0.74, 0.2);
        this.playTone(t + 0.36, 96, 0.06 * params.volume, 0.46, "sine", params.pan);
        this.playNoise(t + 0.54, 0.05 * params.volume, 0.34, params.pan);
        break;
      case "player-death-cry-nun":
        this.playVoiceCry(t + 0.04, params, 330, 130, 0.6, 0.14);
        this.playTone(t + 0.32, 136, 0.035 * params.volume, 0.36, "sine", params.pan);
        this.playNoise(t + 0.47, 0.035 * params.volume, 0.28, params.pan);
        break;
      case "ink-drop":
        this.playTone(t, 600 + Math.random() * 400, 0.03 * params.volume, 0.04, "sine", params.pan);
        break;
      case "counter":
      case "ui-confirm":
        this.playTone(t, 520, 0.08 * params.volume, 0.12, "triangle", params.pan);
        this.playTone(t, 780, 0.06 * params.volume, 0.08, "sine", params.pan);
        break;
      case "wave-start":
        this.playTone(t, 260, 0.12 * params.volume, 0.2, "triangle", params.pan);
        this.playTone(t + 0.1, 390, 0.12 * params.volume, 0.2, "triangle", params.pan);
        break;
      case "victory":
        this.playVictory(t, params);
        break;
      case "defeat":
        this.playTone(t, 220, 0.2 * params.volume, 0.4, "sawtooth", params.pan);
        this.playTone(t + 0.15, 165, 0.2 * params.volume, 0.4, "sawtooth", params.pan);
        this.playTone(t + 0.3, 110, 0.3 * params.volume, 0.5, "sine", params.pan);
        break;
      case "weapon-switch":
        this.playWhoosh(t, 720, 560, 0.08 * params.volume, 0.12, params.pan);
        this.playTone(t + 0.01, 860, 0.05 * params.volume, 0.09, "triangle", params.pan);
        break;
      case "enemy-windup":
        this.playTone(t, 220, 0.05 * params.volume, 0.18, "triangle", params.pan);
        this.playWhoosh(t, 180, 440, 0.06 * params.volume, 0.16, params.pan);
        break;
      case "skill-ink-burst":
        this.playTone(t, 52, 0.18 * params.volume, 0.72, "sine", params.pan);
        this.playWhoosh(t, 170, 110, 0.08 * params.volume, 0.2, params.pan);
        this.playImpact(t + 0.18, 92, 0.3 * params.volume, 0.22, params.pan);
        this.playNoise(t + 0.18, 0.22 * params.volume, 0.3, params.pan);
        this.playTone(t + 0.24, 330, 0.08 * params.volume, 0.42, "triangle", params.pan);
        this.playTone(t + 0.52, 680, 0.03 * params.volume, 0.12, "sine", params.pan);
        this.playTone(t + 0.66, 520, 0.025 * params.volume, 0.12, "sine", params.pan);
        break;
      case "skill-shadow-step":
        this.playWhoosh(t, 1820, 560, 0.14 * params.volume, 0.2, params.pan);
        this.playNoise(t + 0.11, 0.12 * params.volume, 0.1, params.pan);
        this.playImpact(t + 0.11, 98, 0.12 * params.volume, 0.08, params.pan);
        this.playTone(t + 0.18, 760, 0.06 * params.volume, 0.24, "triangle", params.pan);
        this.playTone(t + 0.26, 1450, 0.035 * params.volume, 0.16, "sine", params.pan);
        break;
      case "skill-ink-rain":
        this.playNoise(t, 0.06 * params.volume, 0.76, params.pan);
        for (let i = 0; i < 9; i++) {
          const start = t + 0.04 + i * 0.075;
          this.playTone(start, 1420 - i * 55, 0.035 * params.volume, 0.11, "sine", params.pan);
          this.playNoise(start, 0.022 * params.volume, 0.04, params.pan);
          if (i % 3 === 1) this.playTone(start + 0.02, 2100 - i * 90, 0.012 * params.volume, 0.08, "sine", params.pan);
        }
        break;
      case "skill-iron-wall":
        this.playImpact(t, 190, 0.32 * params.volume, 0.22, params.pan);
        this.playTone(t, 62, 0.2 * params.volume, 0.7, "sine", params.pan);
        this.playTone(t + 0.02, 400, 0.14 * params.volume, 0.48, "triangle", params.pan);
        this.playTone(t + 0.06, 860, 0.07 * params.volume, 0.34, "square", params.pan);
        this.playNoise(t + 0.02, 0.08 * params.volume, 0.16, params.pan);
        break;
      case "skill-blade-storm":
        this.playTone(t, 128, 0.12 * params.volume, 0.82, "sine", params.pan);
        this.playNoise(t, 0.12 * params.volume, 0.82, params.pan);
        for (let i = 0; i < 7; i++) {
          this.playWhoosh(t + i * 0.105, 920 + i * 70, 210 + i * 22, 0.07 * params.volume, 0.17, params.pan);
          this.playTone(t + i * 0.105 + 0.025, 1400 + i * 90, 0.018 * params.volume, 0.11, "sine", params.pan);
        }
        this.playTone(t + 0.68, 1600, 0.05 * params.volume, 0.18, "sine", params.pan);
        break;
      case "skill-phantom-blade":
        this.playTone(t, 620, 0.05 * params.volume, 0.42, "sine", params.pan);
        this.playNoise(t + 0.02, 0.04 * params.volume, 0.48, params.pan);
        [0.08, 0.25, 0.43].forEach((offset, i) => {
          this.playWhoosh(t + offset, 1150 + i * 180, 560 + i * 70, 0.048 * params.volume, 0.14, params.pan);
          this.playTone(t + offset + 0.055, 1520 + i * 120, 0.026 * params.volume, 0.18, "sine", params.pan);
        });
        this.playTone(t + 0.58, 1680, 0.025 * params.volume, 0.18, "triangle", params.pan);
        break;
      case "ultimate-tenThousandSwords":
      case "ultimate-dragonPierce":
        this.playWhoosh(t, 1500, 260, 0.2 * params.volume, 0.34, params.pan);
        this.playTone(t + 0.12, 880, 0.08 * params.volume, 0.5, "triangle", params.pan);
        this.playNoise(t + 0.04, 0.08 * params.volume, 0.6, params.pan);
        break;
      case "ultimate-diamondShatter":
        this.playQiBurst(t, params);
        this.playImpact(t + 0.16, 72, 0.38 * params.volume, 0.32, params.pan);
        break;
      case "ultimate-skyNetTrap":
      case "ultimate-venomBurst":
        this.playNoise(t, 0.16 * params.volume, 0.72, params.pan);
        this.playTone(t + 0.18, 220, 0.12 * params.volume, 0.45, "sawtooth", params.pan);
        break;
      case "ultimate-mercifulLight":
        this.playTone(t, 220, 0.12 * params.volume, 1.1, "sine", params.pan);
        this.playTone(t + 0.28, 660, 0.06 * params.volume, 0.68, "triangle", params.pan);
        break;
      case "clutch-heartbeat":
        this.playImpact(t, 68, 0.28 * params.volume, 0.16, params.pan);
        this.playImpact(t + 0.42, 62, 0.22 * params.volume, 0.18, params.pan);
        break;
      case "chain-iron":
      case "chain-steel":
      case "chain-diamond":
      case "enemy-range-enter":
      case "hybrid-activate":
      case "recap-grade-S":
      case "recap-grade-A":
        this.playTone(t, 520, 0.08 * params.volume, 0.22, "triangle", params.pan);
        this.playTone(t + 0.08, 780, 0.06 * params.volume, 0.24, "sine", params.pan);
        break;
      case "nightlord-phase-inkBlade-2":
      case "nightlord-phase-inkBlade-3":
      case "nightlord-phase-bloodMoonGeneral-2":
      case "nightlord-phase-bloodMoonGeneral-3":
      case "nightlord-phase-bloodMoonGeneral-4":
      case "nightlord-phase-emptyTempleAbbot-2":
      case "nightlord-phase-emptyTempleAbbot-3":
      case "nightlord-phase-emptyTempleAbbot-4":
        this.playTone(t, 82, 0.2 * params.volume, 0.9, "sine", params.pan);
        this.playNoise(t + 0.05, 0.1 * params.volume, 0.8, params.pan);
        break;
    }
  }

  private playVoiceCry(t: number, params: PlaybackParams, from: number, to: number, dur: number, intensity: number) {
    this.playWhoosh(t, from, to, intensity * params.volume, dur, params.pan);
    this.playWhoosh(
      t + dur * 0.03,
      from * 0.52,
      Math.max(48, to * 0.7),
      intensity * 0.42 * params.volume,
      dur * 0.9,
      params.pan,
    );
    this.playTone(t + dur * 0.06, from * 2.2, intensity * 0.28 * params.volume, dur * 0.72, "triangle", params.pan);
    this.playTone(t + dur * 0.1, from * 3.8, intensity * 0.14 * params.volume, dur * 0.52, "sine", params.pan);
    this.playNoise(t + dur * 0.08, intensity * 0.22 * params.volume, dur * 0.55, params.pan);
  }

  private playWhoosh(t: number, freqStart: number, freqEnd: number, vol: number, dur: number, pan: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.createSfxOutput(pan, vol);
    osc.type = "sine";
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 20), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  private playImpact(t: number, freq: number, vol: number, dur: number, pan: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.createSfxOutput(pan, vol);
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freq * 0.3, 20), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  private playTone(t: number, freq: number, vol: number, dur: number, type: OscillatorType, pan: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = this.createSfxOutput(pan, vol);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  private playNoise(t: number, vol: number, dur: number, pan: number) {
    if (!this.ctx) return;
    const bufferSize = Math.ceil(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.5;

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const gain = this.createSfxOutput(pan, vol);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    source.connect(gain);
    source.start(t);
  }

  private playQiBurst(t: number, params: PlaybackParams) {
    this.playTone(t, 60, 0.2 * params.volume, 0.5, "sine", params.pan);
    this.playTone(t, 90, 0.15 * params.volume, 0.4, "sine", params.pan);
    this.playTone(t + 0.05, 300, 0.12 * params.volume, 0.2, "triangle", params.pan);
    this.playNoise(t + 0.02, 0.1 * params.volume, 0.15, params.pan);
    this.playTone(t + 0.15, 120, 0.08 * params.volume, 0.3, "sine", params.pan);
  }

  private playVictory(t: number, params: PlaybackParams) {
    const notes = [262, 330, 392, 523];
    notes.forEach((freq, i) => {
      this.playTone(t + i * 0.15, freq, 0.12 * params.volume, 0.3, "triangle", params.pan);
    });
  }

  /** 程序化背景音乐：多首曲目按分钟级长度轮换，足够支撑完整战斗。 */
  private scheduleMusicLoop() {
    if (!this.ctx || !this.musicGain || !this.musicPlaying) return;

    const now = this.ctx.currentTime;
    let track = MusicTracks[this.musicTrackIndex % MusicTracks.length];
    let phraseSeconds = (60 / track.bpm) * track.beatsPerPhrase;

    if (this.musicTrackEndsAt <= 0) {
      this.musicTrackEndsAt = now + phraseSeconds * track.trackPhrases;
    } else if (now >= this.musicTrackEndsAt - phraseSeconds * 0.25) {
      this.musicTrackIndex = this.pickRandomMusicTrackIndex();
      this.musicPhraseIndex = 0;
      track = MusicTracks[this.musicTrackIndex];
      phraseSeconds = (60 / track.bpm) * track.beatsPerPhrase;
      this.musicTrackEndsAt = now + (60 / track.bpm) * track.beatsPerPhrase * track.trackPhrases;
    }

    this.scheduleMusicPhrase(track, now + 0.08, this.musicPhraseIndex);
    this.musicPhraseIndex++;
    this.musicTimer = setTimeout(() => this.scheduleMusicLoop(), Math.max(1200, (phraseSeconds - 0.55) * 1000));
  }

  private pickRandomMusicTrackIndex(): number {
    if (MusicTracks.length <= 1) return 0;
    let next = Math.floor(Math.random() * MusicTracks.length);
    if (next === this.musicTrackIndex) {
      next = (next + 1 + Math.floor(Math.random() * (MusicTracks.length - 1))) % MusicTracks.length;
    }
    return next;
  }

  private scheduleMusicPhrase(track: MusicTrack, startTime: number, phraseIndex: number) {
    const beat = 60 / track.bpm;
    const motif = track.melody[phraseIndex % track.melody.length];
    const phraseShift = phraseIndex % 4 === 2 ? 1 : phraseIndex % 5 === 4 ? -1 : 0;

    this.scheduleMusicPad(track, startTime, beat, phraseIndex);
    this.scheduleMusicBass(track, startTime, beat, phraseIndex);

    for (let i = 0; i < motif.length; i++) {
      const degree = motif[i];
      if (degree < 0) continue;
      const time = startTime + i * beat + Math.random() * beat * 0.045;
      const freq = noteFrequency(track.root, track.scale, degree + phraseShift);
      const duration = beat * (0.46 + Math.random() * 0.18);
      this.playMusicTone(time, freq, track.leadVolume * jitter(0.16), duration, track.leadWave, 0.018, 2.4);
      if ((phraseIndex + i) % 7 === 0) {
        this.playMusicTone(time + beat * 0.04, freq * 2, track.leadVolume * 0.34, duration * 0.55, "sine", 0.012, 2.8);
      }
    }

    for (const accent of track.accentBeats) {
      const time = startTime + accent * beat;
      this.playMusicTone(time, track.root * 0.5, track.pulseVolume, beat * 0.48, "sine", 0.01, 2.8);
      this.playMusicNoise(time + beat * 0.03, track.pulseVolume * 0.42, beat * 0.18);
    }
  }

  private scheduleMusicPad(track: MusicTrack, startTime: number, beat: number, phraseIndex: number) {
    const padDegrees = [track.bass[phraseIndex % track.bass.length], track.bass[(phraseIndex + 1) % track.bass.length]];
    for (let i = 0; i < padDegrees.length; i++) {
      const degree = padDegrees[i];
      if (degree < -4) continue;
      const base = noteFrequency(track.root, track.scale, degree);
      const time = startTime + i * beat * 4;
      const duration = beat * 4.8;
      this.playMusicTone(time, base, track.padVolume, duration, track.padWave, 0.32, 1.9);
      this.playMusicTone(time + beat * 0.08, base * 1.5, track.padVolume * 0.42, duration * 0.9, "sine", 0.36, 2.1);
    }
  }

  private scheduleMusicBass(track: MusicTrack, startTime: number, beat: number, phraseIndex: number) {
    for (let i = 0; i < 4; i++) {
      const degree = track.bass[(phraseIndex + i) % track.bass.length];
      if (degree < -4) continue;
      const freq = noteFrequency(track.root * 0.5, track.scale, degree);
      const time = startTime + i * beat * 2;
      this.playMusicTone(time, freq, track.padVolume * 0.85, beat * 1.8, "sine", 0.04, 2.2);
    }
  }

  private playMusicTone(
    t: number,
    freq: number,
    vol: number,
    dur: number,
    type: OscillatorType,
    attack: number,
    release: number,
  ) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (type === "sawtooth") {
      osc.detune.setValueAtTime((Math.random() * 2 - 1) * 4, t);
    }
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur * release);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur * release + 0.04);
  }

  private playMusicNoise(t: number, vol: number, dur: number) {
    if (!this.ctx || !this.musicGain) return;
    const bufferSize = Math.ceil(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      previous = previous * 0.72 + white * 0.28;
      data[i] = previous * 0.5;
    }
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    source.connect(gain);
    gain.connect(this.musicGain);
    source.start(t);
  }

  private applyGainSettings() {
    if (this.masterGain) this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxVolume;
    if (this.musicGain) this.musicGain.gain.value = this.musicVolume;
  }

  private loadSettings() {
    try {
      const raw = localStorage.getItem(AudioSettingsKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<{
        muted: boolean;
        masterVolume: number;
        sfxVolume: number;
        musicVolume: number;
      }>;
      if (typeof parsed.muted === "boolean") this.muted = parsed.muted;
      if (typeof parsed.masterVolume === "number") this.masterVolume = clamp(parsed.masterVolume, 0, 1);
      if (typeof parsed.sfxVolume === "number") this.sfxVolume = clamp(parsed.sfxVolume, 0, 1);
      if (typeof parsed.musicVolume === "number") this.musicVolume = clamp(parsed.musicVolume, 0, 1);
    } catch {
      /* Ignore corrupt local settings. */
    }
  }

  private saveSettings() {
    try {
      localStorage.setItem(
        AudioSettingsKey,
        JSON.stringify({
          muted: this.muted,
          masterVolume: this.masterVolume,
          sfxVolume: this.sfxVolume,
          musicVolume: this.musicVolume,
        }),
      );
    } catch {
      /* Ignore private browsing/storage errors. */
    }
  }

  private nowMs(): number {
    return typeof performance !== "undefined" ? performance.now() : Date.now();
  }
}

export const audio = new AudioManager();
