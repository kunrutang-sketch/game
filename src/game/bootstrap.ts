import Phaser from "phaser";
import { BootScene } from "../scenes/BootScene";
import { CharacterSelectScene } from "../scenes/CharacterSelectScene";
import { GameScene } from "../scenes/GameScene";
import { UIScene } from "../scenes/UIScene";
import {
  RunTuningStorageKey,
  applyRunTuningFeedbackToLatestSample,
  createRunTuningComparison,
  createRunTuningSnapshot,
  formatRunTuningComparisonProgressLine,
  formatRunTuningComparisonSummary,
  formatRunTuningSnapshotSummary,
  parseRunTuningSamples,
  removeRunTuningSamplesForPreset,
  serializeRunTuningSamples,
  serializeRunTuningComparison,
  serializeRunTuningSnapshot,
  type RunTuningFeedbackInput,
} from "./RunTuning";
import {
  getActiveRunBalancePresetOption,
  getRunBalancePresetOptions,
  setActiveRunBalancePresetId,
  type RunBalancePresetOption,
} from "./RunBalance";
import {
  createRunTempoComparison,
  formatRunTempoComparisonSummary,
  formatRunTempoPanelSummary,
  serializeRunTempoComparison,
} from "./RunTempoEstimate";
import { createRunPlaytestStep, formatRunPlaytestStepLine } from "./RunPlaytestPlan";
import {
  createCharacterBalanceTable,
  formatCharacterBalanceTableSummary,
  serializeCharacterBalanceTable,
} from "./CharacterBalanceTable";
import {
  createSkillRewardSimulationReport,
  formatSkillRewardSimulationSummary,
  serializeSkillRewardSimulationReport,
} from "./SkillRewardSimulation";
import {
  createRunTreasureDropSimulationReport,
  formatRunTreasureDropSimulationSummary,
  serializeRunTreasureDropSimulationReport,
} from "./RunTreasureDropSimulation";
import {
  createSkillSynergyBalanceReport,
  formatSkillSynergyBalanceSummary,
  serializeSkillSynergyBalanceReport,
} from "./SkillSynergyBalance";
import {
  createCharacterFixedSkillBaselineReport,
  formatCharacterFixedSkillBaselineSummary,
  serializeCharacterFixedSkillBaselineReport,
} from "./CharacterFixedSkillBaseline";
import {
  createArtAssetSpecReport,
  formatArtAssetSpecSummary,
  serializeArtAssetSpecReport,
} from "../assets/ArtAssetSpec";
import { installDevTestPanel } from "./DevTestPanel";
import { getGameErrorFallbackSnapshot } from "./ErrorFallback";
import { isExplicitDebugMode } from "./RuntimeFlags";
import type { FighterState } from "../entities/Player";
import type { TimeOfDayId } from "../assets/BackgroundArt";
import { setStoredPlayerArtVariantId, type PlayerArtVariantId } from "../assets/PlayerArt";
import type { EnemyKind, SkillId, WeaponKind } from "../config/GameConfig";
import type { BossSpecialCounterMethod } from "../combat/EnemyAI";
import type { EncounterNodeId, EncounterRewardKind } from "./EncounterConfig";
import type { NightlordId } from "./NightlordConfig";
import type { NightlordTrialId } from "./NightlordTrials";
import type { RunTreasureId } from "../progression/RunTreasures";

declare global {
  interface Window {
    render_game_to_text?: () => string;
    advanceTime?: (ms: number) => Promise<void>;
    __inkWuxiaSuppressBrowserGestures?: () => void;
    __inkWuxiaTuning?: {
      getSnapshot: () => string;
      getSummary: () => string;
      copySnapshot: () => Promise<string>;
      getComparison: () => string;
      getComparisonSummary: () => string;
      getProgressLine: () => string;
      getPlaytestStepLine: () => string;
      copyComparison: () => Promise<string>;
      getCharacterBalanceTable: () => string;
      getCharacterBalanceSummary: () => string;
      copyCharacterBalanceTable: () => Promise<string>;
      getTempoEstimate: () => string;
      getTempoEstimateSummary: () => string;
      getTempoPanelSummary: () => string;
      copyTempoEstimate: () => Promise<string>;
      clearSamples: () => string;
      clearCurrentPresetSamples: () => string;
      markLatestSample: (feedback: RunTuningFeedbackInput) => string;
      getBalancePreset: () => RunBalancePresetOption;
      getBalancePresets: () => RunBalancePresetOption[];
      setBalancePreset: (id: string) => string;
    };
    __inkWuxiaLab?: {
      getSkillRewardSimulation: () => string;
      getSkillRewardSimulationSummary: () => string;
      copySkillRewardSimulation: () => Promise<string>;
      getRunTreasureDropSimulation: () => string;
      getRunTreasureDropSimulationSummary: () => string;
      copyRunTreasureDropSimulation: () => Promise<string>;
      getSkillSynergyBalance: () => string;
      getSkillSynergyBalanceSummary: () => string;
      copySkillSynergyBalance: () => Promise<string>;
      getCharacterFixedSkillBaseline: () => string;
      getCharacterFixedSkillBaselineSummary: () => string;
      copyCharacterFixedSkillBaseline: () => Promise<string>;
      getArtAssetSpec: () => string;
      getArtAssetSpecSummary: () => string;
      copyArtAssetSpec: () => Promise<string>;
    };
    __inkWuxiaTest?: {
      startWave: (levelNumber: number, waveNumber: number) => void;
      restartRunWithSeed: (seed: number, waveNumber?: number, autoLoadout?: boolean, levelNumber?: number) => void;
      startAtSpawn: (spawnIndex: number) => void;
      showSkillReward: (rewardKind?: EncounterRewardKind) => string;
      addRunTreasure: (treasureId: RunTreasureId) => string;
      showTreasurePanel: () => string;
      setBossHealth: (health: number) => void;
      setPlayerState: (state: FighterState) => void;
      setPlayerWeapon: (weapon: WeaponKind) => string;
      setPlayerFacing: (angle: number) => string;
      teleportPlayer: (x: number, y: number) => string;
      preloadMapArt: (x: number, y: number, padding?: number, limit?: number) => Promise<string>;
      getMapArtDebug: (x?: number, y?: number, padding?: number) => unknown[];
      getPlayerArtDebug: () => { weapon: WeaponKind; animationKey: string; artVariantId: PlayerArtVariantId } | null;
      setTimeOfDay: (timeOfDay: TimeOfDayId) => void;
      triggerHitStop: (durationMs: number, timeScale: number) => void;
      getSceneTimeScale: () => number;
      isPointWalkable: (x: number, y: number) => boolean;
      clearEnemies: () => void;
      spawnEnemy: (kind?: EnemyKind, offsetX?: number, offsetY?: number) => void;
      spawnBaselineEnemyGroup: () => void;
      forceEnemyWindup: (kind?: EnemyKind, offsetX?: number, offsetY?: number, windupMs?: number) => string;
      forceEnemyStrike: (kind?: EnemyKind, offsetX?: number, offsetY?: number) => string;
      spawnNightlord: (nightlordId?: NightlordId, routeNodeIds?: EncounterNodeId[], phase?: number) => string;
      startNightlordTrial: (trialId?: NightlordTrialId) => string;
      setBossPhase: (phase: number) => string;
      forceBossSpecial: () => string;
      counterBossSpecial: (method?: BossSpecialCounterMethod) => string;
      aimPlayerAtBoss: (durationMs?: number) => string;
      damageBoss: (damage?: number, poiseDamage?: number) => string;
      recoverPlayer: () => string;
      fortifyPlayer: (health?: number, poise?: number, qi?: number) => string;
      getNightlordDebugSummary: () => string;
      getNightlordRewriteFulfillment: () => string;
      selectPlayerVariant: (variantId: PlayerArtVariantId) => string;
      lobbyReady: () => string;
      lobbyStart: () => string;
      forceNetplayDisconnect: () => string;
      equipRandomSkill: (skillId: SkillId, slot?: number) => string;
      setSkillLevel: (skillId: SkillId, level: number) => string;
      resetBuild: () => string;
      resetBattle: () => string;
      defeatPlayer: (reason?: string) => string;
      getBuildSummary: () => string;
      getRewardCardPositions: () => Array<{
        visible: boolean;
        offerId: string | null;
        optionId: string | null;
        worldX: number;
        worldY: number;
        width: number;
        height: number;
        panelVisible: boolean;
        panelX: number | null;
        panelY: number | null;
      }>;
      getRewardReplacementButtonPositions: () => Array<{
        visible: boolean;
        enabled: boolean;
        offerId: string | null;
        optionId: string | null;
        replaceSlot?: number;
        worldX: number;
        worldY: number;
        width: number;
        height: number;
        panelVisible: boolean;
        panelX: number | null;
        panelY: number | null;
      }>;
    };
  }
}

type SteppableGame = Phaser.Game & {
  loop: {
    sleep: () => void;
  };
  step: (time: number, delta: number) => void;
};

type GameWithRegistry = Phaser.Game & {
  registry?: {
    set: (key: string, value: unknown) => void;
  };
};

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "#171512",
  render: {
    preserveDrawingBuffer: import.meta.env.DEV,
  },
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  physics: {
    default: "arcade",
    arcade: {
      debug: false,
      gravity: { x: 0, y: 0 },
    },
  },
  scene: [CharacterSelectScene, BootScene, GameScene, UIScene],
};

const isRightButtonEvent = (event: MouseEvent | PointerEvent) => event.button === 2 || (event.buttons & 2) === 2;

const consumeBrowserGestureEvent = (event: Event) => {
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
};

const suppressBrowserMouseGestures = () => {
  const preventRightButtonDefault = (event: MouseEvent | PointerEvent) => {
    if (isRightButtonEvent(event)) {
      consumeBrowserGestureEvent(event);
    }
  };

  const preventContextMenu = (event: Event) => {
    consumeBrowserGestureEvent(event);
  };

  const options: AddEventListenerOptions = { capture: true, passive: false };
  const targets: EventTarget[] = [window, document, document.documentElement];
  if (document.body) targets.push(document.body);
  const gameRoot = document.getElementById("game");
  if (gameRoot) targets.push(gameRoot);
  const bind = (type: string, listener: EventListener) => {
    targets.forEach((target) => target.addEventListener(type, listener, options));
  };

  bind("contextmenu", preventContextMenu);
  bind("dragstart", preventContextMenu);
  bind("selectstart", preventContextMenu);
  bind("auxclick", preventRightButtonDefault as EventListener);
  bind("mousedown", preventRightButtonDefault as EventListener);
  bind("mouseup", preventRightButtonDefault as EventListener);
  bind("mousemove", preventRightButtonDefault as EventListener);
  bind("pointerdown", preventRightButtonDefault as EventListener);
  bind("pointerup", preventRightButtonDefault as EventListener);
  bind("pointermove", preventRightButtonDefault as EventListener);
};

suppressBrowserMouseGestures();

const game = new Phaser.Game(config);
window.__inkWuxiaSuppressBrowserGestures?.();

if (import.meta.env.DEV) {
  const testGame = game as SteppableGame;
  const fixedStepMs = 1000 / 60;
  let manualTime = 0;
  let manualLoopStarted = false;

  const readRunTuningSnapshot = () => {
    const samples = parseRunTuningSamples(localStorage.getItem(RunTuningStorageKey));
    return createRunTuningSnapshot(samples);
  };
  const readRunTuningComparison = () => {
    const samples = parseRunTuningSamples(localStorage.getItem(RunTuningStorageKey));
    return createRunTuningComparison(samples);
  };
  const readRunTempoComparison = () => createRunTempoComparison();
  const readRunPlaytestStepLine = () =>
    formatRunPlaytestStepLine(createRunPlaytestStep(readRunTuningComparison(), readRunTempoComparison()));
  const readCharacterBalanceTable = () => {
    const samples = parseRunTuningSamples(localStorage.getItem(RunTuningStorageKey));
    return createCharacterBalanceTable(samples);
  };
  const readSkillRewardSimulationReport = () => createSkillRewardSimulationReport();
  const readRunTreasureDropSimulationReport = () => createRunTreasureDropSimulationReport();
  const readSkillSynergyBalanceReport = () => createSkillSynergyBalanceReport();
  const readCharacterFixedSkillBaselineReport = () => createCharacterFixedSkillBaselineReport();
  const readArtAssetSpecReport = () => createArtAssetSpecReport();

  window.render_game_to_text = () => {
    const fallback = getGameErrorFallbackSnapshot();
    if (fallback) return JSON.stringify(fallback);

    try {
      const scene = game.scene.getScene("GameScene") as GameScene;
      if (typeof scene.renderGameToText === "function") {
        const text = scene.renderGameToText();
        try {
          if (JSON.parse(text).mode !== "booting") return text;
        } catch {
          return text;
        }
      }
      const shellScene = game.scene.getScene("CharacterSelectScene") as CharacterSelectScene;
      return typeof shellScene.renderGameToText === "function"
        ? shellScene.renderGameToText()
        : JSON.stringify({ mode: "booting" });
    } catch {
      try {
        const shellScene = game.scene.getScene("CharacterSelectScene") as CharacterSelectScene;
        return typeof shellScene.renderGameToText === "function"
          ? shellScene.renderGameToText()
          : JSON.stringify({ mode: "booting" });
      } catch {
        return JSON.stringify({ mode: "booting" });
      }
    }
  };

  const isGameSceneReadyForManualStepping = () => {
    try {
      const scene = game.scene.getScene("GameScene") as GameScene;
      const text = typeof scene.renderGameToText === "function" ? scene.renderGameToText() : "";
      return text !== "" && JSON.parse(text).mode !== "booting";
    } catch {
      return false;
    }
  };

  window.__inkWuxiaTuning = {
    getSnapshot: () => serializeRunTuningSnapshot(readRunTuningSnapshot()),
    getSummary: () => formatRunTuningSnapshotSummary(readRunTuningSnapshot()),
    copySnapshot: async () => {
      const text = serializeRunTuningSnapshot(readRunTuningSnapshot());
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
      console.info(formatRunTuningSnapshotSummary(readRunTuningSnapshot()));
      return text;
    },
    getComparison: () => serializeRunTuningComparison(readRunTuningComparison()),
    getComparisonSummary: () => formatRunTuningComparisonSummary(readRunTuningComparison()),
    getProgressLine: () => formatRunTuningComparisonProgressLine(readRunTuningComparison()),
    getPlaytestStepLine: () => readRunPlaytestStepLine(),
    copyComparison: async () => {
      const text = serializeRunTuningComparison(readRunTuningComparison());
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
      console.info(formatRunTuningComparisonSummary(readRunTuningComparison()));
      return text;
    },
    getCharacterBalanceTable: () => serializeCharacterBalanceTable(readCharacterBalanceTable()),
    getCharacterBalanceSummary: () => formatCharacterBalanceTableSummary(readCharacterBalanceTable()),
    copyCharacterBalanceTable: async () => {
      const table = readCharacterBalanceTable();
      const text = serializeCharacterBalanceTable(table);
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
      console.info(formatCharacterBalanceTableSummary(table));
      return text;
    },
    getTempoEstimate: () => serializeRunTempoComparison(readRunTempoComparison()),
    getTempoEstimateSummary: () => formatRunTempoComparisonSummary(readRunTempoComparison()),
    getTempoPanelSummary: () => formatRunTempoPanelSummary(readRunTempoComparison()),
    copyTempoEstimate: async () => {
      const text = serializeRunTempoComparison(readRunTempoComparison());
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
      console.info(formatRunTempoComparisonSummary(readRunTempoComparison()));
      return text;
    },
    clearSamples: () => {
      localStorage.removeItem(RunTuningStorageKey);
      const summary = formatRunTuningSnapshotSummary(readRunTuningSnapshot());
      console.info(summary);
      return summary;
    },
    clearCurrentPresetSamples: () => {
      const presetId = getActiveRunBalancePresetOption().id;
      const samples = parseRunTuningSamples(localStorage.getItem(RunTuningStorageKey));
      localStorage.setItem(
        RunTuningStorageKey,
        serializeRunTuningSamples(removeRunTuningSamplesForPreset(samples, presetId)),
      );
      const summary = formatRunTuningSnapshotSummary(readRunTuningSnapshot());
      console.info(summary);
      return summary;
    },
    markLatestSample: (feedback) => {
      const presetId = getActiveRunBalancePresetOption().id;
      const samples = parseRunTuningSamples(localStorage.getItem(RunTuningStorageKey));
      localStorage.setItem(
        RunTuningStorageKey,
        serializeRunTuningSamples(
          applyRunTuningFeedbackToLatestSample(samples, presetId, { ...feedback, recordedAtMs: Date.now() }),
        ),
      );
      const summary = formatRunTuningSnapshotSummary(readRunTuningSnapshot());
      console.info(summary);
      return summary;
    },
    getBalancePreset: () => getActiveRunBalancePresetOption(),
    getBalancePresets: () => getRunBalancePresetOptions(),
    setBalancePreset: (id: string) => {
      setActiveRunBalancePresetId(id);
      const summary = formatRunTuningSnapshotSummary(readRunTuningSnapshot());
      console.info(summary);
      return summary;
    },
  };

  window.__inkWuxiaLab = {
    getSkillRewardSimulation: () => serializeSkillRewardSimulationReport(readSkillRewardSimulationReport()),
    getSkillRewardSimulationSummary: () => formatSkillRewardSimulationSummary(readSkillRewardSimulationReport()),
    copySkillRewardSimulation: async () => {
      const report = readSkillRewardSimulationReport();
      const text = serializeSkillRewardSimulationReport(report);
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
      console.info(formatSkillRewardSimulationSummary(report));
      return text;
    },
    getRunTreasureDropSimulation: () => serializeRunTreasureDropSimulationReport(readRunTreasureDropSimulationReport()),
    getRunTreasureDropSimulationSummary: () =>
      formatRunTreasureDropSimulationSummary(readRunTreasureDropSimulationReport()),
    copyRunTreasureDropSimulation: async () => {
      const report = readRunTreasureDropSimulationReport();
      const text = serializeRunTreasureDropSimulationReport(report);
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
      console.info(formatRunTreasureDropSimulationSummary(report));
      return text;
    },
    getSkillSynergyBalance: () => serializeSkillSynergyBalanceReport(readSkillSynergyBalanceReport()),
    getSkillSynergyBalanceSummary: () => formatSkillSynergyBalanceSummary(readSkillSynergyBalanceReport()),
    copySkillSynergyBalance: async () => {
      const report = readSkillSynergyBalanceReport();
      const text = serializeSkillSynergyBalanceReport(report);
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
      console.info(formatSkillSynergyBalanceSummary(report));
      return text;
    },
    getCharacterFixedSkillBaseline: () =>
      serializeCharacterFixedSkillBaselineReport(readCharacterFixedSkillBaselineReport()),
    getCharacterFixedSkillBaselineSummary: () =>
      formatCharacterFixedSkillBaselineSummary(readCharacterFixedSkillBaselineReport()),
    copyCharacterFixedSkillBaseline: async () => {
      const report = readCharacterFixedSkillBaselineReport();
      const text = serializeCharacterFixedSkillBaselineReport(report);
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
      console.info(formatCharacterFixedSkillBaselineSummary(report));
      return text;
    },
    getArtAssetSpec: () => serializeArtAssetSpecReport(readArtAssetSpecReport()),
    getArtAssetSpecSummary: () => formatArtAssetSpecSummary(readArtAssetSpecReport()),
    copyArtAssetSpec: async () => {
      const report = readArtAssetSpecReport();
      const text = serializeArtAssetSpecReport(report);
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
      console.info(formatArtAssetSpecSummary(report));
      return text;
    },
  };

  if (isExplicitDebugMode()) {
    installDevTestPanel();
  }

  window.advanceTime = async (ms: number) => {
    if (!isGameSceneReadyForManualStepping()) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, Math.max(0, ms)));
      return;
    }

    if (!manualLoopStarted) {
      testGame.loop.sleep();
      manualTime = window.performance.now();
      manualLoopStarted = true;
    }

    const duration = Math.max(0, ms);
    const steps = Math.max(1, Math.round(duration / fixedStepMs));
    const delta = duration > 0 ? duration / steps : fixedStepMs;

    for (let i = 0; i < steps; i++) {
      manualTime += delta;
      testGame.step(manualTime, delta);
    }

    await Promise.resolve();
  };

  window.__inkWuxiaTest = {
    startWave: (levelNumber: number, waveNumber: number) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      scene.restartForTestWave(levelNumber, waveNumber);
    },
    restartRunWithSeed: (seed: number, waveNumber = 1, autoLoadout = false, levelNumber?: number) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      scene.restartRunWithSeedForTest(seed, waveNumber, autoLoadout, levelNumber);
    },
    startAtSpawn: (spawnIndex: number) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      scene.restartForTestSpawn(spawnIndex);
    },
    showSkillReward: (rewardKind = "attack") => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.showSkillRewardChoiceForTest(rewardKind);
    },
    addRunTreasure: (treasureId) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.addRunTreasureForTest(treasureId);
    },
    showTreasurePanel: () => {
      const scene = game.scene.getScene("UIScene") as UIScene;
      return scene.showTreasureCompendiumForTest();
    },
    setBossHealth: (health: number) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      scene.setBossHealthForTest(health);
    },
    setPlayerState: (state) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      scene.setPlayerStateForTest(state);
    },
    setPlayerWeapon: (weapon) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.setPlayerWeaponForTest(weapon);
    },
    setPlayerFacing: (angle) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.setPlayerFacingForTest(angle);
    },
    teleportPlayer: (x, y) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.teleportPlayerForTest(x, y);
    },
    preloadMapArt: (x, y, padding, limit) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.preloadMapArtForTest(x, y, padding, limit);
    },
    getMapArtDebug: (x, y, padding) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.getMapArtDebugForTest(x, y, padding);
    },
    getPlayerArtDebug: () => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.getPlayerArtDebugForTest();
    },
    setTimeOfDay: (timeOfDay) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      scene.setTimeOfDayForTest(timeOfDay);
    },
    triggerHitStop: (durationMs: number, timeScale: number) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      scene.triggerHitStopForTest(durationMs, timeScale);
    },
    getSceneTimeScale: () => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.getTimeScaleForTest();
    },
    isPointWalkable: (x: number, y: number) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.isPointWalkableForTest(x, y);
    },
    clearEnemies: () => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      scene.clearEnemiesForTest();
    },
    spawnEnemy: (kind = "raider", offsetX = 72, offsetY = 0) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      scene.spawnEnemyForTest(kind, offsetX, offsetY);
    },
    spawnBaselineEnemyGroup: () => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      scene.spawnBaselineEnemyGroupForTest();
    },
    forceEnemyWindup: (kind = "raider", offsetX = 96, offsetY = 0, windupMs = 900) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.forceEnemyWindupForTest(kind, offsetX, offsetY, windupMs);
    },
    forceEnemyStrike: (kind = "raider", offsetX = 96, offsetY = 0) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.forceEnemyStrikeForTest(kind, offsetX, offsetY);
    },
    spawnNightlord: (nightlordId = "inkBlade", routeNodeIds = [], phase = 1) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.startNightlordForTest(nightlordId, routeNodeIds, phase);
    },
    startNightlordTrial: (trialId = "inkBladeTrial") => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.startNightlordTrialForTest(trialId);
    },
    setBossPhase: (phase) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.setBossPhaseForTest(phase);
    },
    forceBossSpecial: () => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.forceBossSpecialForTest();
    },
    counterBossSpecial: (method) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.counterBossSpecialForTest(method);
    },
    aimPlayerAtBoss: (durationMs) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.aimPlayerAtBossForTest(durationMs);
    },
    damageBoss: (damage, poiseDamage) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.damageBossForTest(damage, poiseDamage);
    },
    recoverPlayer: () => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.recoverPlayerForTest();
    },
    fortifyPlayer: (health, poise, qi) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.fortifyPlayerForTest(health, poise, qi);
    },
    getNightlordDebugSummary: () => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.getNightlordDebugSummaryForTest();
    },
    getNightlordRewriteFulfillment: () => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.getNightlordRewriteFulfillmentForTest();
    },
    selectPlayerVariant: (variantId) => {
      setStoredPlayerArtVariantId(variantId);
      const url = new URL(window.location.href);
      url.searchParams.set("player", variantId);
      window.location.assign(url.toString());
      return `selected ${variantId}`;
    },
    lobbyReady: () => {
      game.events.emit("hud:lobby-ready");
      return "lobby ready toggled";
    },
    lobbyStart: () => {
      game.events.emit("hud:lobby-start");
      return "lobby start requested";
    },
    forceNetplayDisconnect: () => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.forceNetplayDisconnectForTest();
    },
    equipRandomSkill: (skillId, slot) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.equipRandomSkillForTest(skillId, slot);
    },
    setSkillLevel: (skillId, level) => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.setSkillLevelForTest(skillId, level);
    },
    resetBuild: () => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.resetBuildForTest();
    },
    resetBattle: () => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.resetBattleForTest();
    },
    defeatPlayer: (reason = "测试败北") => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.defeatPlayerForTest(reason);
    },
    getBuildSummary: () => {
      const scene = game.scene.getScene("GameScene") as GameScene;
      return scene.getBuildSummaryForTest();
    },
    getRewardCardPositions: () => {
      try {
        const ui = game.scene.getScene("UIScene") as {
          multiplayerRewardCards?: Array<{
            container: { visible: boolean; getWorldTransformMatrix: () => { tx: number; ty: number } };
            bg?: { width: number; height: number };
            offerId: string | null;
            optionId: string | null;
          }>;
          multiplayerRewardPanel?: Phaser.GameObjects.Container;
        };
        const cards = ui.multiplayerRewardCards;
        if (!cards || cards.length === 0) return [];
        const panel = ui.multiplayerRewardPanel;
        return cards.map((card: (typeof cards)[number]) => {
          const worldMatrix = card.container.getWorldTransformMatrix();
          const bgWidth = card.bg?.width ?? 0;
          const bgHeight = card.bg?.height ?? 0;
          return {
            visible: card.container.visible,
            offerId: card.offerId,
            optionId: card.optionId,
            worldX: worldMatrix.tx,
            worldY: worldMatrix.ty,
            width: bgWidth,
            height: bgHeight,
            panelVisible: panel?.visible ?? false,
            panelX: (panel as { x?: number } | null)?.x ?? null,
            panelY: (panel as { y?: number } | null)?.y ?? null,
          };
        });
      } catch {
        return [];
      }
    },
    getRewardReplacementButtonPositions: () => {
      try {
        const ui = game.scene.getScene("UIScene") as {
          multiplayerRewardReplacementButtons?: Array<{
            container: { visible: boolean; getWorldTransformMatrix: () => { tx: number; ty: number } };
            bg?: { width: number; height: number };
            offerId: string | null;
            optionId: string | null;
            replaceSlot?: number;
            enabled: boolean;
          }>;
          multiplayerRewardPanel?: Phaser.GameObjects.Container;
        };
        const buttons = ui.multiplayerRewardReplacementButtons;
        if (!buttons || buttons.length === 0) return [];
        const panel = ui.multiplayerRewardPanel;
        return buttons.map((button: (typeof buttons)[number]) => {
          const worldMatrix = button.container.getWorldTransformMatrix();
          const bgWidth = button.bg?.width ?? 0;
          const bgHeight = button.bg?.height ?? 0;
          return {
            visible: button.container.visible,
            enabled: button.enabled,
            offerId: button.offerId,
            optionId: button.optionId,
            replaceSlot: button.replaceSlot,
            worldX: worldMatrix.tx,
            worldY: worldMatrix.ty,
            width: bgWidth,
            height: bgHeight,
            panelVisible: panel?.visible ?? false,
            panelX: (panel as { x?: number } | null)?.x ?? null,
            panelY: (panel as { y?: number } | null)?.y ?? null,
          };
        });
      } catch {
        return [];
      }
    },
  };
  installDebugRouteQueryAutoStart(game);
  installDebugNightlordQueryAutoStart(game);
}

function installDebugRouteQueryAutoStart(game: Phaser.Game) {
  const params = new URLSearchParams(window.location.search);
  const rawSeed = params.get("routeSeed") ?? params.get("runSeed");
  if (!rawSeed || params.get("nightlordTrial") || params.get("trial") || params.get("nightlord")) return;

  const seed = Number(rawSeed);
  if (!Number.isFinite(seed)) return;
  const wave = Number(params.get("routeWave") ?? "1");
  const rawLevel = params.get("routeLevel") ?? params.get("level");
  const levelNumber = rawLevel ? Number(rawLevel) : undefined;
  (game as GameWithRegistry).registry?.set("debugAutoLoadout", true);

  let attempts = 0;
  let consumed = false;
  const tryStart = () => {
    if (consumed) return;
    attempts += 1;
    try {
      const scene = game.scene.getScene("GameScene") as GameScene;
      if (!scene.scene.isActive()) throw new Error("GameScene is not active yet");
      scene.restartRunWithSeedForTest(
        seed,
        Number.isFinite(wave) ? wave : 1,
        true,
        Number.isFinite(levelNumber) ? levelNumber : undefined,
      );
      consumed = true;
    } catch {
      if (attempts < 120) window.setTimeout(tryStart, 100);
    }
  };

  window.setTimeout(tryStart, 100);
}

function installDebugNightlordQueryAutoStart(game: Phaser.Game) {
  const params = new URLSearchParams(window.location.search);
  const trialId = params.get("nightlordTrial") ?? params.get("trial");
  const nightlordId = params.get("nightlord") as NightlordId | null;
  if (!trialId && !nightlordId) return;
  (game as GameWithRegistry).registry?.set("debugAutoLoadout", true);

  const routeNodeIds = (params.get("nightlordRoutes") ?? params.get("routes") ?? "")
    .split(",")
    .map((nodeId) => nodeId.trim())
    .filter((nodeId): nodeId is EncounterNodeId => nodeId.length > 0);
  const phase = Number(params.get("phase") ?? "1");
  let attempts = 0;
  let consumed = false;

  const tryStart = () => {
    if (consumed) return;
    attempts += 1;
    try {
      const scene = game.scene.getScene("GameScene") as GameScene;
      if (!scene.scene.isActive()) throw new Error("GameScene is not active yet");
      if (trialId) {
        window.__inkWuxiaTest?.startNightlordTrial(trialId as NightlordTrialId);
      } else if (nightlordId) {
        window.__inkWuxiaTest?.spawnNightlord(nightlordId, routeNodeIds, Number.isFinite(phase) ? phase : 1);
      }
      consumed = true;
    } catch {
      if (attempts < 120) window.setTimeout(tryStart, 100);
    }
  };

  window.setTimeout(tryStart, 100);
}
