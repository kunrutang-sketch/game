/**
 * 波次管理器：负责长夜远征中的路线选择、节点战斗、休整顿悟和夜主终战。
 */
import Phaser from "phaser";
import { Player } from "../entities/Player";
import { Enemy } from "../entities/Enemy";
import { VFXManager } from "../vfx/VFXManager";
import { audio, type AudioPlayOptions } from "../audio/AudioManager";
import { loadEnemyAnimatedArt } from "../assets/EnemyArt";
import { getLegacyTreasureIconTextureKey } from "../assets/LegacyTreasureIconArt";
import { getRunTreasureIconTextureKey } from "../assets/RunTreasureIconArt";
import { getSelectedPlayerArtVariantId } from "../assets/PlayerArt";
import type { MapRouteAnchor } from "../arenas/Arena";
import {
  ArenaConfig,
  SkillConfigs,
  WeaponConfigs,
  getLevelConfig,
  normalizeLevelIndex,
  type EnemyKind,
  type SkillId,
} from "../config/GameConfig";
import {
  EncounterNodes,
  EncounterRewardLabels,
  NightlordWaveNumber,
  RunEncounterCount,
  getEncounterCombatProfile,
  getEncounterSpawns,
  getRouteRestHealRatio,
  type EncounterRewardKind,
  type EncounterNodeConfig,
  type EncounterNodeId,
  type EnemySpawn,
  type RouteOption,
} from "../game/EncounterConfig";
import {
  completeCurrentEncounter,
  completeRun,
  createRunState,
  getRunProgress,
  getRunWaveNumber,
  selectRouteNode,
  startNightlord,
  type RunProgress,
  type RogueliteRunState,
} from "../game/RunState";
import { getRouteRiskRewardPreview, type RouteRiskRewardPreview } from "../game/RouteChoicePreview";
import {
  getPresetRouteIdentityLine,
  getPresetRouteOptions,
  getRunPreset,
  getRunPresetRoutePlanSummary,
  getRouteBuildDirectionLine,
  getSelectedRunPresetId,
  type RunPresetId,
} from "../game/RunPresets";
import {
  applyDailyChallengeRouteFocus,
  createDailyChallengeHudState,
  getSelectedDailyChallenge,
  type DailyChallengeConfig,
  type DailyChallengeHudState,
} from "../game/DailyChallenge";
import {
  createBiomeRouteIdentityHudState,
  getEncounterBiomeIdentity,
  getEncounterBiomeIdentityDetailLine,
  type BiomeRouteIdentity,
  type BiomeRouteIdentityHudState,
} from "../game/BiomeRouteIdentity";
import {
  createRouteWagerRecord,
  formatRouteWagerSettlementLabel,
  fulfillRouteWagerRecord,
  getRouteWagerChecklistItems,
  type RouteWagerChecklistItem,
  type RouteWagerFulfillmentFlags,
  type RouteWagerRecord,
} from "../game/RouteWagerFulfillment";
import {
  FirstRouteBeaconDistance,
  FirstRouteBeaconMaxTravelDistance,
  FirstRouteBeaconMinTravelDistance,
  InsightBeaconDistance,
  InsightBeaconRadius,
  LaterRouteBeaconDistance,
  RouteBeaconRadius,
  createLocalChoiceAnchors,
  createLocalEncounterSpawns,
  estimateWalkablePathDistance,
  type MapPlacementBounds,
  type MapPlacementPoint,
} from "../game/MapEncounterPlacement";
import {
  getNightTidePressure,
  scaleAttackDelayMs,
  scaleEnemyVitals,
  scaleRouteEnemyVitals,
  type NightTidePressure,
} from "../game/NightTide";
import { RunBalance, getNightlordBossHealthMultiplier } from "../game/RunBalance";
import {
  CalamityTierStorageKey,
  formatCalamityAffixLine,
  getCalamityAffixes,
  getCalamityTierConfig,
  parseCalamityTier,
  scaleCalamityAttackDelayMs,
  scaleCalamityEnemyVitals,
  type CalamityTierConfig,
} from "../game/CalamityConfig";
import {
  NightlordList,
  getNightlordBossPhase,
  getNightlordBossPhaseLabel,
  getNightlordBossPhaseRuntime,
  getNightlordAddSpawns,
  getNightlordAttackDelayMultiplierForRoutes,
  getNightlordBossHealthMultiplierForRoutes,
  getNightlordRouteBossHealthMultiplier,
  getNightlordRouteModifierPreview,
  getNightlordRouteModifierPreviewPanel,
  getNightlordRoutePressureRuntime,
  getNightlordConfig,
  getNightlordCommercialPhaseDesign,
  type NightlordRoutePressureRuntime,
  type NightlordId,
} from "../game/NightlordConfig";
import { getNightlordBattlefieldRuntime, type NightlordBattlefieldRuntime } from "../game/NightlordBattlefield";
import { getWatchBossEncounter, type WatchBossEncounter } from "../game/NightBossConfig";
import type { BossPhase, BossPhaseRuntime } from "./EnemyAI";
import type { SafeZoneSnapshot } from "../game/SafeZone";
import {
  createResourceSnapshot,
  createRunDiagnostics,
  recordLoadoutConfirmed,
  recordNightlordStarted,
  recordRouteEnded,
  recordRouteSelected,
  recordRouteStarted,
  recordRunEnded,
  summarizeRunDiagnostics,
  type RunDiagnostics,
  type RunDiagnosticsSummary,
} from "../game/RunDiagnostics";
import {
  RunTuningStorageKey,
  appendRunTuningSample,
  createRunTuningSample,
  formatRunTuningLine,
  parseRunTuningSamples,
  serializeRunTuningSamples,
  summarizeRunTuningSamples,
  summarizeRunTuningSamplesForPreset,
  type RunTuningReport,
} from "../game/RunTuning";
import { createMatchSummary, formatMatchSummary, type MatchSummary } from "../game/MatchSummary";
import { createRunBuildRecap } from "../game/RunBuildRecap";
import { getCharacterSectId } from "../game/CharacterIdentity";
import { createRunNextSuggestion } from "../game/RunNextSuggestion";
import {
  createRoutePressurePlan,
  type RouteOpportunityAmbushCount,
  type RoutePressurePlan,
} from "../game/RoutePressureEvents";
import { createRouteMiniObjectiveSpec, type RouteMiniObjectiveSpec } from "../game/RouteMiniObjectives";
import {
  getActiveRouteEventChainStep,
  getRouteEventChainPreview,
  type RouteEventChainPreview,
} from "../game/RouteEventChains";
import type { HighlightMoment } from "../game/RunRecap";
import { createRewardChoicePressureSummary } from "../game/RetentionLoop";
import {
  HighRiskRewardSourceLabel,
  MapMutationRewardSourceLabel,
  TideEdgeRewardSourceLabel,
  createHighRiskSpoilsEchoLabels,
  formatRunEventRewardEffect,
  getRunEventRewardOptions,
  type RunEventRewardOption,
} from "../game/RunEventRewards";
import {
  createRunMapMutation,
  formatOpportunityRewardEffect,
  getMapMutationExtraSpawns,
  getMapMutationRouteLabel,
  getPoiService,
  getTideEdgeOpportunity,
  getTideEdgeOpportunityRewardEffect,
  type ActiveMapMutation,
  type MapMutationId,
  type OpportunityRewardEffect,
  type PoiServiceConfig,
  type TideEdgeOpportunity,
} from "../game/WorldOpportunities";
import {
  RelicConfigs,
  RelicStorageKey,
  applyLegacyTreasureReforgeOffer,
  autoEquipLegacyTreasures,
  awardRelicProgress,
  canReforgeLegacyTreasure,
  createLegacyTreasureReforgeOffer,
  createDefaultRelicSave,
  dismantleLegacyTreasure,
  equipLegacyTreasureSelection,
  equipRelicSelection,
  getEquippedLegacyTreasures,
  getLegacyTreasureAffixLabels,
  getLegacyTreasureDismantleDustValue,
  getLegacyTreasureDropRuleLines,
  getLegacyTreasureEquippedLabels,
  getLegacyTreasureLabel,
  getLegacyTreasureRarityLabel,
  getLegacyTreasureRecommendationLabel,
  getLegacyTreasureReforgeCost,
  getLegacyTreasureResonanceLabels,
  getLegacyTreasureScoreGrade,
  getLegacyTreasureScoreValue,
  getLegacyTreasureSlotCount,
  getLegacyTreasureSortModeLabel,
  getNextLegacyTreasureSortMode,
  getRelicLabel,
  getRelicSlotCount,
  isLatestLegacyTreasure,
  parseRelicSave,
  serializeRelicSave,
  sortLegacyTreasuresForCollection,
  toggleLegacyTreasureLock,
  toggleEquippedRelic,
  LegacyTreasureAffixConfigs,
  LegacyTreasureSlotLabels,
  type LegacyTreasure,
  type LegacyTreasureReforgeOffer,
  type LegacyTreasureSortMode,
  type RelicAwardResult,
  type RelicId,
  type RelicSaveData,
} from "../progression/Relics";
import {
  MaxRunTreasureSlots,
  getRunTreasureDropSourceHint,
  getRunTreasureDistillReward,
  getRunTreasureConfig,
  getRunTreasureIncomingBuildHints,
  getRunTreasureLabel,
  getRunTreasureRarityPresentation,
  getRunTreasureResonanceReward,
  type RunTreasureDropTier,
  type RunTreasureId,
  type RunTreasurePerformanceGrade,
} from "../progression/RunTreasures";
import {
  DefaultSectId,
  SectBuildList,
  SectBuildStorageKey,
  applySectBuildState,
  formatSectInsightFocusLine,
  formatSectStatLine,
  getSectBuildConfig,
  getSectInsightMatchPreview,
  getSectMartialInsightOptions,
  parseSectId,
  type SectBuildRuntimeState,
  type SectId,
} from "../progression/SectBuilds";
import { getMartialInsightLabel, type MartialInsightConfig } from "./MartialInsights";
import type { MartialInsightId } from "./MartialInsights";
import { getRestedHealth } from "./PlayerProgression";
import {
  applySectSkillLoadout,
  MaxSkillUpgradeLevel,
  SectSkillLoadouts,
  getFirstEmptyRandomSkillSlot,
  getRandomSkillSlots,
  getSkillRewardMetadata,
  getSkillRewardOptions,
  getSkillUpgradeLevel,
  type SkillRewardOption,
} from "./SkillLoadout";
import { createSkillSynergyState, getSkillSynergyActivationChange, type SkillSynergyState } from "./SkillSynergies";

export interface WaveDeps {
  scene: Phaser.Scene;
  player?: Player;
  enemies: Enemy[];
  enemyGroup: Phaser.Physics.Arcade.Group;
  vfx: VFXManager;
  markHudDirty: () => void;
  getMessage?: () => string;
  getNightlordCombatRecap?: () => string;
  getHybridHintLabels?: (rewardKind: EncounterRewardKind) => string[];
  onMartialInsightApplied?: (insightId: MartialInsightId) => void;
  onHighlight?: (type: HighlightMoment["type"], label: string, description: string) => void;
  onRunCleared?: (relicSummary: string) => string;
  setMessage: (msg: string) => void;
  setGameOver: (value: boolean) => void;
  setResting: (value: boolean) => void;
}

type SectRuntimePlayer = Player & SectBuildRuntimeState;

const TargetGuidanceCacheCellSize = 160;
const NightlordSealFallbackDistance = 1460;
const RouteObjectiveEliteKinds = new Set<EnemyKind>([
  "brute",
  "fallenMonk",
  "shaolinTraitor",
  "escortBoxBrute",
  "saltPoleFighter",
  "jinyiGuard",
  "tangmenDefector",
  "wuxingAcolyte",
  "tombTraitor",
  "operaMaskAssassin",
  "mechanismBoxAgent",
  "qinStringKiller",
  "talismanDaoist",
  "eliteIronGuard",
  "eliteRedArcher",
  "eliteShadowAssassin",
  "eliteBellCultist",
  "elitePoisonHermit",
  "eliteBannerCaptain",
]);

interface TargetGuidanceMetrics {
  distance: number;
  directDistance: number;
  direction: string;
  inRange: boolean;
  reachable: boolean;
}

interface CompletedRouteRewardContext {
  node: EncounterNodeConfig;
  formationLabel: string;
  highRiskWin: boolean;
  poiService: PoiServiceConfig;
  tideEdgeOpportunity: TideEdgeOpportunity | null;
  mapMutationId: MapMutationId | null;
  mapMutationLabel: string;
  clearDurationMs: number | null;
  healthRatioAfterCombat: number;
  noDamageTaken: boolean | null;
}

interface RouteOpportunityContext {
  biomeIdentity: BiomeRouteIdentity | null;
  eventChain: RouteEventChainPreview | null;
  poiService: PoiServiceConfig;
  miniObjective: RouteMiniObjectiveSpec;
  tideEdgeOpportunity: TideEdgeOpportunity | null;
  mapMutationId: MapMutationId | null;
  mapMutationLabel: string;
  pressurePlan: RoutePressurePlan;
}

interface HighRiskSpoilsEcho {
  routeLabel: string;
  insightLabel: string;
  nightlordLabel: string;
  settlementLabel: string;
}

interface ActiveMapRouteChoice {
  option: RouteOption;
  preview: RouteRiskRewardPreview;
  opportunities: RouteOpportunityContext;
  anchor: MapRouteAnchor;
  radius: number;
  color: number;
  beam: Phaser.GameObjects.Rectangle;
  halo: Phaser.GameObjects.Arc;
  ring: Phaser.GameObjects.Arc;
  core: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
  guide: Phaser.GameObjects.Text;
  detail: Phaser.GameObjects.Text;
  hit: Phaser.GameObjects.Rectangle;
  objects: Phaser.GameObjects.GameObject[];
}

interface ActiveRouteGuide {
  ray: Phaser.GameObjects.Rectangle;
  tip: Phaser.GameObjects.Text;
  label: Phaser.GameObjects.Text;
  objects: Phaser.GameObjects.GameObject[];
}

interface ActiveMapInsightChoice {
  insight: MartialInsightConfig;
  rewardKind: EncounterRewardKind;
  anchor: MapRouteAnchor;
  radius: number;
  color: number;
  beam: Phaser.GameObjects.Rectangle;
  halo: Phaser.GameObjects.Arc;
  ring: Phaser.GameObjects.Arc;
  core: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
  guide: Phaser.GameObjects.Text;
  detail: Phaser.GameObjects.Text;
  hit: Phaser.GameObjects.Rectangle;
  objects: Phaser.GameObjects.GameObject[];
}

interface ActiveNightlordObjective {
  anchor: MapRouteAnchor;
  radius: number;
  color: number;
  beam: Phaser.GameObjects.Rectangle;
  halo: Phaser.GameObjects.Arc;
  ring: Phaser.GameObjects.Arc;
  core: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
  guide: Phaser.GameObjects.Text;
  detail: Phaser.GameObjects.Text;
  hit: Phaser.GameObjects.Rectangle;
  objects: Phaser.GameObjects.GameObject[];
}

type RouteOpportunityPointKind =
  | "poiService"
  | "tideEdge"
  | "mapMutation"
  | "routePressure"
  | "routeObjective"
  | "routeEventChain";

interface ActiveRouteOpportunityPoint {
  id: string;
  kind: RouteOpportunityPointKind;
  typeLabel: string;
  label: string;
  summaryLabel: string;
  detailLabel: string;
  costLabel: string;
  rewardEffect: OpportunityRewardEffect;
  ambushCount: RouteOpportunityAmbushCount;
  expiresAtMs: number | null;
  radius: number;
  color: number;
  anchor: MapRouteAnchor;
  beam: Phaser.GameObjects.Rectangle;
  halo: Phaser.GameObjects.Arc;
  ring: Phaser.GameObjects.Arc;
  core: Phaser.GameObjects.Arc;
  labelText: Phaser.GameObjects.Text;
  detailText: Phaser.GameObjects.Text;
  timerText: Phaser.GameObjects.Text;
  hit: Phaser.GameObjects.Rectangle;
  objects: Phaser.GameObjects.GameObject[];
}

export interface MapRouteChoiceHudState {
  active: boolean;
  instruction: string;
  choices: Array<{
    nodeId: EncounterNodeId;
    label: string;
    rewardLabel: string;
    riskLabel: string;
    biomeId: string;
    biomeLabel: string;
    biomePreviewLabel: string;
    biomeRiskLabel: string;
    biomeRewardLabel: string;
    biomePressureLabel: string;
    eventChainId: string;
    eventChainLabel: string;
    eventChainStepLabel: string;
    eventChainProgressLabel: string;
    eventChainPreviewLabel: string;
    eventChainRiskLabel: string;
    eventChainRewardLabel: string;
    badgeLabel: string;
    summaryLabel: string;
    detailLabel: string;
    compositionLabel: string;
    familyPreviewLabel: string;
    eliteVariantLabels: readonly string[];
    counterplayLabel: string;
    scoreBreakdownLabel: string;
    buildDirectionLabel: string;
    wagerStakeLabel: string;
    wagerConsequenceLabel: string;
    wagerPromiseLabel: string;
    anchorLabel: string;
    x: number;
    y: number;
    distance: number;
    direction: string;
    inRange: boolean;
    reachable: boolean;
  }>;
}

export interface MapRewardChoiceHudState {
  active: boolean;
  instruction: string;
  echoLabel: string;
  choices: Array<{
    label: string;
    rewardLabel: string;
    badgeLabel: string;
    echoLabel: string;
    anchorLabel: string;
    x: number;
    y: number;
    distance: number;
    direction: string;
    inRange: boolean;
    reachable: boolean;
  }>;
}

export interface RouteOpportunityHudState {
  active: boolean;
  summaryLabel: string;
  points: Array<{
    id: string;
    kind: RouteOpportunityPointKind;
    typeLabel: string;
    label: string;
    summaryLabel: string;
    detailLabel: string;
    costLabel: string;
    ambushCount: RouteOpportunityAmbushCount;
    x: number;
    y: number;
    distance: number;
    direction: string;
    inRange: boolean;
    reachable: boolean;
    expiresInMs: number | null;
  }>;
}

export interface MapNightlordObjectiveHudState {
  active: boolean;
  label: string;
  anchorLabel: string;
  x: number;
  y: number;
  distance: number;
  direction: string;
  inRange: boolean;
  reachable: boolean;
  triggerHint: string;
  echoLabel: string;
  rewriteSummaryLabel: string;
  rewriteHighlightLabels: readonly string[];
  rewriteLabels: readonly string[];
}

export interface RouteWagerHudState {
  active: boolean;
  routeLabel: string;
  stakeLabel: string;
  promiseLabel: string;
  allFulfilled: boolean;
  items: RouteWagerChecklistItem[];
}

export interface NightlordRewriteFulfillmentRuntime {
  nightlordId: NightlordId;
  bossKind: EnemyKind;
  selectedNodeIds: readonly EncounterNodeId[];
  rewriteSummaryLabel: string;
  rewriteHighlightLabels: readonly string[];
  rewriteLabels: readonly string[];
  openingEchoLabels: readonly string[];
  openingEchoMessage: string;
  addSpawnCount: number;
  addSpawnKinds: readonly EnemyKind[];
  routeBossHealthMultiplier: number;
  totalBossHealthMultiplier: number;
  attackDelayMultiplier: number;
  sampledBossAttackDelayMs: number;
  bossAttackDelayRangeMs: {
    min: number;
    max: number;
  };
  specialCooldownMultiplier: number;
  battlefieldPulseMultiplier: number;
  followupDamageMultiplier: number;
  followupRadiusMultiplier: number;
  followupQiDrainMultiplier: number;
  punishWindowMultiplier: number;
  battlefieldRuleLabel: string;
  battlefieldPressureScore: number;
}

export interface NightlordOpeningEchoRuntime {
  readonly labels: readonly string[];
  readonly message: string;
}

export interface NightlordPhaseCueRuntime {
  readonly headline: string;
  readonly detailLabels: readonly string[];
  readonly message: string;
}

export interface SectHudState {
  id: SectId;
  label: string;
  statLine: string;
  insightFocusLine: string;
  chosen: boolean;
}

export class WaveManager {
  private s: Phaser.Scene;
  private player?: Player;
  private enemies: Enemy[];
  private enemyGroup: Phaser.Physics.Arcade.Group;
  private vfx: VFXManager;
  private markHudDirty: () => void;
  private getMessage: () => string;
  private getNightlordCombatRecap: () => string;
  private getHybridHintLabels: (rewardKind: EncounterRewardKind) => string[];
  private onMartialInsightApplied: (insightId: MartialInsightId) => void;
  private onHighlight: (type: HighlightMoment["type"], label: string, description: string) => void;
  private onRunCleared?: (relicSummary: string) => string;
  private setMessage: (msg: string) => void;
  private setGameOver: (value: boolean) => void;
  private setResting: (value: boolean) => void;

  private currentLevel = 0;
  private wave = 0;
  private totalWaves = NightlordWaveNumber;
  private runState: RogueliteRunState = createRunState();
  private currentRouteLabel = "";
  private currentNightTide: NightTidePressure = getNightTidePressure(0);
  private runPresetId: RunPresetId = getSelectedRunPresetId();
  private activeDailyChallenge: DailyChallengeConfig | null = getSelectedDailyChallenge();
  private relicSave: RelicSaveData = createDefaultRelicSave();
  private runRewardRecorded = false;
  private selectedSectId: SectId = DefaultSectId;
  private selectedNightlordId: NightlordId = NightlordList[0].id;
  private selectedCalamityTier = 0;
  private currentCalamity: CalamityTierConfig = getCalamityTierConfig(0);
  private activeMapMutation: ActiveMapMutation | null = null;
  private lastSafeZoneSnapshot: SafeZoneSnapshot | null = null;
  private currentRouteOpportunities: RouteOpportunityContext | null = null;
  private currentRouteAnchor: MapRouteAnchor | null = null;
  private sectBuildChosen = false;
  private relicLoadoutChosen = false;
  private runDiagnostics: RunDiagnostics = createRunDiagnostics(0);
  private runTuningReport: RunTuningReport = summarizeRunTuningSamples([]);
  private highRiskGainLabels: string[] = [];
  private runEventRewardLabels: string[] = [];
  private highRiskSpoilsEchoLabels: string[] = [];
  private currentHighRiskSpoilsEcho: HighRiskSpoilsEcho | null = null;
  private routeWagerRecords: RouteWagerRecord[] = [];
  private currentRouteWagerKey: string | null = null;
  private routeAnchors: MapRouteAnchor[] = [];
  private activeMapRouteChoices: ActiveMapRouteChoice[] = [];
  private activeRouteGuide: ActiveRouteGuide | null = null;
  private activeMapInsightChoices: ActiveMapInsightChoice[] = [];
  private activeNightlordObjective: ActiveNightlordObjective | null = null;
  private activeRouteOpportunityPoints: ActiveRouteOpportunityPoint[] = [];
  private claimedRouteOpportunityPointIds = new Set<string>();
  private spawnedWatchBossKeys = new Set<string>();
  private routeOpportunityPointLayerActive = false;
  private selectingMapRoute = false;
  private selectingMapInsight = false;
  private nightlordCombatStarted = false;
  private isPointWalkable: (x: number, y: number) => boolean = () => true;
  private targetGuidanceCache = new Map<string, Pick<TargetGuidanceMetrics, "distance" | "reachable">>();
  private lastRouteHint = "";
  private lastInsightHint = "";
  private lastNightlordObjectiveHint = "";

  constructor(deps: WaveDeps) {
    this.s = deps.scene;
    this.player = deps.player;
    this.enemies = deps.enemies;
    this.enemyGroup = deps.enemyGroup;
    this.vfx = deps.vfx;
    this.markHudDirty = deps.markHudDirty;
    this.getMessage = deps.getMessage ?? (() => "");
    this.getNightlordCombatRecap = deps.getNightlordCombatRecap ?? (() => "");
    this.getHybridHintLabels = deps.getHybridHintLabels ?? (() => []);
    this.onMartialInsightApplied = deps.onMartialInsightApplied ?? (() => undefined);
    this.onHighlight = deps.onHighlight ?? (() => undefined);
    this.onRunCleared = deps.onRunCleared;
    this.setMessage = deps.setMessage;
    this.setGameOver = deps.setGameOver;
    this.setResting = deps.setResting;
  }

  private bringSceneToTop(key?: string) {
    (this.s.scene as ScenePluginWithLayering).bringToTop?.(key);
  }

  get currentLevelIndex() {
    return this.currentLevel;
  }

  get waveNumber() {
    return this.wave;
  }

  get totalWaveCount() {
    return this.totalWaves;
  }

  get runTitle() {
    return "长夜夜行";
  }

  get runSeed() {
    return this.runState.seed;
  }

  get selectedRouteCount() {
    return this.runState.selectedNodeIds.length;
  }

  getSelectedRouteIds(): EncounterNodeId[] {
    return [...this.runState.selectedNodeIds];
  }

  get selectedSectBuildId(): SectId {
    return this.selectedSectId;
  }

  getRunHudState(): RunProgress {
    return getRunProgress(this.runState, this.currentRouteLabel);
  }

  getDailyChallengeHudState(): DailyChallengeHudState {
    return createDailyChallengeHudState(this.activeDailyChallenge);
  }

  getNightTideHudState(): NightTidePressure {
    return this.currentNightTide;
  }

  getNightlordHudState() {
    const config = getNightlordConfig(this.selectedNightlordId);
    return {
      id: config.id,
      label: config.label,
      theme: config.theme,
      routeModifierCount: this.runState.selectedNodeIds.length,
    };
  }

  getBossPhase(health: number, maxHealth: number): BossPhase {
    return getNightlordBossPhase(this.selectedNightlordId, health, maxHealth);
  }

  getBossPhaseRuntime(phase: BossPhase): BossPhaseRuntime {
    return getNightlordBossPhaseRuntime(this.selectedNightlordId, phase);
  }

  getBossPhaseLabel(phase: BossPhase): string {
    return getNightlordBossPhaseLabel(this.selectedNightlordId, phase);
  }

  getNightlordRoutePressureRuntime(): NightlordRoutePressureRuntime {
    return getNightlordRoutePressureRuntime(this.selectedNightlordId, this.runState.selectedNodeIds);
  }

  hasSelectedRouteNode(nodeId: EncounterNodeId): boolean {
    return this.runState.selectedNodeIds.includes(nodeId);
  }

  getNightlordBattlefieldRuntime(): NightlordBattlefieldRuntime {
    return getNightlordBattlefieldRuntime(this.selectedNightlordId, this.runState.selectedNodeIds);
  }

  getNightlordOpeningEchoRuntime(): NightlordOpeningEchoRuntime {
    const selectedNodeIds = this.runState.selectedNodeIds;
    const routePressure = getNightlordRoutePressureRuntime(this.selectedNightlordId, selectedNodeIds);
    const addSpawnCount = getNightlordAddSpawns(this.selectedNightlordId, selectedNodeIds).length;
    const routeBossHealthMultiplier = getNightlordRouteBossHealthMultiplier(this.selectedNightlordId, selectedNodeIds);
    const attackDelayMultiplier = getNightlordAttackDelayMultiplierForRoutes(this.selectedNightlordId, selectedNodeIds);

    const labels = [
      addSpawnCount > 0 ? `增援+${addSpawnCount}` : "",
      routeBossHealthMultiplier > 1.001 ? "体魄强化" : routeBossHealthMultiplier < 0.999 ? "体魄削弱" : "",
      attackDelayMultiplier < 0.999 ? "出手加快" : attackDelayMultiplier > 1.001 ? "出手蓄势" : "",
      routePressure.specialCooldownMultiplier < 0.995
        ? "绝技更频"
        : routePressure.specialCooldownMultiplier > 1.005
          ? "绝技延后"
          : "",
      routePressure.battlefieldPulseMultiplier > 1.02
        ? "战场脉动增强"
        : routePressure.battlefieldPulseMultiplier < 0.98
          ? "战场脉动减弱"
          : "",
      routePressure.followupDamageMultiplier > 1.03 || routePressure.followupRadiusMultiplier > 1.03 ? "追击变强" : "",
      routePressure.followupQiDrainMultiplier > 1.03 ? "封息加深" : "",
      routePressure.punishWindowMultiplier < 0.98 ? "破绽收窄" : "",
    ].filter((label) => label.length > 0);
    const compactLabels = (labels.length > 0 ? labels : ["终战稳定"]).slice(0, 3);

    return {
      labels: compactLabels,
      message: `夜封回响：${compactLabels.join(" / ")}`,
    };
  }

  getNightlordPhaseCueRuntime(phase: BossPhase): NightlordPhaseCueRuntime {
    const bossRuntime = this.getBossPhaseRuntime(phase);
    const battlefield = this.getNightlordBattlefieldRuntime();
    const effectiveAttackDelayMultiplier = bossRuntime.attackDelayMultiplier * battlefield.bossAttackDelayMultiplier;
    const effectiveSpecialCooldownMultiplier =
      bossRuntime.specialCooldownMultiplier * battlefield.effectiveSpecialCooldownMultiplier;
    const tacticalLabels = getNightlordPhaseTacticalLabels(this.selectedNightlordId, phase);
    const commercialPhase = getNightlordCommercialPhaseDesign(this.selectedNightlordId, phase);
    const detailLabels = [
      commercialPhase?.signatureLabel ?? "",
      commercialPhase?.punishWindowLabel ?? "",
      commercialPhase?.arenaPressureLabel ?? "",
      ...tacticalLabels,
      bossRuntime.summonKinds.length > 0 ? "夜封增援将至" : "",
      battlefield.effectiveBattlefieldPulseMultiplier > 1.02 ? "战场脉动增强" : "",
      effectiveAttackDelayMultiplier < 0.98 ? "出手加快" : "",
      effectiveSpecialCooldownMultiplier < 0.96 ? "绝技回转加快" : "",
      bossRuntime.alphaPulse ? "杀势外显" : "",
    ]
      .filter((label) => label.length > 0)
      .slice(0, 4);
    const headline = getNightlordPhaseHeadline(this.selectedNightlordId, phase);

    return {
      headline,
      detailLabels,
      message: detailLabels.length > 0 ? `${headline} / ${detailLabels.join(" / ")}` : headline,
    };
  }

  getNightlordRewriteFulfillmentRuntime(): NightlordRewriteFulfillmentRuntime {
    const selectedNodeIds = [...this.runState.selectedNodeIds];
    const nightlord = getNightlordConfig(this.selectedNightlordId);
    const rewritePanel = getNightlordRouteModifierPreviewPanel(this.selectedNightlordId, selectedNodeIds);
    const addSpawns = getNightlordAddSpawns(this.selectedNightlordId, selectedNodeIds);
    const routePressure = getNightlordRoutePressureRuntime(this.selectedNightlordId, selectedNodeIds);
    const battlefield = getNightlordBattlefieldRuntime(this.selectedNightlordId, selectedNodeIds);
    const openingEcho = this.getNightlordOpeningEchoRuntime();

    return {
      nightlordId: this.selectedNightlordId,
      bossKind: nightlord.bossKind,
      selectedNodeIds,
      rewriteSummaryLabel: rewritePanel.summaryLabel,
      rewriteHighlightLabels: rewritePanel.highlightLabels,
      rewriteLabels: rewritePanel.labels,
      openingEchoLabels: openingEcho.labels,
      openingEchoMessage: openingEcho.message,
      addSpawnCount: addSpawns.length,
      addSpawnKinds: addSpawns.map(([kind]) => kind),
      routeBossHealthMultiplier: getNightlordRouteBossHealthMultiplier(this.selectedNightlordId, selectedNodeIds),
      totalBossHealthMultiplier: getNightlordBossHealthMultiplierForRoutes(
        this.selectedNightlordId,
        selectedNodeIds,
        getNightlordBossHealthMultiplier(),
      ),
      attackDelayMultiplier: getNightlordAttackDelayMultiplierForRoutes(this.selectedNightlordId, selectedNodeIds),
      sampledBossAttackDelayMs: this.getEnemyAttackDelay(1000, 1000, true),
      bossAttackDelayRangeMs: {
        min: this.getEnemyAttackDelay(600, 600, true),
        max: this.getEnemyAttackDelay(1600, 1600, true),
      },
      specialCooldownMultiplier: routePressure.specialCooldownMultiplier,
      battlefieldPulseMultiplier: routePressure.battlefieldPulseMultiplier,
      followupDamageMultiplier: routePressure.followupDamageMultiplier,
      followupRadiusMultiplier: routePressure.followupRadiusMultiplier,
      followupQiDrainMultiplier: routePressure.followupQiDrainMultiplier,
      punishWindowMultiplier: routePressure.punishWindowMultiplier,
      battlefieldRuleLabel: battlefield.label,
      battlefieldPressureScore: battlefield.finalPressureScore,
    };
  }

  startNightlordForTest(
    nightlordId: string = this.selectedNightlordId,
    routeNodeIds: readonly string[] = this.runState.selectedNodeIds,
    anchor?: MapRouteAnchor,
  ): string {
    if (!import.meta.env.DEV) return "开发工具不可用";
    const nightlord =
      NightlordList.find((config) => config.id === nightlordId) ?? getNightlordConfig(this.selectedNightlordId);
    const selectedNodeIds = this.normalizeRouteNodeIdsForTest(routeNodeIds);

    this.selectedNightlordId = nightlord.id;
    this.runRewardRecorded = false;
    this.runDiagnostics = createRunDiagnostics(this.s.time.now);
    this.runState = {
      ...this.runState,
      phase: "nightlord",
      encounterIndex: RunEncounterCount,
      selectedNodeIds,
      currentNodeId: null,
      completedAtMs: null,
    };
    this.clearMapRouteChoices();
    this.clearMapInsightChoices();
    this.clearRouteOpportunityPoints();
    this.clearNightlordObjective();
    this.nightlordCombatStarted = false;
    this.spawnNightlordWave(anchor, "poi");

    return `夜主 ${nightlord.label} 已生成，携带 ${selectedNodeIds.length} 条路线回响`;
  }

  getCalamityHudState() {
    return {
      ...this.currentCalamity,
      affixLine: formatCalamityAffixLine(this.currentCalamity),
    };
  }

  getMapMutationHudState() {
    if (!this.activeMapMutation) return null;
    return {
      id: this.activeMapMutation.config.id,
      label: this.activeMapMutation.config.label,
      description: this.activeMapMutation.config.description,
      targetNodeId: this.activeMapMutation.targetNodeId,
      targetLabel: EncounterNodes[this.activeMapMutation.targetNodeId].label,
    };
  }

  getRelicHudState(): RelicSaveData {
    return this.relicSave;
  }

  getSectHudState(): SectHudState {
    const sect = getSectBuildConfig(this.selectedSectId);

    return {
      id: sect.id,
      label: sect.label,
      statLine: formatSectStatLine(sect.id),
      insightFocusLine: formatSectInsightFocusLine(sect.id),
      chosen: this.sectBuildChosen,
    };
  }

  getRunDiagnostics(nowMs = this.s.time.now): RunDiagnosticsSummary {
    return summarizeRunDiagnostics(this.runDiagnostics, nowMs);
  }

  getMatchSummary(nowMs = this.s.time.now): MatchSummary {
    const player = this.getPlayer();
    return createMatchSummary({
      diagnostics: this.getRunDiagnostics(nowMs),
      routeLabels: this.runState.selectedNodeIds.map((id) => EncounterNodes[id].label),
      rewardLabels: this.runState.selectedNodeIds.map((id) => EncounterRewardLabels[EncounterNodes[id].rewardKind]),
      highRiskGainLabels: this.highRiskGainLabels,
      runEventRewardLabels: this.runEventRewardLabels,
      highRiskSpoilsEchoLabels: this.highRiskSpoilsEchoLabels,
      routeWagerSettlementLabels: this.getRouteWagerSettlementLabels(),
      insightCount: player.martialInsights.length,
      relicCount: player.relics.length,
    });
  }

  getNightlordFinaleContext(cleared: boolean, cause = "", combatRecap = this.getNightlordCombatRecap()): string {
    const nightlord = getNightlordConfig(this.selectedNightlordId);
    const battlefield = this.getNightlordBattlefieldRuntime();
    const rewritePanel = this.getNightlordSealRewritePreviewPanel();
    const routeCost = rewritePanel.highlightLabels.length > 0 ? rewritePanel.highlightLabels.join(" / ") : "无额外夜封";
    const routeLine =
      this.runState.selectedNodeIds.length > 0
        ? this.runState.selectedNodeIds.map((id) => EncounterNodes[id].label).join(" / ")
        : "未选择路线";
    const maxPhase = nightlord.phaseThresholds.length + 1;
    const routeRecap = `${routeLine} -> ${routeCost}`;
    const dangerPeak = `P${maxPhase} · ${battlefield.label} / 压力 ${battlefield.finalPressureScore}`;

    return [
      cleared ? `终战胜利: ${nightlord.label}` : `死因: ${cause || "未知"}`,
      `夜封影响: ${battlefield.label} / 压力 ${battlefield.finalPressureScore}`,
      `路线代价: ${routeCost}`,
      `本局路线: ${routeLine}`,
      `路线复盘: ${routeRecap}`,
      `危险峰值: ${dangerPeak}`,
      combatRecap,
    ]
      .filter((line) => line.length > 0)
      .join("\n");
  }

  getRunTuningReport(): RunTuningReport {
    return this.runTuningReport;
  }

  getMapRouteChoiceHudState(): MapRouteChoiceHudState {
    const player = this.player;
    if (!player || this.activeMapRouteChoices.length === 0) {
      return { active: false, instruction: "", choices: [] };
    }

    return {
      active: true,
      instruction: this.activeDailyChallenge
        ? `${this.activeDailyChallenge.label}: ${this.activeDailyChallenge.modifierLabel}。走到路线灯标选择下一场遭遇。`
        : "走到路线灯标，选择下一场遭遇。",
      choices: this.activeMapRouteChoices.map((choice) => {
        const metrics = this.getTargetGuidanceMetrics(choice.anchor, choice.radius);
        const composition = this.getRouteCompositionPreview(choice.option.node);
        const biomeIdentity = choice.opportunities.biomeIdentity;
        const eventChain = choice.opportunities.eventChain;
        return {
          nodeId: choice.option.node.id,
          label: choice.option.node.label,
          rewardLabel: choice.option.rewardLabel,
          riskLabel: choice.option.riskLabel,
          biomeId: biomeIdentity?.id ?? "",
          biomeLabel: biomeIdentity?.label ?? "",
          biomePreviewLabel: biomeIdentity?.previewLabel ?? "",
          biomeRiskLabel: biomeIdentity?.riskLabel ?? "",
          biomeRewardLabel: biomeIdentity?.rewardLabel ?? "",
          biomePressureLabel: biomeIdentity?.pressureLabel ?? "",
          eventChainId: eventChain?.chainId ?? "",
          eventChainLabel: eventChain?.chainLabel ?? "",
          eventChainStepLabel: eventChain?.stepLabel ?? "",
          eventChainProgressLabel: eventChain?.progressLabel ?? "",
          eventChainPreviewLabel: eventChain?.previewLabel ?? "",
          eventChainRiskLabel: eventChain?.riskLabel ?? "",
          eventChainRewardLabel: eventChain?.rewardLabel ?? "",
          badgeLabel: this.formatRouteOpportunityBadge(choice.preview.badgeLabel, choice.opportunities),
          summaryLabel: this.formatRouteOpportunitySummary(choice.preview.summaryLabel, choice.opportunities),
          detailLabel: this.formatRouteOpportunityDetail(choice.opportunities, choice.preview.detailLabel),
          compositionLabel: composition.compositionLabel,
          familyPreviewLabel: composition.familyPreviewLabel,
          eliteVariantLabels: composition.eliteVariantLabels,
          counterplayLabel: composition.counterplayLabel,
          scoreBreakdownLabel: choice.preview.scoreBreakdownLabel,
          buildDirectionLabel: getRouteBuildDirectionLine(choice.option.node.id),
          wagerStakeLabel: choice.preview.wager.stakeLabel,
          wagerConsequenceLabel: choice.preview.wager.consequenceLabel,
          wagerPromiseLabel: choice.preview.wager.promiseLabel,
          anchorLabel: choice.anchor.label,
          x: choice.anchor.x,
          y: choice.anchor.y,
          distance: metrics.distance,
          direction: metrics.direction,
          inRange: metrics.inRange,
          reachable: metrics.reachable,
        };
      }),
    };
  }

  getMapRewardChoiceHudState(): MapRewardChoiceHudState {
    const player = this.player;
    const echoLabel = this.getHighRiskInsightEchoLabel();
    if (!player || this.activeMapInsightChoices.length === 0) {
      return { active: false, instruction: "", echoLabel: "", choices: [] };
    }

    return {
      active: true,
      instruction: echoLabel ? `走到顿悟灯标继续本局。${echoLabel}` : "走到顿悟灯标继续本局。",
      echoLabel,
      choices: this.activeMapInsightChoices.map((choice) => {
        const metrics = this.getTargetGuidanceMetrics(choice.anchor, choice.radius);
        const match = getSectInsightMatchPreview(this.selectedSectId, choice.insight, choice.rewardKind);
        return {
          label: choice.insight.label,
          rewardLabel: EncounterRewardLabels[choice.rewardKind],
          badgeLabel: match.labels.length > 0 ? match.labels.join(" / ") : "general",
          echoLabel: [echoLabel, ...this.getHybridHintLabels(choice.rewardKind).slice(0, 1)]
            .filter((label) => label.length > 0)
            .join(" / "),
          anchorLabel: choice.anchor.label,
          x: choice.anchor.x,
          y: choice.anchor.y,
          distance: metrics.distance,
          direction: metrics.direction,
          inRange: metrics.inRange,
          reachable: metrics.reachable,
        };
      }),
    };
  }

  getRouteOpportunityHudState(): RouteOpportunityHudState {
    const player = this.player;
    if (!player || this.activeRouteOpportunityPoints.length === 0) {
      return { active: false, summaryLabel: "", points: [] };
    }

    const now = this.s.time.now;
    const points = this.activeRouteOpportunityPoints
      .map((point) => {
        const metrics = this.getTargetGuidanceMetrics(point.anchor, point.radius);
        return {
          id: point.id,
          kind: point.kind,
          typeLabel: point.typeLabel,
          label: point.label,
          summaryLabel: point.summaryLabel,
          detailLabel: point.detailLabel,
          costLabel: point.costLabel,
          ambushCount: point.ambushCount,
          x: point.anchor.x,
          y: point.anchor.y,
          distance: metrics.distance,
          direction: metrics.direction,
          inRange: metrics.inRange,
          reachable: metrics.reachable,
          expiresInMs: point.expiresAtMs === null ? null : Math.max(0, Math.round(point.expiresAtMs - now)),
        };
      })
      .sort((a, b) => a.distance - b.distance || a.label.localeCompare(b.label));

    return {
      active: points.length > 0,
      summaryLabel: this.currentRouteOpportunities
        ? this.formatRouteOpportunitySummary("路线机会", this.currentRouteOpportunities)
        : "",
      points,
    };
  }

  getBiomeRouteIdentityHudState(): BiomeRouteIdentityHudState {
    return createBiomeRouteIdentityHudState({
      currentNodeId: this.runState.currentNodeId,
      selectedNodeIds: this.runState.selectedNodeIds,
      activeChoiceNodeIds: this.activeMapRouteChoices.map((choice) => choice.option.node.id),
    });
  }

  getMapNightlordObjectiveHudState(): MapNightlordObjectiveHudState {
    const player = this.player;
    const objective = this.activeNightlordObjective;
    if (!player || !objective) {
      return {
        active: false,
        label: "",
        anchorLabel: "",
        x: 0,
        y: 0,
        distance: 0,
        direction: "",
        inRange: false,
        reachable: false,
        triggerHint: "",
        echoLabel: "",
        rewriteSummaryLabel: "",
        rewriteHighlightLabels: [],
        rewriteLabels: [],
      };
    }

    const metrics = this.getTargetGuidanceMetrics(objective.anchor, objective.radius);
    const echoLabel = this.getHighRiskNightlordEchoLabel();
    const rewritePanel = this.getNightlordSealRewritePreviewPanel();
    return {
      active: true,
      label: getNightlordConfig(this.selectedNightlordId).label,
      anchorLabel: objective.anchor.label,
      x: objective.anchor.x,
      y: objective.anchor.y,
      distance: metrics.distance,
      direction: metrics.direction,
      inRange: metrics.inRange,
      reachable: metrics.reachable,
      triggerHint: echoLabel ? `进入夜封阵，或撑到夜主圈收束。${echoLabel}` : "进入夜封阵，或撑到夜主圈收束。",
      echoLabel,
      rewriteSummaryLabel: rewritePanel.summaryLabel,
      rewriteHighlightLabels: rewritePanel.highlightLabels,
      rewriteLabels: rewritePanel.labels,
    };
  }

  getRouteWagerHudState(): RouteWagerHudState {
    const record = this.getCurrentRouteWagerRecord();
    if (!record) {
      return {
        active: false,
        routeLabel: "",
        stakeLabel: "",
        promiseLabel: "",
        allFulfilled: false,
        items: [],
      };
    }

    const items = getRouteWagerChecklistItems(record);
    return {
      active: true,
      routeLabel: record.routeLabel,
      stakeLabel: record.stakeLabel,
      promiseLabel: record.promiseLabel,
      allFulfilled: items.length > 0 && items.every((item) => item.status === "fulfilled"),
      items,
    };
  }

  getRunTuningLine(nowMs = this.s.time.now): string {
    return formatRunTuningLine(this.getRunDiagnostics(nowMs));
  }

  getEnemyAttackDelay(minMs: number, maxMs: number, isBoss = false): number {
    const nightTideDelay = scaleAttackDelayMs(Phaser.Math.Between(minMs, maxMs), this.currentNightTide);
    const calamityDelay = scaleCalamityAttackDelayMs(nightTideDelay, this.currentCalamity);
    if (!isBoss) return calamityDelay;
    return Math.round(
      calamityDelay *
        getNightlordAttackDelayMultiplierForRoutes(this.selectedNightlordId, this.runState.selectedNodeIds),
    );
  }

  applyCurrentNightTideToEnemy(enemy: Enemy) {
    const routeRisk =
      !enemy.isBoss && this.runState.currentNodeId ? EncounterNodes[this.runState.currentNodeId].risk : null;
    const scaled =
      routeRisk === null
        ? scaleEnemyVitals({ health: enemy.maxHealth, poise: enemy.maxPoise }, this.currentNightTide)
        : scaleRouteEnemyVitals({ health: enemy.maxHealth, poise: enemy.maxPoise }, this.currentNightTide, routeRisk);
    const calamityScaled = scaleCalamityEnemyVitals(scaled, this.currentCalamity);
    const health = enemy.isBoss
      ? Math.max(
          1,
          Math.round(
            calamityScaled.health *
              getNightlordBossHealthMultiplierForRoutes(
                this.selectedNightlordId,
                this.runState.selectedNodeIds,
                getNightlordBossHealthMultiplier(),
              ),
          ),
        )
      : calamityScaled.health;
    const soloScale = this.getSoloHealthMultiplier();
    enemy.maxHealth = Math.max(1, Math.round(health * soloScale));
    enemy.health = enemy.maxHealth;
    enemy.maxPoise = Math.max(1, Math.round(calamityScaled.poise * soloScale));
    enemy.poise = enemy.maxPoise;
  }

  private getSoloHealthMultiplier(): number {
    const playerCount = this.getActivePlayerCount();
    if (playerCount >= 3) return 1;
    if (playerCount >= 2) return 0.9;
    return 0.82;
  }

  getAliveEnemyCount(): number {
    return this.enemies.reduce((count, enemy) => count + (enemy.state !== "dead" ? 1 : 0), 0);
  }

  setSafeZoneSnapshot(snapshot: SafeZoneSnapshot) {
    this.lastSafeZoneSnapshot = snapshot;
  }

  setPlayer(player: Player) {
    this.player = player;
    this.relicSave = this.loadRelicSave();
    this.markHudDirty();
  }

  setRouteAnchors(anchors: MapRouteAnchor[]) {
    this.routeAnchors = anchors;
  }

  setNavigationProbe(isPointWalkable: (x: number, y: number) => boolean) {
    this.isPointWalkable = isPointWalkable;
    this.targetGuidanceCache.clear();
  }

  update(_time: number, _delta: number) {
    try {
      if (this.updateMapInsightChoices()) return;
      if (this.updateMapRouteChoices()) return;
      this.updateRouteOpportunityPoints();
      this.updateNightlordObjective();
    } catch (error) {
      console.error("WaveManager update error:", error);
      // 尝试清理可能导致问题的状态
      try {
        this.selectingMapInsight = false;
        this.selectingMapRoute = false;
      } catch (e) {
        console.error("Failed to reset WaveManager state:", e);
      }
    }
  }

  private updateMapRouteChoices(): boolean {
    if (this.activeMapRouteChoices.length === 0 || this.selectingMapRoute) return false;

    const player = this.player;
    if (!player) return false;

    const choices = this.activeMapRouteChoices.map((choice) => ({
      choice,
      metrics: this.getTargetGuidanceMetrics(choice.anchor, choice.radius),
    }));
    const nearest = choices.reduce<(typeof choices)[number] | null>(
      (best, entry) => (!best || this.compareGuidanceMetrics(entry.metrics, best.metrics) < 0 ? entry : best),
      null,
    );

    for (const entry of choices) {
      this.updateRouteChoiceVisuals(entry.choice, entry.metrics, entry.choice === nearest?.choice);
      if (entry.metrics.inRange) {
        this.selectMapRouteChoice(entry.choice);
        return true;
      }
    }

    if (!nearest) return true;
    this.updateRouteGuide(nearest.choice, nearest.metrics);
    const hint = `${nearest.choice.option.node.label}@${nearest.choice.anchor.label}`;
    if (hint !== this.lastRouteHint) {
      this.lastRouteHint = hint;
      this.markHudDirty();
    }
    return true;
  }

  private updateRouteChoiceVisuals(choice: ActiveMapRouteChoice, metrics: TargetGuidanceMetrics, isNearest: boolean) {
    const pulse = 1 + Math.sin(this.s.time.now * 0.006) * (isNearest ? 0.085 : 0.035);
    const beaconAlpha = metrics.inRange ? 1 : isNearest ? 0.98 : 0.58;
    const guideText = this.formatTargetGuideText(metrics);

    choice.beam
      .setAlpha(isNearest ? 0.22 + Math.sin(this.s.time.now * 0.004) * 0.04 : 0.055)
      .setScale(isNearest ? 1.15 : 0.72, isNearest ? 1.08 : 0.82)
      .setDepth(isNearest ? 33 : 24);
    choice.halo
      .setAlpha(isNearest ? 0.16 : 0.035)
      .setScale(isNearest ? 1.05 + (pulse - 1) * 1.8 : 0.92)
      .setDepth(isNearest ? 34 : 25);
    choice.ring
      .setAlpha(beaconAlpha)
      .setScale(isNearest ? pulse : 0.96 + (pulse - 1) * 0.5)
      .setDepth(isNearest ? 35 : 28);
    choice.core
      .setAlpha(isNearest ? 1 : 0.72)
      .setScale(isNearest ? 1.2 : 0.92)
      .setDepth(isNearest ? 36 : 29);
    choice.label
      .setAlpha(isNearest ? 1 : 0.66)
      .setScale(isNearest ? 1.06 : 0.94)
      .setDepth(isNearest ? 37 : 30);
    choice.guide
      .setText(isNearest ? `最近 ${guideText}` : guideText)
      .setAlpha(isNearest ? 1 : 0.48)
      .setScale(isNearest ? 1 : 0.88)
      .setDepth(isNearest ? 38 : 30);
    choice.detail.setAlpha(isNearest ? 0.95 : 0.42).setDepth(isNearest ? 37 : 30);
    choice.hit.setDepth(isNearest ? 39 : 31);
  }

  private updateRouteGuide(choice: ActiveMapRouteChoice, metrics: TargetGuidanceMetrics) {
    this.updateTargetGuide({
      label: choice.option.node.label,
      anchor: choice.anchor,
      color: choice.color,
      metrics,
    });
  }

  private updateTargetGuide(options: {
    label: string;
    anchor: MapRouteAnchor;
    color: number;
    metrics: TargetGuidanceMetrics;
  }) {
    const player = this.player;
    if (!player) return;

    const guide = this.activeRouteGuide ?? this.createRouteGuide();
    const angle = Math.atan2(options.anchor.y - player.body.y, options.anchor.x - player.body.x);
    const startDistance = 42;
    const rayLength = 190;
    const labelDistance = 152;
    const labelSideOffset = -26;
    const sideAngle = angle - Math.PI / 2;
    const labelX = player.body.x + Math.cos(angle) * labelDistance + Math.cos(sideAngle) * labelSideOffset;
    const labelY = player.body.y + Math.sin(angle) * labelDistance + Math.sin(sideAngle) * labelSideOffset;

    guide.ray
      .setPosition(player.body.x + Math.cos(angle) * startDistance, player.body.y + Math.sin(angle) * startDistance)
      .setRotation(angle)
      .setFillStyle(options.color, 0.52)
      .setAlpha(0.86);
    guide.tip
      .setPosition(
        player.body.x + Math.cos(angle) * (startDistance + rayLength + 10),
        player.body.y + Math.sin(angle) * (startDistance + rayLength + 10),
      )
      .setRotation(angle)
      .setAlpha(0.95);
    guide.label
      .setPosition(labelX, labelY)
      .setText(`${options.label} ${this.formatTargetGuideText(options.metrics)}`)
      .setAlpha(0.96);
  }

  private createRouteGuide(): ActiveRouteGuide {
    const ray = this.s.add.rectangle(0, 0, 190, 6, 0xf7e8bd, 0.52).setOrigin(0, 0.5).setDepth(41);
    const tip = this.s.add
      .text(0, 0, ">", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "30px",
        color: "#f7e8bd",
        stroke: "#1a1714",
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(42);
    const label = this.s.add
      .text(0, 0, "", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "13px",
        color: "#f7e8bd",
        stroke: "#1a1714",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(42);

    this.activeRouteGuide = { ray, tip, label, objects: [ray, tip, label] };
    return this.activeRouteGuide;
  }

  private getTargetGuidanceMetrics(anchor: MapRouteAnchor, radius: number): TargetGuidanceMetrics {
    const player = this.getPlayer();
    const playerPoint = { x: player.body.x, y: player.body.y };
    const directDistance = Phaser.Math.Distance.Between(playerPoint.x, playerPoint.y, anchor.x, anchor.y);
    const direction = this.formatDirection(playerPoint.x, playerPoint.y, anchor.x, anchor.y);
    const inRange = directDistance <= radius;
    if (inRange) {
      return {
        distance: directDistance,
        directDistance,
        direction,
        inRange,
        reachable: true,
      };
    }

    const cacheKey = this.getTargetGuidanceCacheKey(playerPoint, anchor);
    let cached = this.targetGuidanceCache.get(cacheKey);
    if (!cached) {
      const estimate = estimateWalkablePathDistance(playerPoint, anchor, {
        bounds: this.getWorldBounds(),
        isPointWalkable: this.isPointWalkable,
      });
      cached = {
        distance: estimate.reachable ? estimate.distance : directDistance,
        reachable: estimate.reachable,
      };
      if (this.targetGuidanceCache.size > 160) this.targetGuidanceCache.clear();
      this.targetGuidanceCache.set(cacheKey, cached);
    }

    return {
      distance: cached.distance,
      directDistance,
      direction,
      inRange,
      reachable: cached.reachable,
    };
  }

  private getTargetGuidanceCacheKey(player: Pick<MapPlacementPoint, "x" | "y">, anchor: MapRouteAnchor): string {
    const playerCellX = Math.floor(player.x / TargetGuidanceCacheCellSize);
    const playerCellY = Math.floor(player.y / TargetGuidanceCacheCellSize);
    return `${anchor.id}:${Math.round(anchor.x)}:${Math.round(anchor.y)}:${playerCellX}:${playerCellY}`;
  }

  private compareGuidanceMetrics(a: TargetGuidanceMetrics, b: TargetGuidanceMetrics): number {
    if (a.reachable !== b.reachable) return a.reachable ? -1 : 1;
    return a.distance - b.distance;
  }

  private formatTargetGuideText(metrics: TargetGuidanceMetrics): string {
    if (metrics.inRange) return "可进入";
    const blocked = metrics.reachable ? "" : " 受阻";
    return `${Math.round(metrics.distance)}m ${metrics.direction}${blocked}`;
  }

  private updateMapInsightChoices(): boolean {
    if (this.activeMapInsightChoices.length === 0 || this.selectingMapInsight) return false;

    const player = this.player;
    if (!player) return false;

    const choices = this.activeMapInsightChoices.map((choice) => ({
      choice,
      metrics: this.getTargetGuidanceMetrics(choice.anchor, choice.radius),
    }));
    const nearest = choices.reduce<(typeof choices)[number] | null>(
      (best, entry) => (!best || this.compareGuidanceMetrics(entry.metrics, best.metrics) < 0 ? entry : best),
      null,
    );

    for (const entry of choices) {
      this.updateInsightChoiceVisuals(entry.choice, entry.metrics, entry.choice === nearest?.choice);
      if (entry.metrics.inRange) {
        this.selectMapInsightChoice(entry.choice);
        return true;
      }
    }

    if (!nearest) return true;
    this.updateTargetGuide({
      label: nearest.choice.insight.label,
      anchor: nearest.choice.anchor,
      color: nearest.choice.color,
      metrics: nearest.metrics,
    });
    const hint = `${nearest.choice.insight.id}@${nearest.choice.anchor.label}`;
    if (hint !== this.lastInsightHint) {
      this.lastInsightHint = hint;
      this.markHudDirty();
    }
    return true;
  }

  private updateInsightChoiceVisuals(
    choice: ActiveMapInsightChoice,
    metrics: TargetGuidanceMetrics,
    isNearest: boolean,
  ) {
    const pulse = 1 + Math.sin(this.s.time.now * 0.006) * (isNearest ? 0.075 : 0.04);
    const guideText = this.formatTargetGuideText(metrics);

    choice.beam
      .setAlpha(isNearest ? 0.18 + Math.sin(this.s.time.now * 0.004) * 0.035 : 0.05)
      .setScale(isNearest ? 1.05 : 0.68, isNearest ? 1 : 0.78)
      .setDepth(isNearest ? 33 : 24);
    choice.halo
      .setAlpha(isNearest ? 0.14 : 0.032)
      .setScale(isNearest ? 1.04 + (pulse - 1) * 1.5 : 0.9)
      .setDepth(isNearest ? 34 : 25);
    choice.ring
      .setAlpha(metrics.inRange ? 1 : isNearest ? 0.96 : 0.58)
      .setScale(isNearest ? pulse : 0.96 + (pulse - 1) * 0.45)
      .setDepth(isNearest ? 35 : 28);
    choice.core
      .setAlpha(isNearest ? 1 : 0.74)
      .setScale(isNearest ? 1.16 : 0.92)
      .setDepth(isNearest ? 36 : 29);
    choice.label
      .setAlpha(isNearest ? 1 : 0.66)
      .setScale(isNearest ? 1.04 : 0.94)
      .setDepth(isNearest ? 37 : 30);
    choice.guide
      .setText(isNearest ? `最近 ${guideText}` : guideText)
      .setAlpha(isNearest ? 1 : 0.48)
      .setScale(isNearest ? 1 : 0.88)
      .setDepth(isNearest ? 38 : 30);
    choice.detail.setAlpha(isNearest ? 0.95 : 0.42).setDepth(isNearest ? 37 : 30);
    choice.hit.setDepth(isNearest ? 39 : 31);
  }

  private updateNightlordObjective(): boolean {
    const objective = this.activeNightlordObjective;
    if (!objective || this.nightlordCombatStarted) return false;

    const player = this.player;
    if (!player) return false;

    const metrics = this.getTargetGuidanceMetrics(objective.anchor, objective.radius);
    this.updateNightlordObjectiveVisuals(objective, metrics);

    if (metrics.inRange) {
      this.startNightlordFromObjective("poi");
      return true;
    }

    this.updateTargetGuide({
      label: "夜封阵",
      anchor: objective.anchor,
      color: objective.color,
      metrics,
    });
    const hint = objective.anchor.id;
    if (hint !== this.lastNightlordObjectiveHint) {
      this.lastNightlordObjectiveHint = hint;
      this.setMessage(`夜封阵：${Math.round(metrics.distance)}m ${metrics.direction}`);
      this.markHudDirty();
    }
    return true;
  }

  private updateNightlordObjectiveVisuals(objective: ActiveNightlordObjective, metrics: TargetGuidanceMetrics) {
    const pulse = 1 + Math.sin(this.s.time.now * 0.005) * 0.075;
    const guideText = this.formatTargetGuideText(metrics);

    objective.beam
      .setAlpha(0.22 + Math.sin(this.s.time.now * 0.004) * 0.045)
      .setScale(1.18, 1.08)
      .setDepth(33);
    objective.halo
      .setAlpha(0.18)
      .setScale(1.08 + (pulse - 1) * 1.8)
      .setDepth(34);
    objective.ring
      .setAlpha(metrics.inRange ? 1 : 0.98)
      .setScale(pulse)
      .setDepth(35);
    objective.core.setAlpha(1).setScale(1.18).setDepth(36);
    objective.label.setAlpha(1).setScale(1.04).setDepth(37);
    objective.guide.setText(`目标 ${guideText}`).setAlpha(1).setDepth(38);
    objective.detail.setAlpha(0.96).setDepth(37);
    objective.hit.setDepth(39);
  }

  private updateRouteOpportunityPoints(): boolean {
    if (this.activeRouteOpportunityPoints.length === 0) return false;

    const player = this.player;
    if (!player) return false;

    const now = this.s.time.now;
    for (const point of [...this.activeRouteOpportunityPoints]) {
      if (point.expiresAtMs !== null && now >= point.expiresAtMs) {
        this.expireRouteOpportunityPoint(point);
        continue;
      }

      const metrics = this.getTargetGuidanceMetrics(point.anchor, point.radius);
      this.updateRouteOpportunityPointVisuals(point, metrics, now);
      if (metrics.inRange) {
        this.claimRouteOpportunityPoint(point);
      }
    }

    return this.activeRouteOpportunityPoints.length > 0;
  }

  private updateRouteOpportunityPointVisuals(
    point: ActiveRouteOpportunityPoint,
    metrics: TargetGuidanceMetrics,
    nowMs: number,
  ) {
    const pulse = 1 + Math.sin(nowMs * 0.007 + point.anchor.x * 0.002) * 0.08;
    const remainingMs = point.expiresAtMs === null ? null : Math.max(0, point.expiresAtMs - nowMs);
    const guideText = this.formatTargetGuideText(metrics);

    point.beam.setAlpha(metrics.inRange ? 0.2 : 0.1).setScale(metrics.inRange ? 1.08 : 0.9, 1);
    point.halo.setAlpha(metrics.inRange ? 0.2 : 0.08).setScale(pulse);
    point.ring.setAlpha(metrics.inRange ? 1 : 0.72).setScale(metrics.inRange ? 1.08 : pulse);
    point.core.setAlpha(metrics.inRange ? 1 : 0.84).setScale(metrics.inRange ? 1.18 : 1);
    point.labelText.setAlpha(1);
    point.detailText.setAlpha(metrics.inRange ? 0.98 : 0.72);
    point.timerText
      .setText(remainingMs === null ? guideText : `${guideText} · ${Math.ceil(remainingMs / 1000)}s`)
      .setAlpha(remainingMs !== null && remainingMs < 8000 ? 1 : 0.82);
  }

  private claimRouteOpportunityPoint(point: ActiveRouteOpportunityPoint) {
    if (this.claimedRouteOpportunityPointIds.has(point.id)) return;

    this.claimedRouteOpportunityPointIds.add(point.id);
    this.applyOpportunityRewardEffect(point.rewardEffect, point.label, point.summaryLabel);
    this.recordRouteOpportunityHighlight(point);
    this.vfx.showStatusText(point.anchor.x, point.anchor.y - 34, "CLAIMED", "#f3dfab");
    audio.play("counter", this.soundAt(point.anchor.x, 0.85));
    if (point.ambushCount > 0) {
      this.spawnRouteOpportunityAmbush(point);
    }
    this.removeRouteOpportunityPoint(point);
  }

  private expireRouteOpportunityPoint(point: ActiveRouteOpportunityPoint) {
    this.vfx.showStatusText(point.anchor.x, point.anchor.y - 26, "MISSED", "#807664");
    this.removeRouteOpportunityPoint(point);
  }

  private recordRouteOpportunityHighlight(point: ActiveRouteOpportunityPoint) {
    if (point.kind === "routeObjective") {
      this.onHighlight("routeObjective", point.label, `${point.summaryLabel}: ${point.detailLabel}`);
    }

    if (point.kind === "routeEventChain") {
      this.onHighlight("routeOpportunity", point.label, `${point.summaryLabel}: ${point.detailLabel}`);
    }

    if (point.kind === "routePressure" || (point.kind !== "routeEventChain" && point.ambushCount >= 2)) {
      this.onHighlight("routeOpportunity", point.label, `${point.summaryLabel}: ${point.detailLabel}`);
    }

    if (point.ambushCount >= 2) {
      this.onHighlight("eliteAmbush", point.label, `追机会后触发 ${point.ambushCount} 名伏兵。`);
    }
  }

  private getPlayer(): Player {
    if (!this.player) {
      throw new Error("WaveManager requires a player before advancing waves");
    }
    return this.player;
  }

  initLevel() {
    this.runPresetId = getSelectedRunPresetId();
    this.activeDailyChallenge = getSelectedDailyChallenge();
    const seed = this.getRunSeed();
    this.currentLevel = normalizeLevelIndex(this.s.registry.get("currentLevel"));
    this.s.registry.set("currentLevel", this.currentLevel);
    this.wave = 0;
    this.totalWaves = NightlordWaveNumber;
    this.currentRouteLabel = "";
    this.runState = createRunState(seed);
    this.currentNightTide = getNightTidePressure(0);
    this.runRewardRecorded = false;
    this.selectedSectId = this.loadSectId();
    this.selectedNightlordId =
      this.activeDailyChallenge?.nightlordId ??
      (this.runPresetId === "verticalSlice"
        ? getRunPreset(this.runPresetId).focus.nightlord
        : NightlordList[Math.abs(seed) % NightlordList.length].id);
    this.relicSave = this.loadRelicSave();
    this.selectedCalamityTier = this.loadCalamityTier(this.relicSave.highestClear);
    this.currentCalamity = getCalamityTierConfig(this.selectedCalamityTier);
    this.activeMapMutation = createRunMapMutation(seed);
    this.currentRouteOpportunities = null;
    this.currentRouteAnchor = null;
    this.sectBuildChosen = false;
    this.relicLoadoutChosen = false;
    this.runDiagnostics = createRunDiagnostics(this.s.time.now);
    this.runTuningReport = summarizeRunTuningSamplesForPreset(this.loadRunTuningSamples());
    this.highRiskGainLabels = [];
    this.runEventRewardLabels = [];
    this.highRiskSpoilsEchoLabels = [];
    this.currentHighRiskSpoilsEcho = null;
    this.routeWagerRecords = [];
    this.currentRouteWagerKey = null;
    this.clearMapRouteChoices();
    this.clearMapInsightChoices();
    this.clearRouteOpportunityPoints();
    this.spawnedWatchBossKeys.clear();
    this.clearNightlordObjective();
    this.nightlordCombatStarted = false;
    const level = getLevelConfig(this.currentLevel);
    return { name: this.runTitle, arena: level.arena, background: level.background };
  }

  spawnWave(waveNumber: number) {
    const nextWave = Phaser.Math.Clamp(Math.round(waveNumber), 1, this.totalWaves);

    if (this.shouldAutoConfirmLoadoutForTest() && (!this.sectBuildChosen || !this.relicLoadoutChosen)) {
      this.confirmDefaultLoadoutForTest();
    }

    if (!this.sectBuildChosen) {
      this.showSectBuildChoice(() => this.spawnWave(nextWave));
      return;
    }

    if (!this.relicLoadoutChosen) {
      this.showRelicLoadoutChoice(() => this.spawnWave(nextWave));
      return;
    }

    if (nextWave >= NightlordWaveNumber) {
      this.runState = {
        ...this.runState,
        phase: "nightlord",
        encounterIndex: RunEncounterCount,
        currentNodeId: null,
      };
      if (!this.nightlordCombatStarted) {
        this.showNightlordObjective();
      }
      return;
    }

    if (this.runState.phase !== "routeChoice") {
      this.runState = {
        ...this.runState,
        phase: "routeChoice",
        encounterIndex: nextWave - 1,
        currentNodeId: null,
      };
    }
    this.showRouteChoice();
  }

  private shouldAutoConfirmLoadoutForTest(): boolean {
    return Boolean(import.meta.env.DEV && this.s.registry.get("debugAutoLoadout"));
  }

  private confirmDefaultLoadoutForTest() {
    const player = this.getPlayer();

    if (!this.sectBuildChosen) {
      this.applySectBuildToPlayer(this.selectedSectId);
      this.sectBuildChosen = true;
    }

    if (!this.relicLoadoutChosen) {
      this.selectedCalamityTier = Math.min(this.selectedCalamityTier, this.relicSave.highestClear);
      this.currentCalamity = getCalamityTierConfig(this.selectedCalamityTier);
      this.saveCalamityTier(this.selectedCalamityTier);
      player.applyRelics(this.relicSave.equipped, getEquippedLegacyTreasures(this.relicSave));
      this.relicLoadoutChosen = true;
      this.runDiagnostics = recordLoadoutConfirmed(this.runDiagnostics, this.s.time.now);
    }

    this.setResting(false);
    this.setMessage("");
    this.markHudDirty();
  }

  spawnNextWave() {
    this.spawnWave(getRunWaveNumber(this.runState));
  }

  checkWaveClear(gameOver: boolean) {
    if (this.enemies.length > 0 || gameOver) return;

    if (this.wave >= NightlordWaveNumber) {
      this.runState = completeRun(this.runState, this.s.time.now);
      this.runDiagnostics = recordRunEnded(
        this.runDiagnostics,
        this.s.time.now,
        "cleared",
        this.createPlayerResourceSnapshot(),
      );
      const relicAward = this.recordRunRelicProgress(true);
      this.setGameOver(true);
      const integratedRunEndMessage = this.onRunCleared?.(relicAward.summary);
      this.setMessage(
        integratedRunEndMessage ??
          `夜尽天明\n${this.getNightlordFinaleContext(true)}\n${relicAward.summary}\n${formatRunTuningLine(
            this.getRunDiagnostics(),
          )}`,
      );
      this.markHudDirty();
      audio.play("victory", this.soundAt(this.getPlayer().body.x));
      this.saveBestRunClear();
      return;
    }

    const completedNode = this.runState.currentNodeId ? EncounterNodes[this.runState.currentNodeId] : null;
    const completedEncounterIndex = this.runState.encounterIndex;
    if (completedNode && this.spawnWatchBossEncounter(completedNode, completedEncounterIndex)) {
      return;
    }

    const completedContext = this.createCompletedRouteRewardContext(completedNode, completedEncounterIndex);
    const rewardKind = completedNode?.rewardKind ?? "attack";
    if (completedContext?.highRiskWin) {
      this.fulfillCurrentRouteWager({
        highRiskReward: true,
        nightlordSealRewrite: completedContext.node.nightlordAddSpawns.length > 0,
        nightlordStable: completedContext.node.nightlordAddSpawns.length === 0,
      });
      this.highRiskGainLabels.push(this.formatHighRiskGainLabel(completedContext));
    } else if (completedNode?.rewardKind === "rare") {
      this.fulfillCurrentRouteWager({ rareEventReward: true });
    }
    this.runDiagnostics = recordRouteEnded(
      this.runDiagnostics,
      this.runState.encounterIndex,
      this.s.time.now,
      this.createPlayerResourceSnapshot(),
    );
    this.runState = completeCurrentEncounter(this.runState);
    this.s.time.delayedCall(600, () => this.enterRestPhase(rewardKind, completedContext));
  }

  private spawnWatchBossEncounter(node: EncounterNodeConfig, encounterIndex: number): boolean {
    const watchBoss = getWatchBossEncounter(node.id, encounterIndex, this.runState.seed, this.selectedNightlordId);
    if (!watchBoss) return false;

    const key = `${node.id}:${encounterIndex}:${watchBoss.id}`;
    if (this.spawnedWatchBossKeys.has(key)) return false;

    this.spawnedWatchBossKeys.add(key);
    this.currentRouteLabel = `${node.label}·${watchBoss.label}`;
    this.setResting(false);
    this.setMessage(`${watchBoss.label}现身 / 清掉夜间首领后才能调息`);
    this.markHudDirty();
    audio.play("wave-start", this.soundAt(this.getPlayer().body.x, 0.9));

    const spawnPoint = this.getWatchBossSpawnPoint(watchBoss);
    const boss = this.spawnEnemy(watchBoss.kind, spawnPoint.x, spawnPoint.y);
    this.applyWatchBossTuning(boss, watchBoss);

    for (const [kind, x, y] of watchBoss.supportSpawns) {
      this.spawnEnemy(kind, spawnPoint.x + x, spawnPoint.y + y);
    }

    this.s.time.delayedCall(1200, () => {
      this.setMessage("");
      this.markHudDirty();
    });
    return true;
  }

  private getWatchBossSpawnPoint(watchBoss: WatchBossEncounter): { x: number; y: number } {
    const player = this.getPlayer();
    const focus = this.currentRouteAnchor ?? { x: player.body.x, y: player.body.y };
    const seed = this.runState.seed + this.runState.encounterIndex * 11 + watchBoss.id.length;

    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = (Math.PI * 2 * ((seed + attempt * 3) % 17)) / 17;
      const distance = watchBoss.spawnDistance + attempt * 18;
      const x = Phaser.Math.Clamp(
        focus.x + Math.cos(angle) * distance,
        ArenaConfig.x + 120,
        ArenaConfig.x + ArenaConfig.width - 120,
      );
      const y = Phaser.Math.Clamp(
        focus.y + Math.sin(angle) * distance,
        ArenaConfig.y + 120,
        ArenaConfig.y + ArenaConfig.height - 120,
      );
      const playerDistance = Phaser.Math.Distance.Between(player.body.x, player.body.y, x, y);
      if (playerDistance >= 180 && this.isPointWalkable(x, y)) {
        return { x, y };
      }
    }

    return {
      x: Phaser.Math.Clamp(
        player.body.x + watchBoss.spawnDistance,
        ArenaConfig.x + 120,
        ArenaConfig.x + ArenaConfig.width - 120,
      ),
      y: Phaser.Math.Clamp(player.body.y, ArenaConfig.y + 120, ArenaConfig.y + ArenaConfig.height - 120),
    };
  }

  private applyWatchBossTuning(enemy: Enemy, watchBoss: WatchBossEncounter) {
    enemy.applyEliteTuning({
      healthMultiplier: watchBoss.healthMultiplier,
      poiseMultiplier: watchBoss.poiseMultiplier,
      scaleMultiplier: watchBoss.bodyScaleMultiplier,
      tint: watchBoss.tint,
      statusLabel: "ELITE",
    });
    enemy.nextAttackAt = this.s.time.now + this.getEnemyAttackDelay(520, 1100, false);
    this.vfx.showStatusText(enemy.body.x, enemy.body.y - 54, watchBoss.label, "#f7e8bd");
  }

  private createCompletedRouteRewardContext(
    node: EncounterNodeConfig | null,
    encounterIndex: number,
  ): CompletedRouteRewardContext | null {
    if (!node) return null;
    const combatProfile = getEncounterCombatProfile(
      node.id,
      encounterIndex,
      this.getRouteEncounterSeed(node.id, Math.max(0, this.runState.selectedNodeIds.length - 1)),
    );
    const opportunities = this.currentRouteOpportunities ?? this.createRouteOpportunityContext(node);
    const player = this.getPlayer();
    const routeDiagnostic = this.runDiagnostics.routes.find((route) => route.encounterIndex === encounterIndex);
    const startedAtMs = routeDiagnostic?.startedAtMs ?? null;
    const clearDurationMs = startedAtMs === null ? null : Math.max(0, this.s.time.now - startedAtMs);
    const noDamageTaken = startedAtMs === null ? null : player.lastDamageTakenAt <= startedAtMs;

    return {
      node,
      formationLabel:
        combatProfile.variantId === "standard"
          ? combatProfile.formationLabel
          : `${combatProfile.formationLabel}·${combatProfile.variantLabel}`,
      highRiskWin:
        node.risk >= 3 || opportunities.tideEdgeOpportunity?.riskLevel === 3 || Boolean(opportunities.mapMutationId),
      poiService: opportunities.poiService,
      tideEdgeOpportunity: opportunities.tideEdgeOpportunity,
      mapMutationId: opportunities.mapMutationId,
      mapMutationLabel: opportunities.mapMutationLabel,
      clearDurationMs,
      healthRatioAfterCombat: player.maxHealth > 0 ? player.health / player.maxHealth : 1,
      noDamageTaken,
    };
  }

  private formatHighRiskGainLabel(context: CompletedRouteRewardContext): string {
    const nightlordText =
      context.node.nightlordAddSpawns.length > 0
        ? "\u591c\u4e3b\u5c01\u5370\u88ab\u6539\u5199"
        : "\u591c\u4e3b\u538b\u529b\u4e0d\u589e";
    const extra = [
      context.tideEdgeOpportunity?.label,
      context.mapMutationLabel ? "\u5730\u56fe\u5f02\u53d8" : "",
      context.poiService.routeBadgeLabel,
    ]
      .filter(Boolean)
      .join(" / ");
    return `${context.node.label}: ${context.formationLabel} / \u7a00\u6709\u987f\u609f\u6743\u91cd\u63d0\u9ad8 / ${nightlordText}${
      extra ? ` / ${extra}` : ""
    }`;
  }

  private enterRestPhase(rewardKind: EncounterRewardKind, routeContext: CompletedRouteRewardContext | null = null) {
    const player = this.getPlayer();
    player.health = getRestedHealth(player.health, player.maxHealth, getRouteRestHealRatio(rewardKind));
    this.clearMapRouteChoices();
    this.clearMapInsightChoices();
    if (routeContext && !this.routeOpportunityPointLayerActive) {
      this.applyPoiServiceReward(routeContext.poiService);
    }
    this.clearRouteOpportunityPoints();

    this.showSkillRewardChoice(rewardKind, () => this.enterRunEventRewardPhase(rewardKind, routeContext));
  }

  private enterRunEventRewardPhase(
    rewardKind: EncounterRewardKind,
    routeContext: CompletedRouteRewardContext | null = null,
  ) {
    const player = this.getPlayer();
    this.fulfillInsightBiasBeforeRewardChoice(rewardKind, routeContext);
    const hasUpgradeableRandomSkill = getRandomSkillSlots(player.skillBar).some(
      (entry) => getSkillUpgradeLevel(player.skillLevels, entry.skillId) < MaxSkillUpgradeLevel,
    );
    const treasureDropTier = this.getTreasureDropTierForCompletedRoute(routeContext);
    const performanceGrade = this.getTreasurePerformanceGradeForCompletedRoute(routeContext);
    const options = getRunEventRewardOptions({
      rewardKind,
      seed: this.runState.seed + this.runState.encounterIndex * 31 + this.runState.selectedNodeIds.length,
      healthRatio: player.maxHealth > 0 ? player.health / player.maxHealth : 1,
      hasUpgradeableRandomSkill,
      routeRisk: routeContext?.node.risk,
      routeLabel: routeContext?.node.label,
      combatFormationLabel: routeContext?.formationLabel,
      tideEdgeRiskLevel: routeContext?.tideEdgeOpportunity?.riskLevel,
      mapMutationId: routeContext?.mapMutationId ?? undefined,
      runTreasureIds: player.runTreasures,
      playerVariantId: player.artVariantId,
      treasureDropTier,
      performanceGrade,
      routeDepth: this.runState.selectedNodeIds.length,
    });

    if (options.length === 0) {
      this.enterInsightRestPhase(rewardKind, routeContext);
      return;
    }

    this.showRunEventRewardChoice(options, () => this.enterInsightRestPhase(rewardKind, routeContext), routeContext);
  }

  private getTreasureDropTierForCompletedRoute(routeContext: CompletedRouteRewardContext | null): RunTreasureDropTier {
    if (!routeContext) return "standard";
    if (
      (routeContext.node.nightlordAddSpawns.length > 0 && routeContext.highRiskWin) ||
      (routeContext.tideEdgeOpportunity?.riskLevel === 3 && Boolean(routeContext.mapMutationId))
    ) {
      return "nightlord";
    }
    if (
      routeContext.node.risk >= 3 ||
      routeContext.tideEdgeOpportunity?.riskLevel === 3 ||
      routeContext.mapMutationId
    ) {
      return "highRisk";
    }
    if (routeContext.node.risk >= 2 || routeContext.tideEdgeOpportunity?.riskLevel === 2) return "elite";
    return "standard";
  }

  private getTreasurePerformanceGradeForCompletedRoute(
    routeContext: CompletedRouteRewardContext | null,
  ): RunTreasurePerformanceGrade {
    if (!routeContext) return "normal";
    const healthRatio = routeContext.healthRatioAfterCombat;
    const noDamageTaken = routeContext.noDamageTaken === true;
    const cleanClear =
      routeContext.clearDurationMs !== null &&
      routeContext.clearDurationMs <= this.getCleanRouteClearDurationMs(routeContext.node.risk);

    if ((noDamageTaken && healthRatio >= 0.86) || healthRatio >= 0.98) return "flawless";
    if (noDamageTaken || healthRatio >= 0.84 || cleanClear) return "clean";
    return "normal";
  }

  private getCleanRouteClearDurationMs(routeRisk: EncounterNodeConfig["risk"]): number {
    return 44_000 + routeRisk * 10_000;
  }

  private fulfillInsightBiasBeforeRewardChoice(
    rewardKind: EncounterRewardKind,
    routeContext: CompletedRouteRewardContext | null,
  ) {
    if (this.getInsightRewardKind(rewardKind, routeContext) !== "rare") return;
    this.fulfillCurrentRouteWager({ rareInsightBias: true });
  }

  private getInsightRewardKind(
    rewardKind: EncounterRewardKind,
    routeContext: CompletedRouteRewardContext | null,
  ): EncounterRewardKind {
    return routeContext?.highRiskWin ? "rare" : rewardKind;
  }

  private enterInsightRestPhase(
    rewardKind: EncounterRewardKind,
    routeContext: CompletedRouteRewardContext | null = null,
  ) {
    const insightRewardKind = this.getInsightRewardKind(rewardKind, routeContext);
    const options = this.getInsightOptions(insightRewardKind);

    if (options.length === 0) {
      this.setResting(false);
      this.setMessage("暂无新的顿悟可选");
      this.markHudDirty();
      this.s.time.delayedCall(600, () => {
        this.setMessage("");
        this.markHudDirty();
        this.spawnNextWave();
      });
      return;
    }

    if (this.routeAnchors.length >= options.length) {
      this.setResting(false);
      this.markHudDirty();
      this.showMapInsightChoice(insightRewardKind, options);
      return;
    }

    this.setResting(true);
    this.setMessage("调息顿悟");
    this.markHudDirty();

    this.showInsightChoice(insightRewardKind, options, () => {
      this.setResting(false);
      this.setMessage("");
      this.markHudDirty();
      this.spawnNextWave();
    });
  }

  private showSectBuildChoice(onConfirm: () => void) {
    const player = this.getPlayer();
    this.setResting(true);
    this.setMessage("选择门派");
    this.markHudDirty();

    const cam = this.s.cameras.main;
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    const columns = 3;
    const rows = Math.ceil(SectBuildList.length / columns);
    const roomy = cam.width >= 860 && cam.height >= 660;
    const cardWidth = roomy ? 202 : 170;
    const cardHeight = roomy ? 232 : 198;
    const cardStepX = roomy ? 232 : 184;
    const cardStepY = roomy ? 246 : 208;
    const cardTextWidth = cardWidth - 30;
    const gridWidth = cardWidth + (columns - 1) * cardStepX;
    const gridHeight = cardHeight + (rows - 1) * cardStepY;
    const headerHeight = roomy ? 112 : 96;
    const bottomPadding = roomy ? 38 : 30;
    const panelWidth = Math.max(gridWidth + (roomy ? 96 : 72), Math.min(roomy ? 860 : 740, cam.width - 28));
    const panelHeight = Math.max(
      gridHeight + headerHeight + bottomPadding,
      Math.min(roomy ? 660 : 590, cam.height - 24),
    );
    const panelTop = cy - panelHeight / 2;
    const bg = this.s.add
      .rectangle(cx, cy, panelWidth, panelHeight, 0x1a1714, 0.92)
      .setStrokeStyle(2, 0xe5dcc6, 0.5)
      .setDepth(100);
    const title = this.s.add
      .text(cx, panelTop + (roomy ? 36 : 31), "选择开局门派", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: roomy ? "30px" : "27px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(101);
    const hint = this.s.add
      .text(cx, panelTop + (roomy ? 76 : 66), "门派决定起手武器、3 个固定技能和战斗定位，不改变人物外观", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: roomy ? "15px" : "13px",
        color: "#a09882",
        align: "center",
        wordWrap: { width: panelWidth - 64 },
      })
      .setOrigin(0.5)
      .setDepth(101);

    const cards: Phaser.GameObjects.Container[] = [];
    const startX = cx - ((columns - 1) * cardStepX) / 2;
    const gridAreaHeight = panelHeight - headerHeight - bottomPadding;
    const startY = panelTop + headerHeight + (gridAreaHeight - gridHeight) / 2 + cardHeight / 2;

    const destroyUi = () => {
      bg.destroy();
      title.destroy();
      hint.destroy();
      for (const card of cards) card.destroy();
    };

    for (let i = 0; i < SectBuildList.length; i++) {
      const sect = SectBuildList[i];
      const x = startX + (i % columns) * cardStepX;
      const y = startY + Math.floor(i / columns) * cardStepY;
      const selected = sect.id === this.selectedSectId;
      const weaponLabel = WeaponConfigs[sect.startingWeaponId].label;
      const fixedSkills = SectSkillLoadouts[sect.id];
      const fixedSkillLine = fixedSkills.map((skillId) => SkillConfigs[skillId].label).join(" / ");
      const descLine = wrapSectDescriptionText(sect.description, roomy ? 15 : 12);
      const cardBg = this.s.add
        .rectangle(0, 0, cardWidth, cardHeight, selected ? 0x3a342f : 0x2a241f, 0.92)
        .setStrokeStyle(selected ? 3 : 1, selected ? 0xd8bd83 : 0xe5dcc6, selected ? 0.9 : 0.32);
      const badgeBg = this.s.add
        .rectangle(cardWidth / 2 - 36, -cardHeight / 2 + 17, 52, 21, 0xd8bd83, 0.18)
        .setStrokeStyle(1, 0xd8bd83, 0.62)
        .setVisible(selected);
      const badgeLabel = this.s.add
        .text(cardWidth / 2 - 36, -cardHeight / 2 + 17, "已选", {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: roomy ? "13px" : "11px",
          color: "#f3dfab",
        })
        .setOrigin(0.5)
        .setVisible(selected);
      const cardLabel = this.s.add
        .text(0, roomy ? -90 : -77, sect.label, {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: roomy ? "23px" : "20px",
          color: "#e5dcc6",
        })
        .setOrigin(0.5);
      const cardMeta = this.s.add
        .text(0, roomy ? -63 : -53, `武器: ${weaponLabel}`, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: roomy ? "14px" : "12px",
          color: selected ? "#f3dfab" : "#c7b895",
        })
        .setOrigin(0.5);
      const cardRole = this.s.add
        .text(0, roomy ? -38 : -31, sect.combatRole, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: roomy ? "15px" : "12px",
          color: selected ? "#f3dfab" : "#d8bd83",
          align: "center",
          wordWrap: { width: cardTextWidth },
        })
        .setOrigin(0.5);
      const cardDesc = this.s.add
        .text(0, roomy ? 2 : -2, descLine, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: roomy ? "12px" : "10px",
          color: "#a09882",
          align: "center",
          wordWrap: { width: cardTextWidth },
        })
        .setOrigin(0.5);
      const cardStats = this.s.add
        .text(0, roomy ? 60 : 46, formatSectStatLine(sect.id), {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: roomy ? "12px" : "11px",
          color: "#d8bd83",
          align: "center",
          wordWrap: { width: cardTextWidth },
        })
        .setOrigin(0.5);
      const cardSkills = this.s.add
        .text(0, roomy ? 86 : 69, fixedSkillLine, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: roomy ? "11px" : "10px",
          color: "#f0dca6",
          align: "center",
          wordWrap: { width: cardTextWidth + 6 },
        })
        .setOrigin(0.5);
      const cardFocus = this.s.add
        .text(0, roomy ? 106 : 88, `顿悟: ${formatSectInsightFocusLine(sect.id)}`, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: roomy ? "11px" : "10px",
          color: "#b9c9a6",
          align: "center",
          wordWrap: { width: cardTextWidth + 6 },
        })
        .setOrigin(0.5);
      const container = this.s.add
        .container(x, y, [
          cardBg,
          badgeBg,
          badgeLabel,
          cardLabel,
          cardMeta,
          cardRole,
          cardDesc,
          cardStats,
          cardSkills,
          cardFocus,
        ])
        .setDepth(102);

      cardBg.setInteractive({ useHandCursor: true });
      cardBg.on("pointerover", () => cardBg.setFillStyle(0x3a342f, 0.96));
      cardBg.on("pointerout", () => cardBg.setFillStyle(selected ? 0x3a342f : 0x2a241f, 0.92));
      cardBg.on("pointerdown", () => {
        this.selectedSectId = sect.id;
        this.saveSectId(sect.id);
        this.applySectBuildToPlayer(sect.id);
        this.sectBuildChosen = true;
        destroyUi();
        this.setResting(false);
        this.setMessage("");
        this.markHudDirty();
        this.vfx.showCounterText(player.body.x, player.body.y, sect.label);
        audio.play("ui-confirm", this.soundAt(player.body.x, 0.85));
        onConfirm();
      });
      cards.push(container);
    }
  }

  private applySectBuildToPlayer(sectId: SectId) {
    const player = this.getPlayer();
    const next = applySectBuildState(player as SectRuntimePlayer, sectId);
    const runtimePlayer = player as SectRuntimePlayer;

    runtimePlayer.sectId = next.sectId;
    runtimePlayer.sectDamageBonus = next.sectDamageBonus;
    runtimePlayer.sectQiRegenBonus = next.sectQiRegenBonus;
    runtimePlayer.sectMoveSpeedBonus = next.sectMoveSpeedBonus;
    runtimePlayer.sectMaxPoiseBonus = next.sectMaxPoiseBonus;
    runtimePlayer.maxPoise = next.maxPoise;
    runtimePlayer.poise = next.poise;
    player.skillBar = applySectSkillLoadout(player.skillBar, sectId);
    for (let slot = 0; slot < 3; slot++) {
      player.skillCooldowns[slot] = 0;
    }
    this.s.events.emit("player:weapon-variant-art-requested", next.weapon);
    player.weaponSwitching = false;
    player.weapon = next.weapon;
    player.blade.setFillStyle(WeaponConfigs[next.weapon].bladeColor);
  }

  private showRelicLoadoutChoice(onConfirm: () => void) {
    const player = this.getPlayer();
    let draftSave = this.relicSave;
    this.setResting(true);
    this.setMessage("");
    this.markHudDirty();

    const cam = this.s.cameras.main;
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    const panelWidth = Math.min(960, Math.max(680, cam.width - 40));
    const panelHeight = Math.min(600, Math.max(520, cam.height - 96));
    const topY = cy - panelHeight / 2;
    const bottomY = cy + panelHeight / 2;
    const bg = this.s.add
      .rectangle(cx, cy, panelWidth, panelHeight, 0x1a1714, 0.94)
      .setStrokeStyle(2, 0xe5dcc6, 0.5)
      .setDepth(100);
    const title = this.s.add
      .text(cx, topY + 28, "整装出发", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "25px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(101);
    const hint = this.s.add
      .text(cx, topY + 58, getRelicLoadoutHint(draftSave), {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#a09882",
      })
      .setOrigin(0.5)
      .setDepth(101);
    const legacyText = this.s.add
      .text(cx, topY + 80, getLegacyTreasureLoadoutLine(draftSave), {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "11px",
        color: "#c8b98d",
        align: "center",
        wordWrap: { width: panelWidth - 70 },
      })
      .setOrigin(0.5)
      .setDepth(101);
    const maxCalamityTier = this.relicSave.highestClear;
    const calamityText = this.s.add
      .text(cx, bottomY - 88, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#c8b98d",
        align: "center",
        wordWrap: { width: Math.min(460, panelWidth - 220) },
      })
      .setOrigin(0.5)
      .setDepth(102);
    const calamityMinusBg = this.s.add
      .rectangle(cx - panelWidth / 2 + 52, bottomY - 88, 34, 26, 0x2a241f, 0.9)
      .setStrokeStyle(1, 0xe5dcc6, 0.3)
      .setDepth(102);
    const calamityPlusBg = this.s.add
      .rectangle(cx + panelWidth / 2 - 52, bottomY - 88, 34, 26, 0x2a241f, 0.9)
      .setStrokeStyle(1, 0xe5dcc6, 0.3)
      .setDepth(102);
    const calamityMinusText = this.s.add
      .text(cx - panelWidth / 2 + 52, bottomY - 88, "-", {
        fontFamily: "Consolas, Microsoft YaHei, monospace",
        fontSize: "18px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(103);
    const calamityPlusText = this.s.add
      .text(cx + panelWidth / 2 - 52, bottomY - 88, "+", {
        fontFamily: "Consolas, Microsoft YaHei, monospace",
        fontSize: "18px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(103);

    const relicCards: Array<{ id: RelicId; bg: Phaser.GameObjects.Rectangle; mark: Phaser.GameObjects.Text }> = [];
    const containers: Phaser.GameObjects.Container[] = [];
    const relicIds = this.relicSave.unlocked;
    const step = Math.min(112, Math.max(88, (panelWidth - 170) / Math.max(1, relicIds.length - 1 || 1)));
    const startX = cx - ((relicIds.length - 1) * step) / 2;

    const updateCards = () => {
      for (const card of relicCards) {
        const equipped = draftSave.equipped.includes(card.id);
        card.bg.setFillStyle(equipped ? 0x3a342f : 0x2a241f, equipped ? 0.96 : 0.9);
        card.bg.setStrokeStyle(equipped ? 2 : 1, equipped ? 0xe5dcc6 : 0xe5dcc6, equipped ? 0.72 : 0.3);
        card.mark.setText(equipped ? "已携带" : "点击");
      }
    };
    const updateCalamityText = () => {
      this.currentCalamity = getCalamityTierConfig(this.selectedCalamityTier);
      const affixLine = formatCalamityAffixLine(this.currentCalamity);
      calamityText.setText(
        maxCalamityTier <= 0 ? "劫数未解锁：通关标准局后开放" : `${this.currentCalamity.label} / ${affixLine}`,
      );
      const canLower = this.selectedCalamityTier > 0;
      const canRaise = this.selectedCalamityTier < maxCalamityTier;
      calamityMinusBg.setAlpha(canLower ? 0.92 : 0.32);
      calamityMinusText.setAlpha(canLower ? 1 : 0.35);
      calamityPlusBg.setAlpha(canRaise ? 0.92 : 0.32);
      calamityPlusText.setAlpha(canRaise ? 1 : 0.35);
    };

    for (let i = 0; i < relicIds.length; i++) {
      const id = relicIds[i];
      const config = RelicConfigs[id];
      const x = startX + i * step;
      const y = topY + 150;
      const cardBg = this.s.add.rectangle(0, 0, 86, 126, 0x2a241f, 0.9).setStrokeStyle(1, 0xe5dcc6, 0.3);
      const cardLabel = this.s.add
        .text(0, -42, config.label, {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "17px",
          color: "#e5dcc6",
        })
        .setOrigin(0.5);
      const cardDesc = this.s.add
        .text(0, -5, config.description, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "11px",
          color: "#a09882",
          align: "center",
          wordWrap: { width: 72 },
        })
        .setOrigin(0.5);
      const mark = this.s.add
        .text(0, 46, "", {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "11px",
          color: "#c7b895",
        })
        .setOrigin(0.5);
      const container = this.s.add.container(x, y, [cardBg, cardLabel, cardDesc, mark]).setDepth(102);

      cardBg.setInteractive({ useHandCursor: true });
      cardBg.on("pointerover", () => cardBg.setFillStyle(0x3a342f, 0.94));
      cardBg.on("pointerout", updateCards);
      cardBg.on("pointerdown", () => {
        draftSave = toggleEquippedRelic(draftSave, id);
        audio.play("ui-confirm", this.soundAt(player.body.x, 0.55));
        updateCards();
      });
      containers.push(container);
      relicCards.push({ id, bg: cardBg, mark });
    }

    let legacyPage = 0;
    let legacySortMode: LegacyTreasureSortMode = "recommended";
    let selectedLegacyUid = draftSave.equippedLegacyTreasureUids[0] ?? draftSave.legacyTreasures[0]?.uid ?? "";
    const legacyPageSize = 6;
    const legacyStep = Math.min(122, Math.max(94, (panelWidth - 120) / legacyPageSize));
    const legacyStartX = cx - ((legacyPageSize - 1) * legacyStep) / 2;
    const legacyY = topY + 310;
    const legacyTitle = this.s.add
      .text(cx - panelWidth / 2 + 28, topY + 226, "遗宝管理", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "20px",
        color: "#e5dcc6",
      })
      .setOrigin(0, 0.5)
      .setDepth(102);
    const legacySortBg = this.s.add
      .rectangle(cx + panelWidth / 2 - 304, topY + 226, 96, 24, 0x2a241f, 0.9)
      .setStrokeStyle(1, 0xe5dcc6, 0.3)
      .setDepth(102);
    const legacySortText = this.s.add
      .text(cx + panelWidth / 2 - 304, topY + 226, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "11px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(103);
    const legacyPageText = this.s.add
      .text(cx + panelWidth / 2 - 126, topY + 226, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "11px",
        color: "#a09882",
      })
      .setOrigin(0.5)
      .setDepth(102);
    const legacyPrevBg = this.s.add
      .rectangle(cx + panelWidth / 2 - 190, topY + 226, 30, 24, 0x2a241f, 0.9)
      .setStrokeStyle(1, 0xe5dcc6, 0.3)
      .setDepth(102);
    const legacyNextBg = this.s.add
      .rectangle(cx + panelWidth / 2 - 62, topY + 226, 30, 24, 0x2a241f, 0.9)
      .setStrokeStyle(1, 0xe5dcc6, 0.3)
      .setDepth(102);
    const legacyPrevText = this.s.add
      .text(cx + panelWidth / 2 - 190, topY + 226, "<", {
        fontFamily: "Consolas, Microsoft YaHei, monospace",
        fontSize: "16px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(103);
    const legacyNextText = this.s.add
      .text(cx + panelWidth / 2 - 62, topY + 226, ">", {
        fontFamily: "Consolas, Microsoft YaHei, monospace",
        fontSize: "16px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(103);
    const legacyDetailText = this.s.add
      .text(cx - panelWidth / 2 + 28, bottomY - 142, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "11px",
        color: "#c8b98d",
        wordWrap: { width: panelWidth - 270 },
      })
      .setOrigin(0, 0.5)
      .setDepth(102);
    const equipLegacyBg = this.s.add
      .rectangle(cx + panelWidth / 2 - 176, bottomY - 148, 110, 28, 0x3a342f, 0.92)
      .setStrokeStyle(1, 0xe5dcc6, 0.36)
      .setDepth(102);
    const equipLegacyText = this.s.add
      .text(cx + panelWidth / 2 - 176, bottomY - 148, "装备", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(103);
    const autoLegacyBg = this.s.add
      .rectangle(cx + panelWidth / 2 - 62, bottomY - 148, 96, 28, 0x2a241f, 0.92)
      .setStrokeStyle(1, 0xe5dcc6, 0.28)
      .setDepth(102);
    const autoLegacyText = this.s.add
      .text(cx + panelWidth / 2 - 62, bottomY - 148, "自动", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(103);
    const dismantleLegacyBg = this.s.add
      .rectangle(cx + panelWidth / 2 - 176, bottomY - 116, 110, 28, 0x2a241f, 0.92)
      .setStrokeStyle(1, 0xe5dcc6, 0.28)
      .setDepth(102);
    const dismantleLegacyText = this.s.add
      .text(cx + panelWidth / 2 - 176, bottomY - 116, "拆解", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#d8bd83",
      })
      .setOrigin(0.5)
      .setDepth(103);
    const reforgeLegacyBg = this.s.add
      .rectangle(cx + panelWidth / 2 - 62, bottomY - 116, 96, 28, 0x2a241f, 0.92)
      .setStrokeStyle(1, 0xe5dcc6, 0.28)
      .setDepth(102);
    const reforgeLegacyText = this.s.add
      .text(cx + panelWidth / 2 - 62, bottomY - 116, "重铸", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#d8bd83",
      })
      .setOrigin(0.5)
      .setDepth(103);
    const lockLegacyBg = this.s.add
      .rectangle(cx + panelWidth / 2 - 176, bottomY - 84, 110, 28, 0x2a241f, 0.92)
      .setStrokeStyle(1, 0xe5dcc6, 0.28)
      .setDepth(102);
    const lockLegacyText = this.s.add
      .text(cx + panelWidth / 2 - 176, bottomY - 84, "锁定", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#cfe6f3",
      })
      .setOrigin(0.5)
      .setDepth(103);
    const legacyCards = Array.from({ length: legacyPageSize }, (_, index) => {
      const x = legacyStartX + index * legacyStep;
      const bg = this.s.add.rectangle(0, 0, 104, 124, 0x241f1b, 0.9).setStrokeStyle(1, 0xe5dcc6, 0.22);
      const icon = this.s.add.image(0, -30, getLegacyTreasureIconTextureKey("universal")).setDisplaySize(42, 42);
      const titleText = this.s.add
        .text(0, 5, "", {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "15px",
          color: "#e5dcc6",
          align: "center",
          wordWrap: { width: 90 },
        })
        .setOrigin(0.5);
      const metaText = this.s.add
        .text(0, 28, "", {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "10px",
          color: "#a09882",
          align: "center",
          wordWrap: { width: 90 },
        })
        .setOrigin(0.5);
      const affixText = this.s.add
        .text(0, 50, "", {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "10px",
          color: "#c8b98d",
          align: "center",
          wordWrap: { width: 90 },
        })
        .setOrigin(0.5);
      const markText = this.s.add
        .text(0, -55, "", {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "10px",
          color: "#f3dfab",
        })
        .setOrigin(0.5);
      const container = this.s.add
        .container(x, legacyY, [bg, icon, titleText, metaText, affixText, markText])
        .setDepth(102);
      bg.setInteractive({ useHandCursor: true });
      bg.on("pointerdown", () => {
        const treasure = getVisibleLegacyTreasure(index);
        if (!treasure) return;
        selectedLegacyUid = treasure.uid;
        audio.play("ui-confirm", this.soundAt(player.body.x, 0.42));
        updateLegacyCards();
      });
      return { container, bg, icon, titleText, metaText, affixText, markText };
    });

    const getSelectedLegacyTreasure = () =>
      draftSave.legacyTreasures.find((treasure) => treasure.uid === selectedLegacyUid) ?? draftSave.legacyTreasures[0];
    const getSortedLegacyTreasures = () => sortLegacyTreasuresForCollection(draftSave, legacySortMode);
    const getVisibleLegacyTreasure = (slotIndex: number) =>
      getSortedLegacyTreasures()[legacyPage * legacyPageSize + slotIndex] ?? null;
    const refreshLegacyHeader = () => {
      hint.setText(getRelicLoadoutHint(draftSave));
      legacyText.setText(getLegacyTreasureLoadoutLine(draftSave));
    };
    const commitLegacyDraft = () => {
      this.relicSave = draftSave;
      this.saveRelicSave(this.relicSave);
      this.markHudDirty();
    };
    let reforgeOfferObjects: Phaser.GameObjects.GameObject[] = [];
    const clearReforgeOfferUi = () => {
      for (const object of reforgeOfferObjects) object.destroy();
      reforgeOfferObjects = [];
    };
    const showLegacyReforgeOffer = (offer: LegacyTreasureReforgeOffer) => {
      clearReforgeOfferUi();
      const modalWidth = Math.min(580, panelWidth - 90);
      const modalHeight = 254;
      const modalY = cy + 20;
      const target = draftSave.legacyTreasures.find((treasure) => treasure.uid === offer.uid);
      const replacedAffixId = target?.affixIds[offer.replaceIndex] ?? null;
      const replacedAffix = replacedAffixId ? LegacyTreasureAffixConfigs[replacedAffixId] : null;
      const overlay = this.s.add
        .rectangle(cx, cy, panelWidth, panelHeight, 0x050403, 0.58)
        .setDepth(124)
        .setInteractive({ useHandCursor: false });
      const modalBg = this.s.add
        .rectangle(cx, modalY, modalWidth, modalHeight, 0x211c17, 0.98)
        .setStrokeStyle(2, 0xf3dfab, 0.58)
        .setDepth(125);
      const titleText = this.s.add
        .text(cx, modalY - 106, "重铸三选一", {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "22px",
          color: "#f3dfab",
        })
        .setOrigin(0.5)
        .setDepth(126);
      const hintText = this.s.add
        .text(
          cx,
          modalY - 78,
          replacedAffix
            ? `消耗玄尘，替换第 ${offer.replaceIndex + 1} 条词缀：${replacedAffix.label}: ${replacedAffix.description}`
            : "消耗玄尘，在三个新词缀中选择一个。",
          {
            fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
            fontSize: "11px",
            color: "#c8b98d",
            align: "center",
            wordWrap: { width: modalWidth - 52 },
          },
        )
        .setOrigin(0.5)
        .setDepth(126);

      const applyReforgeChoice = (selectedAffixId: LegacyTreasureReforgeOffer["options"][number]["affixId"] | null) => {
        draftSave = applyLegacyTreasureReforgeOffer(draftSave, offer, selectedAffixId);
        selectedLegacyUid = offer.uid;
        commitLegacyDraft();
        audio.play("ui-confirm", this.soundAt(player.body.x, selectedAffixId ? 0.72 : 0.46));
        clearReforgeOfferUi();
        updateLegacyCards();
      };

      const optionWidth = Math.min(160, Math.max(132, (modalWidth - 78) / Math.max(1, offer.options.length)));
      const optionStep = Math.min(172, optionWidth + 14);
      const optionStartX = cx - ((offer.options.length - 1) * optionStep) / 2;
      for (let index = 0; index < offer.options.length; index++) {
        const option = offer.options[index];
        const x = optionStartX + index * optionStep;
        const optionBg = this.s.add.rectangle(0, 0, optionWidth, 92, 0x2d261f, 0.96).setStrokeStyle(1, 0xe5dcc6, 0.34);
        const optionTitle = this.s.add
          .text(0, -24, option.label, {
            fontFamily: "KaiTi, STKaiti, serif",
            fontSize: "17px",
            color: "#e5dcc6",
          })
          .setOrigin(0.5);
        const optionDesc = this.s.add
          .text(0, 18, option.description, {
            fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
            fontSize: "10px",
            color: "#c8b98d",
            align: "center",
            wordWrap: { width: optionWidth - 20 },
          })
          .setOrigin(0.5);
        const optionContainer = this.s.add.container(x, modalY + 4, [optionBg, optionTitle, optionDesc]).setDepth(126);
        optionBg.setInteractive({ useHandCursor: true });
        optionBg.on("pointerover", () => optionBg.setFillStyle(0x3a342f, 0.98));
        optionBg.on("pointerout", () => optionBg.setFillStyle(0x2d261f, 0.96));
        optionBg.on("pointerdown", () => applyReforgeChoice(option.affixId));
        reforgeOfferObjects.push(optionContainer);
      }

      const keepBg = this.s.add
        .rectangle(cx, modalY + 100, 132, 30, 0x2a241f, 0.94)
        .setStrokeStyle(1, 0xe5dcc6, 0.3)
        .setDepth(126);
      const keepText = this.s.add
        .text(cx, modalY + 100, "保留原词缀", {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "12px",
          color: "#aeb8c8",
        })
        .setOrigin(0.5)
        .setDepth(127);
      keepBg.setInteractive({ useHandCursor: true });
      keepBg.on("pointerover", () => keepBg.setFillStyle(0x332d27, 0.98));
      keepBg.on("pointerout", () => keepBg.setFillStyle(0x2a241f, 0.94));
      keepBg.on("pointerdown", () => applyReforgeChoice(null));
      reforgeOfferObjects.push(overlay, modalBg, titleText, hintText, keepBg, keepText);
    };
    const updateLegacyCards = () => {
      const sortedTreasures = getSortedLegacyTreasures();
      const pageCount = Math.max(1, Math.ceil(sortedTreasures.length / legacyPageSize));
      legacyPage = Math.max(0, Math.min(legacyPage, pageCount - 1));
      const selected = getSelectedLegacyTreasure();
      selectedLegacyUid = selected?.uid ?? "";
      legacySortText.setText(`排序 ${getLegacyTreasureSortModeLabel(legacySortMode)}`);
      legacyPageText.setText(`${legacyPage + 1}/${pageCount}`);
      legacyPrevBg.setAlpha(legacyPage > 0 ? 0.92 : 0.35);
      legacyPrevText.setAlpha(legacyPage > 0 ? 1 : 0.35);
      legacyNextBg.setAlpha(legacyPage < pageCount - 1 ? 0.92 : 0.35);
      legacyNextText.setAlpha(legacyPage < pageCount - 1 ? 1 : 0.35);

      for (let index = 0; index < legacyCards.length; index++) {
        const card = legacyCards[index];
        const treasure = getVisibleLegacyTreasure(index);
        card.container.setVisible(Boolean(treasure));
        if (!treasure) continue;
        const equipped = draftSave.equippedLegacyTreasureUids.includes(treasure.uid);
        const locked = draftSave.lockedLegacyTreasureUids.includes(treasure.uid);
        const selectedCard = treasure.uid === selectedLegacyUid;
        const recommendation = getLegacyTreasureRecommendationLabel(draftSave, treasure);
        const latest = isLatestLegacyTreasure(draftSave, treasure);
        card.bg.setFillStyle(selectedCard ? 0x3a342f : 0x241f1b, selectedCard ? 0.96 : 0.9);
        card.bg.setStrokeStyle(
          equipped || selectedCard || locked ? 2 : 1,
          locked ? 0x9fd1ff : equipped ? 0xf3dfab : 0xe5dcc6,
          selectedCard ? 0.74 : locked ? 0.48 : 0.28,
        );
        card.icon.setTexture(getLegacyTreasureIconTextureKey(treasure.slot)).setDisplaySize(42, 42);
        card.titleText.setText(compactUiText(treasure.label, 6));
        card.metaText.setText(
          `${getLegacyTreasureRarityLabel(treasure.rarity)} · ${LegacyTreasureSlotLabels[treasure.slot]} · ${getLegacyTreasureScoreGrade(
            treasure,
          )}`,
        );
        card.metaText.setStyle({ color: getLegacyTreasureRarityTextColor(treasure.rarity) });
        card.affixText.setText(
          `评${getLegacyTreasureScoreValue(treasure)} · ${treasure.affixIds
            .map((affixId) => getShortLegacyAffixLabel(affixId))
            .filter(Boolean)
            .slice(0, 1)
            .join(" / ")}`,
        );
        card.markText.setText(
          locked
            ? equipped
              ? "携带·锁"
              : "已锁定"
            : equipped
              ? "已携带"
              : latest
                ? "新获"
                : recommendation === "推荐装备"
                  ? "推荐"
                  : recommendation === "共鸣候选"
                    ? "共鸣"
                    : selectedCard
                      ? "选中"
                      : "",
        );
      }

      if (!selected) {
        legacyDetailText.setText("暂无遗宝。完成一局后会带出可长期收藏的遗宝。");
        equipLegacyText.setText("装备");
        equipLegacyBg.setAlpha(0.35);
        dismantleLegacyBg.setAlpha(0.35);
        reforgeLegacyBg.setAlpha(0.35);
        lockLegacyBg.setAlpha(0.35);
        lockLegacyText.setText("锁定");
        refreshLegacyHeader();
        return;
      }

      const equipped = draftSave.equippedLegacyTreasureUids.includes(selected.uid);
      const locked = draftSave.lockedLegacyTreasureUids.includes(selected.uid);
      const reforgeCost = getLegacyTreasureReforgeCost();
      const canReforge = canReforgeLegacyTreasure(draftSave, selected);
      const recommendation = getLegacyTreasureRecommendationLabel(draftSave, selected);
      const equippedTreasures = getEquippedLegacyTreasures(draftSave);
      const resonanceLabels = getLegacyTreasureResonanceLabels(equippedTreasures);
      const dropRuleLines = getLegacyTreasureDropRuleLines(
        draftSave,
        this.selectedCalamityTier,
        this.runState.selectedNodeIds.length,
      );
      legacyDetailText.setText(
        [
          `${getLegacyTreasureLabel(selected)} · 来源 ${getRunTreasureLabel(selected.sourceTreasureId)}`,
          `评分 ${getLegacyTreasureScoreValue(selected)} · 评级 ${getLegacyTreasureScoreGrade(
            selected,
          )} · 判断：${recommendation}`,
          ...getLegacyTreasureAffixLabels(selected).slice(0, 3),
          resonanceLabels.length > 0
            ? `当前共鸣：${resonanceLabels.map((line) => line.split(":")[0]).join(" / ")}`
            : "",
          `掉落规则：${dropRuleLines.slice(-2).join(" ")}`,
          locked
            ? `已锁定保护 · 拆解和重铸关闭`
            : `拆解 +${getLegacyTreasureDismantleDustValue(selected)} 玄尘 · 重铸 ${reforgeCost} 玄尘`,
        ]
          .filter(Boolean)
          .join("\n"),
      );
      equipLegacyText.setText(equipped ? "已装备" : "替换装备");
      equipLegacyBg.setAlpha(equipped ? 0.45 : 0.95);
      dismantleLegacyBg.setAlpha(locked ? 0.35 : 0.95);
      dismantleLegacyText.setText(locked ? "已保护" : "拆解");
      reforgeLegacyBg.setAlpha(canReforge ? 0.95 : 0.35);
      reforgeLegacyText.setText(`重铸 ${reforgeCost}`);
      lockLegacyBg.setAlpha(0.95);
      lockLegacyText.setText(locked ? "解除锁定" : "锁定保护");
      refreshLegacyHeader();
    };

    legacySortBg.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      legacySortMode = getNextLegacyTreasureSortMode(legacySortMode);
      legacyPage = 0;
      audio.play("ui-confirm", this.soundAt(player.body.x, 0.36));
      updateLegacyCards();
    });
    legacyPrevBg.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      if (legacyPage <= 0) return;
      legacyPage -= 1;
      audio.play("ui-confirm", this.soundAt(player.body.x, 0.35));
      updateLegacyCards();
    });
    legacyNextBg.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      if ((legacyPage + 1) * legacyPageSize >= draftSave.legacyTreasures.length) return;
      legacyPage += 1;
      audio.play("ui-confirm", this.soundAt(player.body.x, 0.35));
      updateLegacyCards();
    });
    equipLegacyBg.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      const selected = getSelectedLegacyTreasure();
      if (!selected || draftSave.equippedLegacyTreasureUids.includes(selected.uid)) return;
      draftSave = equipLegacyTreasureSelection(draftSave, [
        selected.uid,
        ...draftSave.equippedLegacyTreasureUids.filter((uid) => uid !== selected.uid),
      ]);
      commitLegacyDraft();
      audio.play("ui-confirm", this.soundAt(player.body.x, 0.55));
      updateLegacyCards();
    });
    autoLegacyBg.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      draftSave = autoEquipLegacyTreasures(draftSave);
      commitLegacyDraft();
      audio.play("ui-confirm", this.soundAt(player.body.x, 0.5));
      updateLegacyCards();
    });
    dismantleLegacyBg.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      const selected = getSelectedLegacyTreasure();
      if (!selected || draftSave.lockedLegacyTreasureUids.includes(selected.uid)) return;
      draftSave = dismantleLegacyTreasure(draftSave, selected.uid);
      selectedLegacyUid = draftSave.equippedLegacyTreasureUids[0] ?? draftSave.legacyTreasures[0]?.uid ?? "";
      commitLegacyDraft();
      audio.play("counter", this.soundAt(player.body.x, 0.55));
      updateLegacyCards();
    });
    reforgeLegacyBg.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      const selected = getSelectedLegacyTreasure();
      if (!selected || !canReforgeLegacyTreasure(draftSave, selected)) return;
      const result = createLegacyTreasureReforgeOffer(
        draftSave,
        selected.uid,
        this.runState.seed + Math.round(this.s.time.now),
      );
      if (!result.offer) return;
      draftSave = result.save;
      showLegacyReforgeOffer(result.offer);
      updateLegacyCards();
    });
    lockLegacyBg.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      const selected = getSelectedLegacyTreasure();
      if (!selected) return;
      draftSave = toggleLegacyTreasureLock(draftSave, selected.uid);
      commitLegacyDraft();
      audio.play("ui-confirm", this.soundAt(player.body.x, 0.5));
      updateLegacyCards();
    });

    const startBg = this.s.add.rectangle(cx, bottomY - 38, 128, 36, 0x3a342f, 0.95).setStrokeStyle(1, 0xe5dcc6, 0.5);
    const startText = this.s.add
      .text(cx, bottomY - 38, "出发", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "20px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(102);

    const destroyUi = () => {
      bg.destroy();
      title.destroy();
      hint.destroy();
      legacyText.destroy();
      calamityText.destroy();
      calamityMinusBg.destroy();
      calamityPlusBg.destroy();
      calamityMinusText.destroy();
      calamityPlusText.destroy();
      legacyTitle.destroy();
      legacySortBg.destroy();
      legacySortText.destroy();
      legacyPageText.destroy();
      legacyPrevBg.destroy();
      legacyNextBg.destroy();
      legacyPrevText.destroy();
      legacyNextText.destroy();
      legacyDetailText.destroy();
      equipLegacyBg.destroy();
      equipLegacyText.destroy();
      autoLegacyBg.destroy();
      autoLegacyText.destroy();
      dismantleLegacyBg.destroy();
      dismantleLegacyText.destroy();
      reforgeLegacyBg.destroy();
      reforgeLegacyText.destroy();
      lockLegacyBg.destroy();
      lockLegacyText.destroy();
      startBg.destroy();
      startText.destroy();
      clearReforgeOfferUi();
      for (const container of containers) container.destroy();
      for (const card of legacyCards) card.container.destroy();
    };

    calamityMinusBg.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      this.selectedCalamityTier = Math.max(0, this.selectedCalamityTier - 1);
      audio.play("ui-confirm", this.soundAt(player.body.x, 0.4));
      updateCalamityText();
    });
    calamityPlusBg.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      this.selectedCalamityTier = Math.min(maxCalamityTier, this.selectedCalamityTier + 1);
      audio.play("ui-confirm", this.soundAt(player.body.x, 0.4));
      updateCalamityText();
    });

    startBg
      .setDepth(101)
      .setInteractive({ useHandCursor: true })
      .on("pointerover", () => startBg.setFillStyle(0x4a4036, 0.98))
      .on("pointerout", () => startBg.setFillStyle(0x3a342f, 0.95))
      .on("pointerdown", () => {
        this.relicSave = equipRelicSelection(draftSave, draftSave.equipped);
        this.saveRelicSave(this.relicSave);
        this.selectedCalamityTier = Math.min(this.selectedCalamityTier, this.relicSave.highestClear);
        this.currentCalamity = getCalamityTierConfig(this.selectedCalamityTier);
        this.saveCalamityTier(this.selectedCalamityTier);
        player.applyRelics(this.relicSave.equipped, getEquippedLegacyTreasures(this.relicSave));
        this.relicLoadoutChosen = true;
        this.runDiagnostics = recordLoadoutConfirmed(this.runDiagnostics, this.s.time.now);
        audio.play("ui-confirm", this.soundAt(player.body.x, 0.85));
        destroyUi();
        this.setResting(false);
        this.setMessage("");
        this.markHudDirty();
        onConfirm();
      });

    updateCards();
    updateLegacyCards();
    updateCalamityText();
  }

  private showRouteChoice() {
    const presetOptions = getPresetRouteOptions(
      this.runPresetId,
      this.runState.encounterIndex,
      this.runState.seed,
      this.runState.selectedNodeIds,
    );
    const options = this.getRouteOptionsWithWorldOpportunities(
      applyDailyChallengeRouteFocus(
        presetOptions,
        this.activeDailyChallenge,
        this.runState.encounterIndex,
        this.runState.selectedNodeIds,
      ),
    );
    this.preloadRouteOptionEnemyArt(options);
    const progress = getRunProgress(this.runState, this.currentRouteLabel);
    const sectHud = this.getSectHudState();
    this.wave = progress.waveNumber;
    this.currentRouteLabel = "";
    this.currentNightTide = getNightTidePressure(this.runState.encounterIndex);
    this.clearMapRouteChoices();
    if (this.routeAnchors.length >= options.length) {
      this.showMapRouteChoice(options, progress);
      return;
    }

    this.setResting(true);
    this.setMessage(
      this.activeMapMutation
        ? `${progress.stageLabel} · 选择去向 · ${this.activeMapMutation.config.label}`
        : `${progress.stageLabel} · 选择去向`,
    );
    this.markHudDirty();

    const cam = this.s.cameras.main;
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    const bg = this.s.add.rectangle(cx, cy, 450, 290, 0x1a1714, 0.9).setStrokeStyle(2, 0xe5dcc6, 0.5).setDepth(100);
    const title = this.s.add
      .text(cx, cy - 124, `${progress.stageLabel} · 择路`, {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "24px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(101);
    const hint = this.s.add
      .text(cx, cy - 95, `门派: ${sectHud.label} · 偏向: ${sectHud.insightFocusLine}`, {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#a09882",
      })
      .setOrigin(0.5)
      .setDepth(101);

    const buttons: Phaser.GameObjects.Container[] = [];

    for (let i = 0; i < options.length; i++) {
      const option = options[i];
      const preview = getRouteRiskRewardPreview(
        option.node,
        this.selectedSectId,
        this.runState.encounterIndex,
        this.runState.selectedNodeIds,
        this.getRouteEncounterSeed(option.node.id),
      );
      const opportunities = this.createRouteOpportunityContext(option.node);
      const opportunityDetail = this.formatRouteOpportunityDetail(opportunities);
      const buildDirection = getRouteBuildDirectionLine(option.node.id);
      const bx = cx - 134 + i * 134;
      const by = cy + 42;
      const btnBg = this.s.add
        .rectangle(0, 0, 122, 174, 0x2a241f, 0.92)
        .setStrokeStyle(1, preview.sectMatched ? 0xd8bd83 : 0xe5dcc6, preview.sectMatched ? 0.62 : 0.32);
      const btnBadge = this.s.add
        .text(0, -61, preview.badgeLabel, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "10px",
          color: preview.sectMatched ? "#f3dfab" : "#807664",
        })
        .setOrigin(0.5);
      const btnLabel = this.s.add
        .text(0, -40, option.node.label, {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "21px",
          color: "#e5dcc6",
        })
        .setOrigin(0.5);
      const btnMeta = this.s.add
        .text(0, -13, `${option.riskLabel} · ${option.rewardLabel}`, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "12px",
          color: option.node.risk === 3 ? "#d4a0a0" : "#c7b895",
          align: "center",
        })
        .setOrigin(0.5);
      const btnFit = this.s.add
        .text(0, 10, preview.summaryLabel, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "11px",
          color: preview.sectMatched ? "#b9c9a6" : "#a09882",
          align: "center",
          wordWrap: { width: 104 },
        })
        .setOrigin(0.5);
      const btnWager = this.s.add
        .text(0, 34, `${buildDirection}\n${preview.wager.stakeLabel}\n${preview.wager.promiseLabel}`, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "9px",
          color: preview.wager.active ? "#f3dfab" : "#b9c9a6",
          align: "center",
          wordWrap: { width: 108 },
        })
        .setOrigin(0.5);
      const btnNightlord = this.s.add
        .text(0, 72, `${preview.detailLabel}${opportunityDetail ? `\n${opportunityDetail}` : ""}`, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "9px",
          color: preview.nightlord.addedCount > 0 ? "#d4a0a0" : "#807664",
          align: "center",
          wordWrap: { width: 106 },
        })
        .setOrigin(0.5);

      const container = this.s.add
        .container(bx, by, [btnBg, btnBadge, btnLabel, btnMeta, btnFit, btnWager, btnNightlord])
        .setDepth(102);
      btnBg.setInteractive({ useHandCursor: true });
      btnBg.on("pointerover", () => btnBg.setFillStyle(0x3a342f, 0.94));
      btnBg.on("pointerout", () => btnBg.setFillStyle(0x2a241f, 0.92));
      btnBg.on("pointerdown", () => {
        bg.destroy();
        title.destroy();
        hint.destroy();
        for (const btn of buttons) btn.destroy();
        this.selectRouteOption(option, progress);
      });
      buttons.push(container);
    }
  }

  private showMapRouteChoice(options: RouteOption[], _progress: RunProgress) {
    const anchors = this.createRouteChoiceAnchors(options.length);
    this.setResting(false);
    this.selectingMapRoute = false;
    this.lastRouteHint = "";
    this.setMessage("");

    this.activeMapRouteChoices = options.map((option, index) => {
      const anchor = anchors[index];
      const preview = getRouteRiskRewardPreview(
        option.node,
        this.selectedSectId,
        this.runState.encounterIndex,
        this.runState.selectedNodeIds,
        this.getRouteEncounterSeed(option.node.id),
      );
      const opportunities = this.createRouteOpportunityContext(
        option.node,
        anchor,
        this.runState.selectedNodeIds.length + 1,
      );
      const opportunityDetail = this.formatRouteOpportunityDetail(opportunities);
      const composition = this.getRouteCompositionPreview(option.node, this.runState.selectedNodeIds.length + 1);
      const buildDirection = getRouteBuildDirectionLine(option.node.id);
      const radius = RouteBeaconRadius;
      const color = opportunities.tideEdgeOpportunity
        ? 0xb94a3d
        : opportunities.mapMutationId
          ? 0x8a6d2e
          : preview.sectMatched
            ? 0xd8bd83
            : option.node.risk === 3
              ? 0xb94a3d
              : 0x5aa897;
      const beam = this.s.add
        .rectangle(anchor.x, anchor.y - 36, 34, 480, color, 0.055)
        .setOrigin(0.5, 1)
        .setDepth(24);
      const halo = this.s.add
        .circle(anchor.x, anchor.y, radius + 52, color, 0.035)
        .setStrokeStyle(2, color, 0.22)
        .setDepth(25);
      const ring = this.s.add
        .circle(anchor.x, anchor.y, radius, color, 0.08)
        .setStrokeStyle(preview.sectMatched ? 4 : 3, color, 0.78)
        .setDepth(28);
      const core = this.s.add.circle(anchor.x, anchor.y, 18, color, 0.84).setDepth(29);
      const label = this.s.add
        .text(anchor.x, anchor.y - 94, option.node.label, {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "24px",
          color: "#f2e8d2",
          stroke: "#1a1714",
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(30);
      const guide = this.s.add
        .text(anchor.x, anchor.y - 138, "", {
          fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
          fontSize: "14px",
          color: "#f7e8bd",
          stroke: "#1a1714",
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(30);
      const detail = this.s.add
        .text(
          anchor.x,
          anchor.y + 92,
          `${option.riskLabel} / ${option.rewardLabel}\n${composition.detailLabel}\n${preview.summaryLabel}\n${preview.wager.stakeLabel}\n${preview.wager.promiseLabel}\n${preview.scoreBreakdownLabel}${
            buildDirection ? `\n${buildDirection}` : ""
          }${
            preview.wager.consequenceLabel ? `\n${preview.wager.consequenceLabel}` : ""
          }${opportunityDetail ? `\n${opportunityDetail}` : ""}`,
          {
            fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
            fontSize: "12px",
            color: "#f2e8d2",
            align: "center",
            stroke: "#1a1714",
            strokeThickness: 4,
          },
        )
        .setOrigin(0.5)
        .setDepth(30);
      const hit = this.s.add.rectangle(anchor.x, anchor.y, radius * 2, radius * 2, 0x000000, 0).setDepth(31);
      const choice: ActiveMapRouteChoice = {
        option,
        preview,
        opportunities,
        anchor,
        radius,
        color,
        beam,
        halo,
        ring,
        core,
        label,
        guide,
        detail,
        hit,
        objects: [beam, halo, ring, core, label, guide, detail, hit],
      };

      hit.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
        const player = this.getPlayer();
        const distance = Phaser.Math.Distance.Between(player.body.x, player.body.y, anchor.x, anchor.y);
        if (distance > radius) {
          this.setMessage(
            `${option.node.label}: ${Math.round(distance)}m ${this.formatDirection(
              player.body.x,
              player.body.y,
              anchor.x,
              anchor.y,
            )}`,
          );
          this.markHudDirty();
          return;
        }
        this.selectMapRouteChoice(choice);
      });

      return choice;
    });

    this.markHudDirty();
  }

  private showMapInsightChoice(rewardKind: EncounterRewardKind, options: MartialInsightConfig[]) {
    const anchors = this.createInsightChoiceAnchors(options.length);
    this.setResting(false);
    this.selectingMapInsight = false;
    this.lastInsightHint = "";
    const echoLabel = this.getHighRiskInsightEchoLabel();
    const hybridHints = this.getHybridHintLabels(rewardKind).slice(0, 2);
    this.setMessage("");

    this.activeMapInsightChoices = options.map((insight, index) => {
      const anchor = anchors[index];
      const match = getSectInsightMatchPreview(this.selectedSectId, insight, rewardKind);
      const badgeLabel = match.labels.length > 0 ? match.labels.join(" / ") : "general insight";
      const hybridHintText = hybridHints.length > 0 ? hybridHints.join("\n") : "";
      const radius = InsightBeaconRadius;

      // 稀有度颜色
      const rarityColors = {
        common: 0x8a6d2e,
        uncommon: 0x5aa897,
        rare: 0xf0a66a,
      };
      const baseColor =
        match.sectMatched && match.routeMatched
          ? 0xd8bd83
          : match.sectMatched
            ? 0x5aa897
            : match.routeMatched
              ? 0x7d8ed8
              : rarityColors[insight.rarity];

      // 稀有顿悟使用更强的视觉效果
      const color = insight.rarity === "rare" ? rarityColors.rare : baseColor;
      const beamAlpha = insight.rarity === "rare" ? 0.08 : 0.05;
      const haloAlpha = insight.rarity === "rare" ? 0.05 : 0.032;
      const ringAlpha = insight.rarity === "rare" ? 0.12 : 0.08;
      const ringStrokeAlpha = insight.rarity === "rare" ? 0.9 : 0.78;
      const coreAlpha = insight.rarity === "rare" ? 1.0 : 0.88;

      const beam = this.s.add
        .rectangle(anchor.x, anchor.y - 32, 30, 420, color, beamAlpha)
        .setOrigin(0.5, 1)
        .setDepth(24);
      const halo = this.s.add
        .circle(anchor.x, anchor.y, radius + 46, color, haloAlpha)
        .setStrokeStyle(2, color, 0.2)
        .setDepth(25);
      const ring = this.s.add
        .circle(anchor.x, anchor.y, radius, color, ringAlpha)
        .setStrokeStyle(insight.rarity === "rare" ? 4 : 3, color, ringStrokeAlpha)
        .setDepth(28);
      const core = this.s.add.circle(anchor.x, anchor.y, 16, color, coreAlpha).setDepth(29);

      // 稀有度标签
      const rarityLabel = insight.rarity === "rare" ? "【稀有】" : insight.rarity === "uncommon" ? "【罕见】" : "";
      const labelText = rarityLabel ? `${rarityLabel}${insight.label}` : insight.label;
      const labelColor = insight.rarity === "rare" ? "#ffd89a" : "#f2e8d2";

      const label = this.s.add
        .text(anchor.x, anchor.y - 88, labelText, {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "23px",
          color: labelColor,
          stroke: "#1a1714",
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(30);
      const guide = this.s.add
        .text(anchor.x, anchor.y - 130, "", {
          fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
          fontSize: "14px",
          color: "#f7e8bd",
          stroke: "#1a1714",
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(30);
      const detail = this.s.add
        .text(
          anchor.x,
          anchor.y + 84,
          `${EncounterRewardLabels[rewardKind]} / ${badgeLabel}\n${anchor.label}${echoLabel ? `\n${echoLabel}` : ""}${
            hybridHintText ? `\n${hybridHintText}` : ""
          }`,
          {
            fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
            fontSize: "12px",
            color: "#f2e8d2",
            align: "center",
            stroke: "#1a1714",
            strokeThickness: 4,
            wordWrap: { width: 170 },
          },
        )
        .setOrigin(0.5)
        .setDepth(30);
      const hit = this.s.add.rectangle(anchor.x, anchor.y, radius * 2, radius * 2, 0x000000, 0).setDepth(31);
      const choice: ActiveMapInsightChoice = {
        insight,
        rewardKind,
        anchor,
        radius,
        color,
        beam,
        halo,
        ring,
        core,
        label,
        guide,
        detail,
        hit,
        objects: [beam, halo, ring, core, label, guide, detail, hit],
      };

      hit.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
        const player = this.getPlayer();
        const distance = Phaser.Math.Distance.Between(player.body.x, player.body.y, anchor.x, anchor.y);
        if (distance > radius) {
          this.setMessage(
            `${insight.label}: ${Math.round(distance)}m ${this.formatDirection(
              player.body.x,
              player.body.y,
              anchor.x,
              anchor.y,
            )}`,
          );
          this.markHudDirty();
          return;
        }
        this.selectMapInsightChoice(choice);
      });

      return choice;
    });

    this.markHudDirty();
  }

  private selectMapRouteChoice(choice: ActiveMapRouteChoice) {
    if (this.selectingMapRoute) return;
    this.selectingMapRoute = true;
    const progress = getRunProgress(this.runState, this.currentRouteLabel);
    this.selectRouteOption(choice.option, progress, choice.anchor);
  }

  private selectMapInsightChoice(choice: ActiveMapInsightChoice) {
    if (this.selectingMapInsight) return;
    this.selectingMapInsight = true;
    const player = this.getPlayer();

    player.applyMartialInsight(choice.insight.id);
    this.onMartialInsightApplied(choice.insight.id);
    this.vfx.showCounterText(player.body.x, player.body.y, choice.insight.label);
    audio.play("counter", this.soundAt(player.body.x));
    this.clearMapInsightChoices();
    this.setResting(false);
    this.setMessage("");
    this.markHudDirty();
    this.spawnNextWave();
  }

  private selectRouteOption(option: RouteOption, progress: RunProgress, anchor?: MapRouteAnchor) {
    const player = this.getPlayer();
    const selectedRouteLabel = this.formatCurrentRouteLabel(
      option.node.id,
      option.node.label,
      this.runState.selectedNodeIds.length,
    );
    this.runDiagnostics = recordRouteSelected(this.runDiagnostics, {
      encounterIndex: this.runState.encounterIndex,
      stageLabel: progress.stageLabel,
      nodeId: option.node.id,
      routeLabel: selectedRouteLabel,
      rewardKind: option.node.rewardKind,
      nightTideLabel: this.currentNightTide.label,
      selectedAtMs: this.s.time.now,
    });
    this.recordRouteWager(option);
    this.clearMapRouteChoices();
    this.runState = selectRouteNode(this.runState, option.node.id);
    this.currentRouteLabel = selectedRouteLabel;
    this.currentRouteOpportunities = this.createRouteOpportunityContext(option.node, anchor);
    this.setResting(false);
    this.spawnRouteEncounter(option.node, anchor);
    this.vfx.showCounterText(player.body.x, player.body.y, option.node.label);
    audio.play("ui-confirm", this.soundAt(player.body.x, 0.8));
  }

  private recordRouteWager(option: RouteOption) {
    const preview = getRouteRiskRewardPreview(
      option.node,
      this.selectedSectId,
      this.runState.encounterIndex,
      this.runState.selectedNodeIds,
      this.getRouteEncounterSeed(option.node.id),
    );
    const record = createRouteWagerRecord({
      encounterIndex: this.runState.encounterIndex,
      routeLabel: this.formatCurrentRouteLabel(option.node.id, option.node.label, this.runState.selectedNodeIds.length),
      wager: preview.wager,
    });

    this.currentRouteWagerKey = record?.key ?? null;
    if (!record) return;

    this.routeWagerRecords = [...this.routeWagerRecords.filter((existing) => existing.key !== record.key), record];
  }

  private fulfillCurrentRouteWager(flags: RouteWagerFulfillmentFlags) {
    if (!this.currentRouteWagerKey) return;

    this.routeWagerRecords = this.routeWagerRecords.map((record) =>
      record.key === this.currentRouteWagerKey ? fulfillRouteWagerRecord(record, flags) : record,
    );
  }

  private getCurrentRouteWagerRecord(): RouteWagerRecord | null {
    return this.routeWagerRecords.find((record) => record.key === this.currentRouteWagerKey) ?? null;
  }

  private getRouteWagerSettlementLabels(): string[] {
    return this.routeWagerRecords.map(formatRouteWagerSettlementLabel);
  }

  triggerNightlordFromCircle(phaseId: string): boolean {
    if (phaseId !== "nightlord" && phaseId !== "lastLight") return false;
    return this.startNightlordFromObjective("circle");
  }

  private showNightlordObjective() {
    if (this.nightlordCombatStarted || this.activeNightlordObjective) return;

    const anchor = this.getNightlordObjectiveAnchor();
    const radius = 136;
    const nightlord = getNightlordConfig(this.selectedNightlordId);
    const color = nightlord.sealColor;
    this.wave = NightlordWaveNumber;
    this.currentRouteLabel = "终战";
    this.currentNightTide = getNightTidePressure(this.runState.encounterIndex, true);
    this.setResting(false);
    const echoLabel = this.getHighRiskNightlordEchoLabel();
    const rewritePanel = this.getNightlordSealRewritePreviewPanel();
    const rewriteHighlights = this.formatNightlordSealRewriteHighlights(rewritePanel.highlightLabels);
    const rewriteMessage = rewritePanel.summaryLabel
      ? ` / ${rewritePanel.summaryLabel}${rewriteHighlights ? ` ${rewriteHighlights}` : ""}`
      : "";
    this.setMessage(
      echoLabel
        ? `${nightlord.label}: reach the boss POI or survive the closing circle${rewriteMessage} / ${echoLabel}`
        : `${nightlord.label}: reach the boss POI or survive the closing circle${rewriteMessage}`,
    );

    const beam = this.s.add
      .rectangle(anchor.x, anchor.y - 40, 42, 540, color, 0.1)
      .setOrigin(0.5, 1)
      .setDepth(24);
    const halo = this.s.add
      .circle(anchor.x, anchor.y, radius + 62, color, 0.07)
      .setStrokeStyle(3, color, 0.34)
      .setDepth(25);
    const ring = this.s.add.circle(anchor.x, anchor.y, radius, color, 0.1).setStrokeStyle(5, color, 0.82).setDepth(32);
    const core = this.s.add.circle(anchor.x, anchor.y, 22, color, 0.88).setDepth(33);
    const label = this.s.add
      .text(anchor.x, anchor.y - 108, nightlord.label, {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "26px",
        color: "#f2e8d2",
        stroke: "#1a1714",
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(34);
    const guide = this.s.add
      .text(anchor.x, anchor.y - 150, "", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "14px",
        color: "#f7e8bd",
        stroke: "#1a1714",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(34);
    const detail = this.s.add
      .text(
        anchor.x,
        anchor.y + 104,
        `${anchor.label}\n${rewritePanel.summaryLabel}${rewriteHighlights ? `\n${rewriteHighlights}` : ""}\nEnter to call ${nightlord.label}${echoLabel ? `\n${echoLabel}` : ""}`,
        {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "12px",
          color: "#f2e8d2",
          align: "center",
          stroke: "#1a1714",
          strokeThickness: 4,
          wordWrap: { width: 230 },
        },
      )
      .setOrigin(0.5)
      .setDepth(34);
    const hit = this.s.add.rectangle(anchor.x, anchor.y, radius * 2, radius * 2, 0x000000, 0).setDepth(35);
    this.activeNightlordObjective = {
      anchor,
      radius,
      color,
      beam,
      halo,
      ring,
      core,
      label,
      guide,
      detail,
      hit,
      objects: [beam, halo, ring, core, label, guide, detail, hit],
    };

    hit.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      const player = this.getPlayer();
      const distance = Phaser.Math.Distance.Between(player.body.x, player.body.y, anchor.x, anchor.y);
      if (distance > radius) {
        this.setMessage(
          `Nightlord seal: ${Math.round(distance)}m ${this.formatDirection(
            player.body.x,
            player.body.y,
            anchor.x,
            anchor.y,
          )}`,
        );
        this.markHudDirty();
        return;
      }
      this.startNightlordFromObjective("poi");
    });

    this.markHudDirty();
  }

  private startNightlordFromObjective(trigger: "poi" | "circle"): boolean {
    if (this.nightlordCombatStarted || this.runState.phase !== "nightlord") return false;

    const anchor = this.activeNightlordObjective?.anchor ?? this.getNightlordObjectiveAnchor();
    this.clearMapRouteChoices();
    this.clearMapInsightChoices();
    this.clearNightlordObjective();
    this.spawnNightlordWave(anchor, trigger);
    return true;
  }

  private spawnRouteEncounter(node: EncounterNodeConfig, anchor?: MapRouteAnchor) {
    const progress = getRunProgress(this.runState, node.label);
    this.wave = progress.waveNumber;
    const combatProfile = getEncounterCombatProfile(
      node.id,
      this.runState.encounterIndex,
      this.getRouteEncounterSeed(node.id, this.runState.selectedNodeIds.length - 1),
    );
    this.currentRouteLabel = this.formatCurrentRouteLabel(
      node.id,
      node.label,
      this.runState.selectedNodeIds.length - 1,
    );
    this.currentRouteAnchor = anchor ?? null;
    this.currentNightTide = getNightTidePressure(this.runState.encounterIndex);
    this.runDiagnostics = recordRouteStarted(this.runDiagnostics, this.runState.encounterIndex, this.s.time.now);
    const mutationLabel =
      this.currentRouteOpportunities?.mapMutationId && this.activeMapMutation
        ? ` · ${this.activeMapMutation.config.label}`
        : "";
    const variantLabel = combatProfile.variantId === "standard" ? "" : ` · ${combatProfile.variantLabel}`;
    this.setMessage(
      `${progress.stageLabel} · ${node.label}${variantLabel} · ${this.currentNightTide.label}${mutationLabel}`,
    );
    this.markHudDirty();
    audio.play("wave-start", this.soundAt(this.getPlayer().body.x));
    this.createRouteOpportunityPoints(node, anchor);

    const player = this.getPlayer();
    const origin = { x: player.body.x, y: player.body.y };
    const focus = anchor ?? { x: 0, y: 0 };
    const rawSpawns = this.getEncounterSpawnsWithWorldPressure(node);
    const encounterSpawns = this.scaleSpawnsForPlayerCount(rawSpawns);
    loadEnemyAnimatedArt(
      this.s,
      encounterSpawns.map(([kind]) => kind),
    );
    for (const [kind, x, y] of createLocalEncounterSpawns(encounterSpawns, origin, focus, {
      isPointWalkable: this.isPointWalkable,
    })) {
      this.spawnEnemy(kind, x, y);
    }

    this.s.time.delayedCall(900, () => {
      this.setMessage("");
    });
  }

  private spawnNightlordWave(
    anchor: MapRouteAnchor = this.getNightlordObjectiveAnchor(),
    trigger: "poi" | "circle" = "poi",
  ) {
    if (this.nightlordCombatStarted) return;

    this.nightlordCombatStarted = true;
    this.runState = startNightlord(this.runState);
    this.wave = NightlordWaveNumber;
    this.currentRouteLabel = "终战";
    this.currentNightTide = getNightTidePressure(this.runState.encounterIndex, true);
    this.runDiagnostics = recordNightlordStarted(this.runDiagnostics, this.s.time.now);
    this.setResting(false);
    const nightlord = getNightlordConfig(this.selectedNightlordId);
    const openingMessage =
      trigger === "circle"
        ? `${nightlord.label} circle collapses at ${anchor.label} / ${this.currentNightTide.label}`
        : `${nightlord.label} called at ${anchor.label} / ${this.currentNightTide.label}`;
    this.setMessage(openingMessage);
    this.markHudDirty();
    audio.play("wave-start", this.soundAt(this.getPlayer().body.x));

    const baseX = anchor.x;
    const baseY = anchor.y;
    const openingEcho = this.getNightlordOpeningEchoRuntime();
    const nightlordSpawns = this.getNightlordSpawnsForCurrentRun();
    loadEnemyAnimatedArt(
      this.s,
      nightlordSpawns.map(([kind]) => kind),
    );
    for (const [kind, x, y] of nightlordSpawns) {
      const enemy = this.spawnEnemy(kind, baseX + x, baseY + y);
      if (enemy.isBoss) {
        this.applyNightlordBossVisual(enemy, nightlord);
      }
    }

    if (openingEcho.labels.length > 0) {
      const routeEcho = openingEcho.labels.join(" / ");
      this.s.time.delayedCall(620, () => {
        if (this.runDiagnostics.outcome) return;
        this.setMessage(`夜封回响: ${routeEcho}`);
        this.setMessage(openingEcho.message);
        this.markHudDirty();
        this.vfx.showStatusText(baseX, baseY - 112, "夜封回响", "#f3dfab");
      });
    }

    this.s.time.delayedCall(3000, () => {
      if (this.runDiagnostics.outcome) return;
      const currentMessage = this.getMessage();
      if (currentMessage === openingMessage || currentMessage === openingEcho.message) {
        this.setMessage("");
        this.markHudDirty();
      }
    });
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number): Enemy {
    loadEnemyAnimatedArt(this.s, [kind]);
    const enemy = new Enemy(this.s, kind, x, y);
    this.applyCurrentNightTideToEnemy(enemy);
    enemy.nextAttackAt = this.s.time.now + this.getEnemyAttackDelay(600, 1600, enemy.isBoss);
    this.enemyGroup.add(enemy.body);
    this.enemies.push(enemy);
    return enemy;
  }

  private applyNightlordBossVisual(enemy: Enemy, nightlord: ReturnType<typeof getNightlordConfig>) {
    enemy.applyEliteTuning({
      scaleMultiplier: nightlord.bossScaleMultiplier,
      tint: nightlord.bossTint,
    });
    this.vfx.showStatusText(enemy.body.x, enemy.body.y - 72, nightlord.label, "#f3dfab");
  }

  private createRouteOpportunityPoints(node: EncounterNodeConfig, routeAnchor?: MapRouteAnchor) {
    this.clearRouteOpportunityPoints();
    this.claimedRouteOpportunityPointIds.clear();
    this.routeOpportunityPointLayerActive = Boolean(routeAnchor);
    if (!routeAnchor) return;

    const opportunities = this.currentRouteOpportunities ?? this.createRouteOpportunityContext(node, routeAnchor);
    const pointSpecs: Array<{
      id: string;
      kind: RouteOpportunityPointKind;
      typeLabel: string;
      label: string;
      summaryLabel: string;
      detailLabel: string;
      costLabel: string;
      rewardEffect: OpportunityRewardEffect;
      ambushCount: RouteOpportunityAmbushCount;
      color: number;
      expiresAtMs: number | null;
    }> = [
      {
        id: "poiService",
        kind: "poiService",
        typeLabel: opportunities.poiService.eventTypeLabel,
        label: opportunities.poiService.label,
        summaryLabel: `${opportunities.poiService.eventTypeLabel}: ${opportunities.poiService.summaryLabel}`,
        detailLabel: `${opportunities.poiService.costLabel} / ${opportunities.poiService.worldHintLabel} / ${formatOpportunityRewardEffect(
          opportunities.poiService.effect,
        )}`,
        costLabel: opportunities.poiService.costLabel,
        rewardEffect: opportunities.poiService.effect,
        ambushCount: opportunities.poiService.ambushCount,
        color: opportunities.poiService.color,
        expiresAtMs: null,
      },
    ];
    const eventChain = opportunities.eventChain;
    if (eventChain) {
      pointSpecs.push({
        id: `routeEventChain-${eventChain.chainId}`,
        kind: "routeEventChain",
        typeLabel: eventChain.chainLabel,
        label: eventChain.opportunityLabel,
        summaryLabel: eventChain.summaryLabel,
        detailLabel: `${eventChain.progressLabel} / ${eventChain.detailLabel}`,
        costLabel: eventChain.costLabel,
        rewardEffect: eventChain.rewardEffect,
        ambushCount: eventChain.ambushCount,
        color: eventChain.color,
        expiresAtMs: this.s.time.now + eventChain.expiresInMs,
      });
    }
    const miniObjective = opportunities.miniObjective;
    pointSpecs.push({
      id: miniObjective.id,
      kind: "routeObjective",
      typeLabel: miniObjective.typeLabel,
      label: miniObjective.label,
      summaryLabel: miniObjective.summaryLabel,
      detailLabel: miniObjective.detailLabel,
      costLabel: miniObjective.costLabel,
      rewardEffect: miniObjective.rewardEffect,
      ambushCount: miniObjective.ambushCount,
      color: miniObjective.color,
      expiresAtMs: this.s.time.now + miniObjective.expiresInMs,
    });

    if (opportunities.tideEdgeOpportunity) {
      pointSpecs.push({
        id: "tideEdge",
        kind: "tideEdge",
        typeLabel: "雾圈贪取",
        label: opportunities.tideEdgeOpportunity.label,
        summaryLabel: TideEdgeRewardSourceLabel,
        detailLabel: `${opportunities.tideEdgeOpportunity.detailLabel} / ${TideEdgeRewardSourceLabel}`,
        costLabel: `代价: 夜雾风险 / 伏击 +${opportunities.tideEdgeOpportunity.riskLevel >= 3 ? 3 : 1}`,
        rewardEffect: getTideEdgeOpportunityRewardEffect(opportunities.tideEdgeOpportunity),
        ambushCount: opportunities.tideEdgeOpportunity.riskLevel >= 3 ? 3 : 1,
        color: 0xb94a3d,
        expiresAtMs: this.s.time.now + (opportunities.tideEdgeOpportunity.riskLevel >= 3 ? 34_000 : 42_000),
      });
    }

    if (opportunities.mapMutationId && this.activeMapMutation) {
      pointSpecs.push({
        id: "mapMutation",
        kind: "mapMutation",
        typeLabel: "地图异变",
        label: this.activeMapMutation.config.label,
        summaryLabel: MapMutationRewardSourceLabel,
        detailLabel: `${this.activeMapMutation.config.description} / ${MapMutationRewardSourceLabel}`,
        costLabel: "代价: 路线压力",
        rewardEffect: this.activeMapMutation.config.rewardEffect,
        ambushCount: 0,
        color: 0x8a6d2e,
        expiresAtMs: this.s.time.now + 48_000,
      });
    }

    for (const spec of opportunities.pressurePlan.specs) {
      pointSpecs.push({
        id: `routePressure-${spec.id}`,
        kind: "routePressure",
        typeLabel: spec.typeLabel,
        label: spec.label,
        summaryLabel: spec.summaryLabel,
        detailLabel: `${spec.typeLabel} / ${spec.detailLabel} / ${spec.costLabel}`,
        costLabel: spec.costLabel,
        rewardEffect: spec.rewardEffect,
        ambushCount: spec.ambushCount,
        color: spec.color,
        expiresAtMs: this.s.time.now + spec.expiresInMs,
      });
    }

    this.activeRouteOpportunityPoints = pointSpecs.map((spec, index) =>
      this.createRouteOpportunityPoint({
        ...spec,
        node,
        anchor: this.createRouteOpportunityAnchor(routeAnchor, index, spec.kind),
      }),
    );
  }

  private createRouteOpportunityPoint(options: {
    node: EncounterNodeConfig;
    id: string;
    kind: RouteOpportunityPointKind;
    typeLabel: string;
    label: string;
    summaryLabel: string;
    detailLabel: string;
    costLabel: string;
    rewardEffect: OpportunityRewardEffect;
    ambushCount: RouteOpportunityAmbushCount;
    color: number;
    expiresAtMs: number | null;
    anchor: MapRouteAnchor;
  }): ActiveRouteOpportunityPoint {
    const radius =
      options.kind === "tideEdge" ||
      options.kind === "routePressure" ||
      options.kind === "routeObjective" ||
      options.kind === "routeEventChain"
        ? 82
        : 72;
    const beam = this.s.add
      .rectangle(options.anchor.x, options.anchor.y - 26, 28, 300, options.color, 0.08)
      .setOrigin(0.5, 1)
      .setDepth(24);
    const halo = this.s.add
      .circle(options.anchor.x, options.anchor.y, radius + 38, options.color, 0.05)
      .setStrokeStyle(2, options.color, 0.22)
      .setDepth(25);
    const ring = this.s.add
      .circle(options.anchor.x, options.anchor.y, radius, options.color, 0.08)
      .setStrokeStyle(3, options.color, 0.72)
      .setDepth(28);
    const core = this.s.add.circle(options.anchor.x, options.anchor.y, 15, options.color, 0.86).setDepth(29);
    const labelText = this.s.add
      .text(options.anchor.x, options.anchor.y - 76, options.label, {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "20px",
        color: "#f2e8d2",
        stroke: "#1a1714",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(30);
    const detailText = this.s.add
      .text(
        options.anchor.x,
        options.anchor.y + 72,
        `${options.node.label} · ${options.typeLabel} · ${options.detailLabel}`,
        {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "11px",
          color: "#f2e8d2",
          align: "center",
          stroke: "#1a1714",
          strokeThickness: 4,
          wordWrap: { width: 190 },
        },
      )
      .setOrigin(0.5)
      .setDepth(30);
    const timerText = this.s.add
      .text(options.anchor.x, options.anchor.y - 106, "", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "12px",
        color: "#f7e8bd",
        stroke: "#1a1714",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(31);
    const hit = this.s.add
      .rectangle(options.anchor.x, options.anchor.y, radius * 2, radius * 2, 0x000000, 0)
      .setDepth(32);
    const point: ActiveRouteOpportunityPoint = {
      id: `${options.node.id}:${options.id}:${this.runState.encounterIndex}`,
      kind: options.kind,
      typeLabel: options.typeLabel,
      label: options.label,
      summaryLabel: options.summaryLabel,
      detailLabel: options.detailLabel,
      costLabel: options.costLabel,
      rewardEffect: options.rewardEffect,
      ambushCount: options.ambushCount,
      expiresAtMs: options.expiresAtMs,
      radius,
      color: options.color,
      anchor: options.anchor,
      beam,
      halo,
      ring,
      core,
      labelText,
      detailText,
      timerText,
      hit,
      objects: [beam, halo, ring, core, labelText, detailText, timerText, hit],
    };

    hit.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      const player = this.getPlayer();
      const distance = Phaser.Math.Distance.Between(player.body.x, player.body.y, point.anchor.x, point.anchor.y);
      if (distance > point.radius) {
        this.setMessage(
          `${point.label}: ${Math.round(distance)}m ${this.formatDirection(
            player.body.x,
            player.body.y,
            point.anchor.x,
            point.anchor.y,
          )}`,
        );
        this.markHudDirty();
        return;
      }
      this.claimRouteOpportunityPoint(point);
    });

    return point;
  }

  private createRouteOpportunityAnchor(
    routeAnchor: MapRouteAnchor,
    index: number,
    kind: RouteOpportunityPointKind,
  ): MapRouteAnchor {
    const spread = kind === "routeEventChain" ? 300 : kind === "tideEdge" || kind === "routePressure" ? 220 : 150;
    const baseAngle = kind === "routeEventChain" ? -Math.PI * 0.78 : -Math.PI / 2 + (index - 1) * 0.86;
    for (let attempt = 0; attempt < 8; attempt++) {
      const angle = baseAngle + attempt * 0.55;
      const distance = spread + attempt * 22;
      const x = Phaser.Math.Clamp(
        routeAnchor.x + Math.cos(angle) * distance,
        ArenaConfig.x,
        ArenaConfig.x + ArenaConfig.width,
      );
      const y = Phaser.Math.Clamp(
        routeAnchor.y + Math.sin(angle) * distance,
        ArenaConfig.y,
        ArenaConfig.y + ArenaConfig.height,
      );
      if (this.isPointWalkable(x, y)) {
        return {
          id: `${routeAnchor.id}_${kind}`,
          label: `${routeAnchor.label} ${kind}`,
          x,
          y,
        };
      }
    }

    return {
      id: `${routeAnchor.id}_${kind}`,
      label: `${routeAnchor.label} ${kind}`,
      x: routeAnchor.x,
      y: routeAnchor.y,
    };
  }

  private spawnRouteOpportunityAmbush(point: ActiveRouteOpportunityPoint) {
    const nodeId = this.runState.currentNodeId;
    const node = nodeId ? EncounterNodes[nodeId] : null;
    const theme = node?.enemyTheme.length ? node.enemyTheme : (["raider", "assassin"] as const);
    const count = point.ambushCount;
    if (count <= 0) return;
    const eliteSquad = point.kind === "routeObjective";
    for (let index = 0; index < count; index++) {
      const angle = Math.PI * 0.65 + index * Math.PI * 0.7;
      const kind = eliteSquad
        ? this.getRouteObjectiveEliteKind(theme, index)
        : theme[this.positiveModulo(this.runState.seed + this.runState.encounterIndex + index, theme.length)];
      const enemy = this.spawnEnemy(
        kind,
        point.anchor.x + Math.cos(angle) * 118,
        point.anchor.y + Math.sin(angle) * 118,
      );
      if (eliteSquad) {
        enemy.applyEliteTuning({
          healthMultiplier: index === 0 ? 1.16 : 1.08,
          poiseMultiplier: index === 0 ? 1.18 : 1.1,
          scaleMultiplier: index === 0 ? 1.08 : 1.04,
          tint: 0xf0a66a,
          statusLabel: index === 0 ? "目标" : "精锐",
        });
        this.vfx.showStatusText(enemy.body.x, enemy.body.y - 44, index === 0 ? "小目标" : "精英小队", "#f3dfab");
      }
    }
  }

  private getRouteObjectiveEliteKind(theme: readonly EnemyKind[], index: number): EnemyKind {
    const preferred = theme.filter((kind) => RouteObjectiveEliteKinds.has(kind));
    const pool = preferred.length > 0 ? preferred : theme;
    return pool[this.positiveModulo(this.runState.seed + this.runState.encounterIndex * 5 + index * 3, pool.length)];
  }

  private positiveModulo(value: number, divisor: number): number {
    return ((value % divisor) + divisor) % divisor;
  }

  private removeRouteOpportunityPoint(point: ActiveRouteOpportunityPoint) {
    for (const object of point.objects) {
      object.destroy();
    }
    this.activeRouteOpportunityPoints = this.activeRouteOpportunityPoints.filter((entry) => entry !== point);
    this.markHudDirty();
  }

  private createRouteChoiceAnchors(count: number): MapRouteAnchor[] {
    const isFirstRoute = this.runState.selectedNodeIds.length === 0;
    const distance = isFirstRoute ? FirstRouteBeaconDistance : LaterRouteBeaconDistance;
    return createLocalChoiceAnchors({
      count,
      player: this.getPlayerPlacementPoint(),
      landmarks: this.routeAnchors,
      bounds: this.getWorldBounds(),
      distance,
      idPrefix: `route_choice_${this.runState.encounterIndex + 1}`,
      labelPrefix: "Route Marker",
      isPointWalkable: this.isPointWalkable,
      minimumDistanceScale: isFirstRoute ? 0.82 : 0.72,
      travelDistanceRange: isFirstRoute
        ? { min: FirstRouteBeaconMinTravelDistance, max: FirstRouteBeaconMaxTravelDistance }
        : undefined,
    }).map(this.toRouteAnchor);
  }

  private createInsightChoiceAnchors(count: number): MapRouteAnchor[] {
    return createLocalChoiceAnchors({
      count,
      player: this.getPlayerPlacementPoint(),
      landmarks: this.routeAnchors,
      bounds: this.getWorldBounds(),
      distance: InsightBeaconDistance,
      idPrefix: `insight_choice_${this.runState.encounterIndex + 1}`,
      labelPrefix: "Insight Marker",
      spreadRadians: Math.PI / 5.5,
      isPointWalkable: this.isPointWalkable,
    }).map(this.toRouteAnchor);
  }

  private getPlayerPlacementPoint(): MapPlacementPoint {
    const player = this.getPlayer();
    return {
      id: "player",
      label: "Player",
      x: player.body.x,
      y: player.body.y,
    };
  }

  private getWorldBounds(): MapPlacementBounds | undefined {
    return {
      x: ArenaConfig.x,
      y: ArenaConfig.y,
      width: ArenaConfig.width,
      height: ArenaConfig.height,
    };
  }

  private toRouteAnchor(point: MapPlacementPoint): MapRouteAnchor {
    return {
      id: point.id ?? "route_anchor",
      label: point.label ?? "Route Marker",
      x: point.x,
      y: point.y,
    };
  }

  private getRouteOptionsWithWorldOpportunities(options: RouteOption[]): RouteOption[] {
    const mutation = this.activeMapMutation;
    if (!mutation || this.runState.selectedNodeIds.includes(mutation.targetNodeId)) return options;
    if (options.some((option) => option.node.id === mutation.targetNodeId)) return options;

    const watch = options[0]?.watch;
    if (!watch || options.length === 0) return options;
    const node = EncounterNodes[mutation.targetNodeId];
    const next = [...options];
    next[next.length - 1] = {
      node,
      watch,
      rewardLabel: EncounterRewardLabels[node.rewardKind],
      riskLabel: this.getEncounterRiskLabel(node.risk),
    };
    return next;
  }

  private preloadRouteOptionEnemyArt(options: readonly RouteOption[]) {
    loadEnemyAnimatedArt(
      this.s,
      options.flatMap((option) => this.getEncounterSpawnsWithWorldPressure(option.node).map(([kind]) => kind)),
    );
  }

  private createRouteOpportunityContext(
    node: EncounterNodeConfig,
    anchor?: Pick<MapRouteAnchor, "x" | "y" | "label">,
    routeDepth = this.runState.selectedNodeIds.length,
  ): RouteOpportunityContext {
    const mapMutationLabel = getMapMutationRouteLabel(this.activeMapMutation, node.id);
    const biomeIdentity = getEncounterBiomeIdentity(node.id);
    const eventChain =
      this.runState.currentNodeId === node.id
        ? getActiveRouteEventChainStep({
            selectedNodeIds: this.runState.selectedNodeIds,
            currentNodeId: this.runState.currentNodeId,
          })
        : getRouteEventChainPreview(this.runState.selectedNodeIds, node.id);
    const tideEdgeOpportunity = anchor ? getTideEdgeOpportunity(node, anchor, this.lastSafeZoneSnapshot) : null;
    const mapMutationId =
      this.activeMapMutation && this.activeMapMutation.targetNodeId === node.id
        ? this.activeMapMutation.config.id
        : null;
    const player = this.getPlayer();
    const healthRatio = player.maxHealth > 0 ? player.health / player.maxHealth : 1;
    const normalizedRouteDepth = Math.max(1, routeDepth);
    const hasUpgradeableRandomSkill = this.getRunEventUpgradeableSkillId() !== null;
    const miniObjective = createRouteMiniObjectiveSpec({
      node,
      encounterIndex: this.runState.encounterIndex,
      routeDepth: normalizedRouteDepth,
      seed: this.runState.seed,
      hasUpgradeableRandomSkill,
    });
    const pressurePlan = createRoutePressurePlan({
      node,
      encounterIndex: this.runState.encounterIndex,
      routeDepth: normalizedRouteDepth,
      seed: this.runState.seed,
      healthRatio,
      hasUpgradeableRandomSkill,
      hasTideEdgeOpportunity: Boolean(tideEdgeOpportunity),
      hasMapMutation: Boolean(mapMutationId),
    });

    return {
      biomeIdentity,
      eventChain,
      poiService: getPoiService(node.id),
      miniObjective,
      tideEdgeOpportunity,
      mapMutationId,
      mapMutationLabel,
      pressurePlan,
    };
  }

  private getRouteCompositionPreview(
    node: EncounterNodeConfig,
    routeDepth = this.runState.selectedNodeIds.length,
  ): {
    compositionLabel: string;
    familyPreviewLabel: string;
    eliteVariantLabels: readonly string[];
    counterplayLabel: string;
    detailLabel: string;
  } {
    const profile = getEncounterCombatProfile(
      node.id,
      this.runState.encounterIndex,
      this.getRouteEncounterSeed(node.id, routeDepth),
    );
    const eliteText =
      profile.eliteVariantLabels.length > 0 ? ` / elite: ${profile.eliteVariantLabels.slice(0, 2).join(", ")}` : "";
    return {
      compositionLabel: profile.compositionLabel,
      familyPreviewLabel: profile.primaryFamilyLabel,
      eliteVariantLabels: profile.eliteVariantLabels,
      counterplayLabel: profile.compositionCounterplayLabel,
      detailLabel: `${profile.compositionLabel}: ${profile.primaryFamilyLabel}${eliteText} / ${profile.compositionCounterplayLabel}`,
    };
  }

  private formatRouteOpportunityBadge(base: string, opportunities: RouteOpportunityContext): string {
    const miniObjectiveBadge = "小目标";
    const badgeBase = opportunities.tideEdgeOpportunity
      ? opportunities.tideEdgeOpportunity.routeBadgeLabel
      : opportunities.mapMutationId && this.activeMapMutation
        ? this.activeMapMutation.config.routeBadgeLabel
        : opportunities.eventChain
          ? opportunities.eventChain.chainShortLabel
          : opportunities.pressurePlan.opportunityCount > 0
            ? opportunities.pressurePlan.badgeLabel
            : base;
    return badgeBase ? `${badgeBase}+${miniObjectiveBadge}` : miniObjectiveBadge;
  }

  private formatRouteOpportunitySummary(base: string, opportunities: RouteOpportunityContext): string {
    const parts = [base];
    if (opportunities.biomeIdentity) parts.push(opportunities.biomeIdentity.routeLabel);
    if (opportunities.eventChain) parts.push(opportunities.eventChain.summaryLabel);
    parts.push(
      `${opportunities.miniObjective.typeLabel}: ${opportunities.miniObjective.label} / 精英小队+${opportunities.miniObjective.ambushCount}`,
    );
    if (opportunities.tideEdgeOpportunity) parts.push(opportunities.tideEdgeOpportunity.label);
    if (opportunities.mapMutationLabel && this.activeMapMutation) parts.push(this.activeMapMutation.config.label);
    if (opportunities.pressurePlan.summaryLabel) parts.push(opportunities.pressurePlan.summaryLabel);
    parts.push(`${opportunities.poiService.routeBadgeLabel}: ${opportunities.poiService.costLabel}`);
    return parts.join(" · ");
  }

  private formatRouteOpportunityDetail(opportunities: RouteOpportunityContext, base = ""): string {
    const parts: string[] = [];
    if (base) parts.push(base);
    if (opportunities.biomeIdentity) {
      parts.push(getEncounterBiomeIdentityDetailLine(opportunities.biomeIdentity.nodeId));
      parts.push(opportunities.biomeIdentity.pressureLabel);
    }
    if (opportunities.eventChain) {
      parts.push(`${opportunities.eventChain.progressLabel}: ${opportunities.eventChain.detailLabel}`);
      parts.push(`${opportunities.eventChain.riskLabel} / ${opportunities.eventChain.rewardLabel}`);
    }
    parts.push(
      `${opportunities.miniObjective.typeLabel}: ${opportunities.miniObjective.detailLabel} / ${opportunities.miniObjective.costLabel}`,
    );
    parts.push(
      `${opportunities.poiService.eventTypeLabel}: ${opportunities.poiService.summaryLabel} / ${opportunities.poiService.costLabel}`,
    );
    if (opportunities.pressurePlan.detailLabel) parts.push(opportunities.pressurePlan.detailLabel);
    if (opportunities.tideEdgeOpportunity) parts.push(opportunities.tideEdgeOpportunity.detailLabel);
    if (opportunities.mapMutationLabel) parts.push(opportunities.mapMutationLabel);
    return parts.join(" · ");
  }

  private scaleSpawnsForPlayerCount(spawns: EnemySpawn[]): EnemySpawn[] {
    const playerCount = this.getActivePlayerCount();
    if (playerCount >= 3) return spawns;
    if (spawns.length <= 1) return spawns;
    // 大图标准局需要更高操作密度；单人只轻量裁剪，双人保留完整编队。
    const ratio =
      playerCount >= 2
        ? RunBalance.contentDensity.duoSpawnRetentionRatio
        : RunBalance.contentDensity.soloSpawnRetentionRatio;
    const targetCount = Math.min(spawns.length, Math.max(1, Math.round(spawns.length * ratio)));
    return spawns.slice(0, targetCount);
  }

  private getActivePlayerCount(): number {
    if (this.s.registry.get("multiplayerClient")) {
      const client = this.s.registry.get("multiplayerClient") as { getPlayerCount?: () => number } | undefined;
      return client?.getPlayerCount?.() ?? 1;
    }
    return 1;
  }

  private getEncounterSpawnsWithWorldPressure(node: EncounterNodeConfig): EnemySpawn[] {
    return [
      ...getEncounterSpawns(
        node.id,
        this.runState.encounterIndex,
        this.getRouteEncounterSeed(node.id, Math.max(0, this.runState.selectedNodeIds.length - 1)),
      ),
      ...getMapMutationExtraSpawns(this.activeMapMutation, node.id),
      ...this.getCalamityExtraSpawns(node),
    ];
  }

  private formatCurrentRouteLabel(
    nodeId: EncounterNodeId,
    fallbackLabel: string,
    routeDepth = this.runState.selectedNodeIds.length,
  ): string {
    const profile = getEncounterCombatProfile(
      nodeId,
      this.runState.encounterIndex,
      this.getRouteEncounterSeed(nodeId, routeDepth),
    );
    return profile.variantId === "standard" ? fallbackLabel : `${fallbackLabel}·${profile.variantLabel}`;
  }

  private getRouteEncounterSeed(nodeId: EncounterNodeId, routeDepth = this.runState.selectedNodeIds.length): number {
    return this.runState.seed + this.runState.encounterIndex * 97 + routeDepth * 31 + nodeId.length * 7;
  }

  private getCalamityExtraSpawns(node: EncounterNodeConfig): EnemySpawn[] {
    const affixExtra = getCalamityAffixes(this.currentCalamity.affixIds).reduce(
      (count, affix) => count + (node.risk >= 3 ? (affix.effects.extraHighRiskSpawns ?? 0) : 0),
      0,
    );
    const count = Math.min(3, this.currentCalamity.extraRouteSpawnBudget + affixExtra);
    if (count <= 0) return [];

    const theme = node.enemyTheme.length > 0 ? node.enemyTheme : (["raider"] as const);
    return Array.from({ length: count }, (_, index) => {
      const kind = theme[(this.runState.seed + this.runState.encounterIndex + index) % theme.length];
      const side = index % 2 === 0 ? -1 : 1;
      return [kind, side * (260 + index * 42), 220 + index * 36] as EnemySpawn;
    });
  }

  private getNightlordSpawnsForCurrentRun(): EnemySpawn[] {
    const nightlord = getNightlordConfig(this.selectedNightlordId);
    return [
      [nightlord.bossKind, 0, -220],
      ...getNightlordAddSpawns(this.selectedNightlordId, this.runState.selectedNodeIds),
    ];
  }

  private applyPoiServiceReward(service: PoiServiceConfig) {
    this.applyOpportunityRewardEffect(service.effect, service.label, service.summaryLabel);
  }

  private applyOpportunityRewardEffect(effect: OpportunityRewardEffect, label: string, sourceLabel: string) {
    const player = this.getPlayer();
    let appliedLabel = label;

    switch (effect.kind) {
      case "healPercent":
        player.health = Math.min(player.maxHealth, player.health + player.maxHealth * effect.ratio);
        break;
      case "restoreQiPercent":
        player.qi = Math.min(player.maxQi, player.qi + player.maxQi * effect.ratio);
        break;
      case "item":
        player.pickupItem(effect.itemId, effect.count);
        break;
      case "stat":
        player.applySkillStatReward(effect.statId);
        break;
      case "treasure":
        if (player.addRunTreasure(effect.treasureId)) {
          appliedLabel = getRunTreasureLabel(effect.treasureId);
          this.showRunTreasureRewardFlourish(effect.treasureId);
        } else {
          const conversion =
            getRunTreasureResonanceReward(effect.treasureId, player.runTreasures) ??
            getRunTreasureDistillReward(effect.treasureId);
          player.applySkillStatReward(conversion.statId);
          appliedLabel = conversion.label;
        }
        break;
      case "upgradeRandomSkill": {
        const skillId = this.getRunEventUpgradeableSkillId();
        if (skillId) {
          const level = player.upgradeSkill(skillId);
          appliedLabel = `${SkillConfigs[skillId].label}+${level}`;
        } else {
          player.applySkillStatReward("damage");
          appliedLabel = "\u653b\u52bf";
        }
        break;
      }
    }

    this.runEventRewardLabels.push(`${sourceLabel}: ${label} -> ${formatOpportunityRewardEffect(effect)}`);
    this.vfx.showCounterText(player.body.x, player.body.y, appliedLabel);
    audio.play("ui-confirm", this.soundAt(player.body.x, 0.55));
    this.markHudDirty();
  }

  private getEncounterRiskLabel(risk: EncounterNodeConfig["risk"]): string {
    if (risk <= 1) return "\u4f4e\u5371";
    if (risk >= 3) return "\u6b7b\u5c40";
    return "\u9669\u5730";
  }

  private getNightlordObjectiveAnchor(): MapRouteAnchor {
    const candidates = [...this.routeAnchors].sort((a, b) => {
      const aCentral = /central|courtyard|shrine/i.test(`${a.id} ${a.label}`) ? 0 : 1;
      const bCentral = /central|courtyard|shrine/i.test(`${b.id} ${b.label}`) ? 0 : 1;
      return aCentral - bCentral || Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y);
    });
    const player = this.player;
    if (player) {
      const playerPoint = { x: player.body.x, y: player.body.y };
      const reachable = candidates.find(
        (anchor) =>
          estimateWalkablePathDistance(playerPoint, anchor, {
            bounds: this.getWorldBounds(),
            isPointWalkable: this.isPointWalkable,
          }).reachable,
      );
      if (reachable) return reachable;

      const fallback = createLocalChoiceAnchors({
        count: 1,
        player: this.getPlayerPlacementPoint(),
        center: { x: 0, y: 0 },
        landmarks: this.routeAnchors,
        bounds: this.getWorldBounds(),
        distance: NightlordSealFallbackDistance,
        idPrefix: "nightlord_seal",
        labelPrefix: "夜封阵",
        spreadRadians: Math.PI / 7,
        minimumDistanceScale: 0.72,
        isPointWalkable: this.isPointWalkable,
      })[0];
      if (fallback) return this.toRouteAnchor(fallback);
    }

    const nearestCenter = candidates[0];
    return (
      nearestCenter ?? {
        id: "nightlord_seal",
        label: "夜封阵",
        x: 0,
        y: 0,
      }
    );
  }

  private clearMapRouteChoices() {
    for (const choice of this.activeMapRouteChoices) {
      for (const object of choice.objects) {
        object.destroy();
      }
    }
    this.activeMapRouteChoices = [];
    this.clearRouteGuide();
    this.targetGuidanceCache.clear();
    this.selectingMapRoute = false;
    this.lastRouteHint = "";
  }

  private clearRouteGuide() {
    if (!this.activeRouteGuide) return;
    for (const object of this.activeRouteGuide.objects) {
      object.destroy();
    }
    this.activeRouteGuide = null;
  }

  private clearMapInsightChoices() {
    for (const choice of this.activeMapInsightChoices) {
      for (const object of choice.objects) {
        object.destroy();
      }
    }
    this.activeMapInsightChoices = [];
    this.clearRouteGuide();
    this.targetGuidanceCache.clear();
    this.selectingMapInsight = false;
    this.lastInsightHint = "";
  }

  private clearRouteOpportunityPoints() {
    for (const point of this.activeRouteOpportunityPoints) {
      for (const object of point.objects) {
        object.destroy();
      }
    }
    this.activeRouteOpportunityPoints = [];
    this.claimedRouteOpportunityPointIds.clear();
    this.routeOpportunityPointLayerActive = false;
    this.targetGuidanceCache.clear();
  }

  private clearNightlordObjective() {
    if (this.activeNightlordObjective) {
      for (const object of this.activeNightlordObjective.objects) {
        object.destroy();
      }
    }
    this.activeNightlordObjective = null;
    this.clearRouteGuide();
    this.targetGuidanceCache.clear();
    this.lastNightlordObjectiveHint = "";
  }

  private formatDirection(fromX: number, fromY: number, toX: number, toY: number): string {
    const angle = Math.atan2(toY - fromY, toX - fromX);
    const octant = Math.round(angle / (Math.PI / 4));
    const directions = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
    return directions[(octant + 8) % 8];
  }

  private getInsightOptions(rewardKind: EncounterRewardKind): MartialInsightConfig[] {
    const player = this.getPlayer();
    return getSectMartialInsightOptions(
      this.selectedSectId,
      player.martialInsights,
      rewardKind,
      this.runState.seed + this.runState.selectedNodeIds.length * 7,
    );
  }

  private showRunEventRewardChoice(
    options: readonly RunEventRewardOption[],
    onSelect: () => void,
    routeContext: CompletedRouteRewardContext | null = null,
  ) {
    this.setResting(true);
    const player = this.getPlayer();
    const treasureDropTier = this.getTreasureDropTierForCompletedRoute(routeContext);
    const treasurePerformanceGrade = this.getTreasurePerformanceGradeForCompletedRoute(routeContext);
    const hasHighRiskGain = options.some(
      (option) =>
        option.sourceLabel === HighRiskRewardSourceLabel ||
        option.sourceLabel === TideEdgeRewardSourceLabel ||
        option.sourceLabel === MapMutationRewardSourceLabel,
    );
    this.setMessage(hasHighRiskGain ? "\u9ad8\u9669\u6218\u5229" : "\u6c5f\u6e56\u5947\u9047");
    this.markHudDirty();

    const cam = this.s.cameras.main;
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    const wagerRecord = this.getCurrentRouteWagerRecord();
    const wagerChecklistItems = wagerRecord ? getRouteWagerChecklistItems(wagerRecord) : [];
    const hasWagerChecklist = wagerChecklistItems.length > 0;
    const optionCount = Math.max(1, options.length);
    const checklistHeight = hasWagerChecklist ? 32 + wagerChecklistItems.length * 24 : 0;
    const checklistTopOffset = hasHighRiskGain ? 94 : 78;
    const targetCardHeight = hasWagerChecklist ? 232 : 220;
    const headerHeight = hasWagerChecklist ? checklistTopOffset + checklistHeight + 14 : 86;
    const panelWidth = Math.min(
      cam.width - 14,
      Math.max(hasWagerChecklist ? 590 : 560, 64 + optionCount * 174 + Math.max(0, optionCount - 1) * 16),
    );
    const targetPanelHeight = Math.max(headerHeight + targetCardHeight + 18, hasWagerChecklist ? 452 : 330);
    const panelHeight = Math.min(cam.height - 14, targetPanelHeight);
    const cardHeight = Math.max(190, Math.min(targetCardHeight, panelHeight - headerHeight - 18));
    const baseCardGap = optionCount > 1 ? 14 : 0;
    const cardWidth = Math.min(
      178,
      Math.max(126, (panelWidth - 42 - Math.max(0, optionCount - 1) * baseCardGap) / optionCount),
    );
    const cardGap =
      optionCount > 1 ? Math.max(10, Math.min(18, (panelWidth - 42 - cardWidth * optionCount) / (optionCount - 1))) : 0;
    const cardRowWidth = optionCount * cardWidth + Math.max(0, optionCount - 1) * cardGap;
    const cardStartX = cx - cardRowWidth / 2 + cardWidth / 2;
    const cardCenterY = cy - panelHeight / 2 + headerHeight + cardHeight / 2;
    const panelTop = cy - panelHeight / 2;
    this.bringSceneToTop();
    const bg = this.s.add
      .rectangle(cx, cy, panelWidth, panelHeight, 0x1a1714, 0.9)
      .setStrokeStyle(2, 0xd8bd83, 0.5)
      .setDepth(100);
    const title = this.s.add
      .text(
        cx,
        panelTop + (hasHighRiskGain ? 38 : 28),
        hasHighRiskGain
          ? "\u4f60\u521a\u624d\u8d4c\u8d62\u4e86\n\u9ad8\u9669\u6218\u5229"
          : "\u5947\u9047\u6216\u5b9d\u7bb1",
        {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: hasHighRiskGain ? "22px" : "24px",
          color: "#e5dcc6",
          align: "center",
          lineSpacing: -5,
        },
      )
      .setOrigin(0.5)
      .setDepth(101);
    const hint = this.s.add
      .text(
        cx,
        panelTop + (hasHighRiskGain ? 75 : 58),
        hasHighRiskGain && routeContext
          ? `${routeContext.node.label} / ${routeContext.formationLabel}`
          : wagerRecord?.promiseLabel ||
              "\u9009\u4e00\u4e2a\u989d\u5916\u6536\u76ca\uff0c\u5f62\u6210\u6bcf\u5c40\u7684\u5c0f\u53d8\u6570",
        {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "12px",
          color: "#a09882",
          align: "center",
          wordWrap: { width: panelWidth - 42 },
        },
      )
      .setOrigin(0.5)
      .setDepth(101);

    const checklistObjects: Phaser.GameObjects.GameObject[] = [];
    if (hasWagerChecklist) {
      const listWidth = Math.min(468, panelWidth - 56);
      const listTop = panelTop + checklistTopOffset;
      const listBg = this.s.add
        .rectangle(cx, listTop + checklistHeight / 2, listWidth, checklistHeight, 0x241f1b, 0.86)
        .setStrokeStyle(1, 0xd8bd83, 0.34)
        .setDepth(101);
      const listTitle = this.s.add
        .text(cx - listWidth / 2 + 14, listTop + 15, "赌约兑现", {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "12px",
          color: "#d8bd83",
        })
        .setOrigin(0, 0.5)
        .setDepth(102);
      checklistObjects.push(listBg, listTitle);

      for (let i = 0; i < wagerChecklistItems.length; i++) {
        const item = wagerChecklistItems[i];
        const fulfilled = item.status === "fulfilled";
        const rowY = listTop + 38 + i * 24;
        const markerBg = this.s.add
          .rectangle(cx - listWidth / 2 + 22, rowY, 18, 18, fulfilled ? 0x4d5a3b : 0x332d27, 0.95)
          .setStrokeStyle(1, fulfilled ? 0xb9c9a6 : 0x807664, fulfilled ? 0.64 : 0.42)
          .setDepth(102);
        const marker = this.s.add
          .text(cx - listWidth / 2 + 22, rowY - 1, item.marker, {
            fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
            fontSize: "13px",
            color: fulfilled ? "#f3dfab" : "#807664",
          })
          .setOrigin(0.5)
          .setDepth(103);
        const label = this.s.add
          .text(cx - listWidth / 2 + 40, rowY, item.statusLabel, {
            fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
            fontSize: "12px",
            color: fulfilled ? "#f3dfab" : "#a09882",
            wordWrap: { width: listWidth - 52 },
          })
          .setOrigin(0, 0.5)
          .setDepth(102);
        checklistObjects.push(markerBg, marker, label);
      }
    }

    const buttons: Phaser.GameObjects.Container[] = [];
    const destroyUi = () => {
      bg.destroy();
      title.destroy();
      hint.destroy();
      for (const item of checklistObjects) item.destroy();
      for (const btn of buttons) btn.destroy();
      this.bringSceneToTop("UIScene");
    };

    for (let i = 0; i < options.length; i++) {
      const option = options[i];
      const bx = cardStartX + i * (cardWidth + cardGap);
      const by = cardCenterY;
      const kindLabel = option.kind === "chest" ? "\u5b9d\u7bb1" : "\u5947\u9047";
      const treasureId = option.effect.kind === "treasure" ? option.effect.treasureId : null;
      const treasureConfig = treasureId ? getRunTreasureConfig(treasureId) : null;
      const rarityPresentation = treasureId ? getRunTreasureRarityPresentation(treasureId) : null;
      const treasureIconKey = treasureId ? getRunTreasureIconTextureKey(treasureId) : "";
      const hasTreasureIcon = treasureId !== null && this.s.textures.exists(treasureIconKey);
      const treasureBuildHints = treasureId ? getRunTreasureIncomingBuildHints(treasureId, player.runTreasures) : [];
      const treasureSourceHint = treasureId
        ? getRunTreasureDropSourceHint(treasureDropTier, treasurePerformanceGrade)
        : "";
      const cardStrokeColor = rarityPresentation?.color ?? 0xe5dcc6;
      const cardStrokeAlpha = rarityPresentation ? 0.72 : 0.32;
      const rewardBadge = option.payoffLabel
        ? option.payoffLabel
        : option.sourceLabel
          ? `${option.sourceLabel} / ${option.rewardLabel}`
          : `${option.displaySourceLabel ?? option.riskLabel}-${option.rewardLabel}`;
      const rewardBadgeDetail =
        option.payoffLabel && option.sourceLabel
          ? `${option.sourceLabel} / ${option.rewardLabel}`
          : rarityPresentation
            ? `${rarityPresentation.label} / ${option.displaySourceLabel ?? kindLabel}`
            : "";
      const cardTop = -cardHeight / 2;
      const cardTextWidth = cardWidth - 18;
      const compactCard = cardHeight < 220;
      const iconSize = compactCard ? 44 : 52;
      const iconY = cardTop + (compactCard ? 98 : 109);
      const descY = cardTop + (compactCard ? 132 : 144);
      const effectY = cardTop + (compactCard ? 156 : 169);
      const reasonY = cardTop + (compactCard ? 178 : 194);
      const badgeText = wrapRewardCardText(
        rewardBadgeDetail ? `${kindLabel} / ${rewardBadge}\n${rewardBadgeDetail}` : `${kindLabel} / ${rewardBadge}`,
        Math.max(12, Math.floor(cardTextWidth / 9.5)),
        2,
      );
      const labelText = wrapRewardCardText(option.label, Math.max(5, Math.floor(cardTextWidth / 17)), 2);
      const descText = wrapRewardCardText(
        hasTreasureIcon ? (treasureBuildHints[0] ?? treasureSourceHint) : option.description,
        Math.max(10, Math.floor(cardTextWidth / 10)),
        2,
      );
      const effectText = wrapRewardCardText(
        treasureConfig?.effectLabel ?? formatRunEventRewardEffect(option.effect),
        Math.max(12, Math.floor(cardTextWidth / 8)),
        2,
      );
      const reasonText = wrapRewardCardText(
        treasureBuildHints.length > 0 ? treasureSourceHint : (option.recommendation ?? ""),
        Math.max(11, Math.floor(cardTextWidth / 9.5)),
        3,
      );
      const btnGlow = this.s.add
        .rectangle(0, 0, cardWidth + 8, cardHeight + 8, cardStrokeColor, rarityPresentation ? 0.08 : 0)
        .setStrokeStyle(rarityPresentation ? 2 : 0, cardStrokeColor, rarityPresentation ? 0.32 : 0);
      const btnBg = this.s.add
        .rectangle(0, 0, cardWidth, cardHeight, 0x2a241f, 0.92)
        .setStrokeStyle(rarityPresentation ? 2 : 1, cardStrokeColor, cardStrokeAlpha);
      const iconFrame = this.s.add
        .rectangle(0, iconY, iconSize + 8, iconSize + 8, 0x080706, 0.84)
        .setStrokeStyle(1, cardStrokeColor, 0.42);
      const treasureIconObjects: Phaser.GameObjects.GameObject[] = [iconFrame];
      if (treasureId && hasTreasureIcon) {
        const icon = this.s.add.image(0, iconY, treasureIconKey).setScale(iconSize / 128);
        treasureIconObjects.push(icon);
      } else {
        const iconLabel = this.s.add
          .text(0, iconY, option.rewardLabel || option.riskLabel || kindLabel, {
            fontFamily: "KaiTi, STKaiti, serif",
            fontSize: compactCard ? "17px" : "19px",
            color: rarityPresentation?.textColor ?? (option.payoffLabel ? "#f3dfab" : "#d8bd83"),
            align: "center",
            wordWrap: { width: iconSize },
          })
          .setOrigin(0.5);
        treasureIconObjects.push(iconLabel);
      }
      if (rarityPresentation && treasureConfig?.rarity !== "common") {
        btnGlow.setAlpha(0.14);
        this.s.tweens.add({
          targets: btnGlow,
          alpha: 0.04,
          duration: 820,
          yoyo: true,
          repeat: -1,
        });
      }
      const btnBadge = this.s.add
        .text(0, cardTop + 9, badgeText, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: compactCard || option.payoffLabel ? "9px" : "10px",
          color:
            rarityPresentation?.textColor ??
            (option.payoffLabel ? "#f3dfab" : option.kind === "chest" ? "#d8bd83" : "#b9c9a6"),
          align: "center",
          lineSpacing: -1,
          wordWrap: { width: cardTextWidth },
        })
        .setOrigin(0.5, 0);
      const btnLabel = this.s.add
        .text(0, cardTop + 39, labelText, {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: option.label.length > 4 || compactCard ? "17px" : "20px",
          color: "#e5dcc6",
          align: "center",
          lineSpacing: -2,
          wordWrap: { width: cardTextWidth },
        })
        .setOrigin(0.5, 0);
      const btnDesc = this.s.add
        .text(0, descY, descText, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: compactCard ? "9px" : "10px",
          color: "#a09882",
          align: "center",
          lineSpacing: -1,
          wordWrap: { width: cardTextWidth },
        })
        .setOrigin(0.5, 0);
      const btnEffect = this.s.add
        .text(0, effectY, effectText, {
          fontFamily: "Consolas, Microsoft YaHei, monospace",
          fontSize: compactCard ? "9px" : "10px",
          color: rarityPresentation?.textColor ?? "#c8b98d",
          align: "center",
          lineSpacing: -1,
          wordWrap: { width: cardTextWidth },
        })
        .setOrigin(0.5, 0);
      const btnReason = this.s.add
        .text(0, reasonY, reasonText, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: compactCard ? "9px" : "10px",
          color: "#9ec7a2",
          align: "center",
          lineSpacing: -1,
          wordWrap: { width: cardTextWidth },
        })
        .setOrigin(0.5, 0);

      const container = this.s.add
        .container(bx, by, [btnGlow, btnBg, btnBadge, btnLabel, ...treasureIconObjects, btnDesc, btnEffect, btnReason])
        .setDepth(102);
      btnBg.setInteractive({ useHandCursor: true });
      btnBg.on("pointerover", () => btnBg.setFillStyle(0x3a342f, 0.92));
      btnBg.on("pointerout", () => btnBg.setFillStyle(0x2a241f, 0.92));
      btnBg.on("pointerdown", () => {
        if (this.shouldShowRunTreasureOverflowChoice(option)) {
          destroyUi();
          this.showRunTreasureOverflowChoice(option, onSelect);
          return;
        }
        this.applyRunEventRewardOption(option);
        destroyUi();
        this.markHudDirty();
        onSelect();
      });
      buttons.push(container);
    }

    if (options.length === 0) {
      this.applyRunEventRewardOption({
        id: "fallback",
        kind: "event",
        label: "Fallback",
        description: "",
        riskLabel: "",
        rewardLabel: "",
        rewardKinds: [],
        effect: { kind: "restoreQiPercent", ratio: 0.1 },
      });
      destroyUi();
      onSelect();
    }
  }

  private shouldShowRunTreasureOverflowChoice(option: RunEventRewardOption): boolean {
    const player = this.getPlayer();
    return (
      option.effect.kind === "treasure" &&
      !player.runTreasures.includes(option.effect.treasureId) &&
      player.runTreasures.length >= MaxRunTreasureSlots
    );
  }

  private showRunTreasureOverflowChoice(option: RunEventRewardOption, onSelect: () => void) {
    if (option.effect.kind !== "treasure") {
      this.applyRunEventRewardOption(option);
      onSelect();
      return;
    }

    const player = this.getPlayer();
    const treasureId = option.effect.treasureId;
    const treasureLabel = getRunTreasureLabel(treasureId);
    const rarity = getRunTreasureRarityPresentation(treasureId);
    const distillReward = getRunTreasureDistillReward(treasureId);
    const resonanceReward = getRunTreasureResonanceReward(treasureId, player.runTreasures);
    const incomingHints = getRunTreasureIncomingBuildHints(treasureId, player.runTreasures);
    const incomingLine = incomingHints[0] ?? "新宝物可改打法；不想换构筑时可熔炼或共鸣";

    this.setResting(true);
    this.setMessage("宝物栏已满");
    this.markHudDirty();

    const cam = this.s.cameras.main;
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    const panelWidth = Math.min(620, Math.max(540, cam.width - 28));
    const panelHeight = 374;
    const panelTop = cy - panelHeight / 2;
    const bg = this.s.add
      .rectangle(cx, cy, panelWidth, panelHeight, 0x1a1714, 0.92)
      .setStrokeStyle(2, rarity.color, 0.56)
      .setDepth(110);
    const title = this.s.add
      .text(cx, panelTop + 30, `宝物栏 6/6 · ${rarity.label} ${treasureLabel}`, {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "23px",
        color: rarity.textColor,
      })
      .setOrigin(0.5)
      .setDepth(111);
    const hint = this.s.add
      .text(cx, panelTop + 62, "选择替换一个旧宝物，或把新宝物转成属性/同类共鸣", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#c8b98d",
        align: "center",
        wordWrap: { width: panelWidth - 42 },
      })
      .setOrigin(0.5)
      .setDepth(111);
    const buildHint = this.s.add
      .text(cx, panelTop + 84, incomingLine, {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#9ec7a2",
        align: "center",
        wordWrap: { width: panelWidth - 86 },
      })
      .setOrigin(0.5)
      .setDepth(111);

    const objects: Phaser.GameObjects.GameObject[] = [bg, title, hint, buildHint];
    objects.push(
      ...this.createRunTreasureIconObjects(cx - panelWidth / 2 + 56, panelTop + 52, treasureId, 64, 112, rarity.color),
    );
    const destroyUi = () => {
      for (const object of objects) object.destroy();
    };
    const finish = (apply: () => void) => {
      apply();
      destroyUi();
      this.markHudDirty();
      onSelect();
    };

    const startX = cx - 214;
    const startY = panelTop + 138;
    for (let i = 0; i < MaxRunTreasureSlots; i++) {
      const ownedId = player.runTreasures[i];
      const ownedLabel = ownedId ? getRunTreasureLabel(ownedId) : "";
      const ownedRarity = ownedId ? getRunTreasureRarityPresentation(ownedId) : null;
      const replacementOwnedIds = player.runTreasures.filter((_, index) => index !== i);
      const replacementHint = getRunTreasureIncomingBuildHints(treasureId, replacementOwnedIds)[0] ?? "";
      const slotHintText = replacementHint.startsWith("激活联动")
        ? "替换·联动"
        : replacementHint.startsWith("补齐套装")
          ? "替换·成套"
          : "替换";
      const x = startX + (i % 3) * 100;
      const y = startY + Math.floor(i / 3) * 82;
      const slotBg = this.s.add
        .rectangle(x, y, 88, 68, 0x2a241f, 0.92)
        .setStrokeStyle(1, ownedRarity?.color ?? 0xe5dcc6, ownedRarity ? 0.56 : 0.28)
        .setDepth(111)
        .setInteractive({ useHandCursor: Boolean(ownedId) });
      const ownedIconObjects = ownedId
        ? this.createRunTreasureIconObjects(x, y - 10, ownedId, 42, 112, ownedRarity?.color ?? 0xe5dcc6)
        : [];
      const slotTitle = this.s.add
        .text(x, ownedIconObjects.length > 0 ? y + 23 : y - 14, ownedLabel, {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: ownedIconObjects.length > 0 ? "11px" : ownedLabel.length > 4 ? "14px" : "16px",
          color: ownedRarity?.textColor ?? "#e5dcc6",
          align: "center",
          wordWrap: { width: 76 },
        })
        .setOrigin(0.5)
        .setDepth(112);
      const slotHint = this.s.add
        .text(x, ownedIconObjects.length > 0 ? y + 34 : y + 18, slotHintText, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: ownedIconObjects.length > 0 ? "9px" : "11px",
          color: "#a09882",
        })
        .setOrigin(0.5)
        .setDepth(112);
      slotBg.on("pointerover", () => slotBg.setFillStyle(0x3a342f, 0.95));
      slotBg.on("pointerout", () => slotBg.setFillStyle(0x2a241f, 0.92));
      slotBg.on("pointerdown", () => {
        if (!ownedId) return;
        finish(() => this.applyRunTreasureReplacement(option, i, ownedId));
      });
      objects.push(slotBg, ...ownedIconObjects, slotTitle, slotHint);
    }

    const actionX = cx + panelWidth / 2 - 128;
    const distillButton = this.createRunTreasureOverflowActionButton(
      actionX,
      panelTop + 152,
      "熔炼成属性",
      `${distillReward.description}；不占宝物格，保留当前套装`,
      0xb9c9a6,
      true,
      () => finish(() => this.applyRunTreasureConversion(option, distillReward)),
    );
    objects.push(...distillButton);

    const resonanceButton = this.createRunTreasureOverflowActionButton(
      actionX,
      panelTop + 250,
      "共鸣强化",
      resonanceReward ? `${resonanceReward.description}；强化同类路线` : "没有同类宝物，暂不能共鸣",
      0xf3df8f,
      Boolean(resonanceReward),
      () => {
        if (resonanceReward) finish(() => this.applyRunTreasureConversion(option, resonanceReward));
      },
    );
    objects.push(...resonanceButton);
  }

  private createRunTreasureIconObjects(
    x: number,
    y: number,
    treasureId: RunTreasureId,
    size: number,
    depth: number,
    strokeColor: number,
  ): Phaser.GameObjects.GameObject[] {
    const textureKey = getRunTreasureIconTextureKey(treasureId);
    if (!this.s.textures.exists(textureKey)) return [];

    const bg = this.s.add
      .rectangle(x, y, size + 8, size + 8, 0x080706, 0.84)
      .setStrokeStyle(1, strokeColor, 0.48)
      .setDepth(depth);
    const icon = this.s.add
      .image(x, y, textureKey)
      .setScale(size / 128)
      .setDepth(depth + 1);
    return [bg, icon];
  }

  private createRunTreasureOverflowActionButton(
    x: number,
    y: number,
    label: string,
    detail: string,
    color: number,
    enabled: boolean,
    onClick: () => void,
  ): Phaser.GameObjects.GameObject[] {
    const bg = this.s.add
      .rectangle(x, y, 148, 70, 0x2a241f, enabled ? 0.92 : 0.5)
      .setStrokeStyle(1, color, enabled ? 0.56 : 0.22)
      .setDepth(111);
    const title = this.s.add
      .text(x, y - 18, label, {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "18px",
        color: enabled ? "#f3dfab" : "#807664",
      })
      .setOrigin(0.5)
      .setDepth(112);
    const body = this.s.add
      .text(x, y + 14, detail, {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "10px",
        color: enabled ? "#c8b98d" : "#746b5c",
        align: "center",
        wordWrap: { width: 126 },
      })
      .setOrigin(0.5)
      .setDepth(112);

    if (enabled) {
      bg.setInteractive({ useHandCursor: true });
      bg.on("pointerover", () => bg.setFillStyle(0x3a342f, 0.95));
      bg.on("pointerout", () => bg.setFillStyle(0x2a241f, 0.92));
      bg.on("pointerdown", onClick);
    }

    return [bg, title, body];
  }

  private applyRunEventRewardOption(option: RunEventRewardOption) {
    const player = this.getPlayer();
    let label = option.label;

    switch (option.effect.kind) {
      case "healPercent":
        player.health = Math.min(player.maxHealth, player.health + player.maxHealth * option.effect.ratio);
        break;
      case "restoreQiPercent":
        player.qi = Math.min(player.maxQi, player.qi + player.maxQi * option.effect.ratio);
        break;
      case "item":
        player.pickupItem(option.effect.itemId, option.effect.count);
        break;
      case "stat":
        player.applySkillStatReward(option.effect.statId);
        break;
      case "treasure":
        if (player.addRunTreasure(option.effect.treasureId)) {
          label = getRunTreasureLabel(option.effect.treasureId);
          this.showRunTreasureRewardFlourish(option.effect.treasureId);
        } else {
          const conversion =
            getRunTreasureResonanceReward(option.effect.treasureId, player.runTreasures) ??
            getRunTreasureDistillReward(option.effect.treasureId);
          player.applySkillStatReward(conversion.statId);
          label = conversion.label;
        }
        break;
      case "upgradeRandomSkill": {
        const skillId = this.getRunEventUpgradeableSkillId();
        if (skillId) {
          const level = player.upgradeSkill(skillId);
          label = `${SkillConfigs[skillId].label}+${level}`;
        } else {
          player.applySkillStatReward("damage");
          label = "\u653b\u52bf";
        }
        break;
      }
    }

    this.commitRunEventRewardChoice(option, label);
  }

  private applyRunTreasureReplacement(
    option: RunEventRewardOption,
    slotIndex: number,
    removedTreasureId: RunTreasureId,
  ) {
    if (option.effect.kind !== "treasure") return;
    const player = this.getPlayer();
    const treasureId = option.effect.treasureId;
    const replaced = player.replaceRunTreasure(slotIndex, treasureId);
    const label = replaced
      ? `${getRunTreasureLabel(treasureId)} 替换 ${getRunTreasureLabel(removedTreasureId)}`
      : getRunTreasureDistillReward(treasureId).label;
    if (!replaced) {
      const conversion = getRunTreasureDistillReward(treasureId);
      player.applySkillStatReward(conversion.statId);
    }
    if (replaced) this.showRunTreasureRewardFlourish(treasureId);
    this.commitRunEventRewardChoice(option, label);
  }

  private applyRunTreasureConversion(
    option: RunEventRewardOption,
    reward: ReturnType<typeof getRunTreasureDistillReward>,
  ) {
    if (option.effect.kind !== "treasure") return;
    const player = this.getPlayer();
    player.applySkillStatReward(reward.statId);
    this.commitRunEventRewardChoice(option, reward.label);
  }

  private commitRunEventRewardChoice(option: RunEventRewardOption, appliedLabel: string) {
    const player = this.getPlayer();
    if (option.id !== "fallback") {
      this.fulfillCurrentRouteWager({
        highRiskReward: option.sourceLabel === HighRiskRewardSourceLabel,
        rareEventReward: option.rewardKinds.includes("rare"),
      });
      this.runEventRewardLabels.push(this.formatRunEventRewardLabel(option, appliedLabel));
      if (option.sourceLabel === HighRiskRewardSourceLabel) {
        const echo = this.createHighRiskSpoilsEcho(option, appliedLabel);
        this.currentHighRiskSpoilsEcho = echo;
        this.highRiskSpoilsEchoLabels.push(echo.settlementLabel);
      }
    }
    this.vfx.showCounterText(player.body.x, player.body.y, appliedLabel);
    audio.play("ui-confirm", this.soundAt(player.body.x));
    this.markHudDirty();
  }

  private showRunTreasureRewardFlourish(treasureId: RunTreasureId) {
    const player = this.getPlayer();
    const config = getRunTreasureConfig(treasureId);
    const rarity = getRunTreasureRarityPresentation(treasureId);
    const label = getRunTreasureLabel(treasureId);
    this.vfx.showStatusText(player.body.x, player.body.y - 34, `${rarity.label}宝物 · ${label}`, rarity.textColor);
    const textureKey = getRunTreasureIconTextureKey(treasureId);
    if (this.s.textures.exists(textureKey)) {
      const iconSize = config.rarity === "legendary" ? 78 : config.rarity === "epic" ? 68 : 58;
      const x = player.body.x;
      const y = player.body.y - 78;
      const halo = this.s.add
        .circle(x, y, iconSize * 0.58, rarity.color, config.rarity === "common" ? 0.12 : 0.22)
        .setStrokeStyle(config.rarity === "common" ? 1 : 2, rarity.color, config.rarity === "common" ? 0.28 : 0.62)
        .setDepth(86);
      const icon = this.s.add
        .image(x, y, textureKey)
        .setScale(iconSize / 128)
        .setDepth(87);
      this.s.tweens.add({
        targets: [halo, icon],
        y: y - 34,
        alpha: 0,
        scale: config.rarity === "legendary" ? 1.34 : 1.18,
        duration: config.rarity === "common" ? 900 : 1250,
        onComplete: () => {
          halo.destroy();
          icon.destroy();
        },
      });
      if (config.rarity === "legendary") {
        this.s.cameras.main.shake(140, 0.004);
      } else if (config.rarity === "epic") {
        this.s.cameras.main.shake(80, 0.002);
      }
    }
    if (config.rarity === "legendary") {
      audio.play("victory", this.soundAt(player.body.x, 0.42));
    } else if (config.rarity === "epic" || config.rarity === "rare") {
      audio.play("counter", this.soundAt(player.body.x, 0.58));
    }
  }

  private formatRunEventRewardLabel(option: RunEventRewardOption, appliedLabel: string): string {
    const payoff = option.payoffLabel ? ` / ${option.payoffLabel}` : "";
    const sourceLabel = option.sourceLabel ?? option.displaySourceLabel;
    const source = sourceLabel ? `${sourceLabel}${payoff}: ` : "";
    const applied = appliedLabel === option.label ? "" : ` -> ${appliedLabel}`;
    return `${source}${option.label}${applied}`;
  }

  private createHighRiskSpoilsEcho(option: RunEventRewardOption, appliedLabel: string): HighRiskSpoilsEcho {
    const routeLabel =
      this.getCurrentRouteWagerRecord()?.routeLabel || this.currentRouteLabel || "\u9ad8\u9669\u8def\u7ebf";
    return {
      ...createHighRiskSpoilsEchoLabels({
        routeLabel,
        optionLabel: option.label,
        payoffLabel: option.payoffLabel,
        appliedLabel,
        nightlordRewriteLabel: this.getCurrentNightlordSealRewritePreviewLabel(),
      }),
      routeLabel,
    };
  }

  private getCurrentNightlordSealRewritePreviewLabel(): string {
    const nodeId = this.getCurrentRouteNodeId();
    if (!nodeId) return "";
    return getNightlordRouteModifierPreview(this.selectedNightlordId, nodeId).summaryLabel;
  }

  private getNightlordSealRewritePreviewPanel() {
    return getNightlordRouteModifierPreviewPanel(this.selectedNightlordId, this.runState.selectedNodeIds);
  }

  private formatNightlordSealRewriteHighlights(labels: readonly string[]): string {
    return labels.length > 0 ? labels.map((label) => `【${label}】`).join(" ") : "";
  }

  private getCurrentRouteNodeId(): EncounterNodeId | null {
    const selectedNodeIds = this.runState.selectedNodeIds;
    return selectedNodeIds.length > 0 ? selectedNodeIds[selectedNodeIds.length - 1] : null;
  }

  private normalizeRouteNodeIdsForTest(routeNodeIds: readonly string[]): EncounterNodeId[] {
    return routeNodeIds
      .filter((nodeId): nodeId is EncounterNodeId => Object.hasOwn(EncounterNodes, nodeId))
      .slice(0, RunEncounterCount);
  }

  private getHighRiskInsightEchoLabel(): string {
    return this.currentHighRiskSpoilsEcho?.insightLabel ?? "";
  }

  private getHighRiskNightlordEchoLabel(): string {
    return this.currentHighRiskSpoilsEcho?.nightlordLabel ?? "";
  }

  private getRunEventUpgradeableSkillId(): SkillId | null {
    const player = this.getPlayer();
    const candidates = getRandomSkillSlots(player.skillBar).filter(
      (entry) => getSkillUpgradeLevel(player.skillLevels, entry.skillId) < MaxSkillUpgradeLevel,
    );
    if (candidates.length === 0) return null;
    const index = Math.abs(this.runState.seed + this.runState.encounterIndex + this.runState.selectedNodeIds.length);
    return candidates[index % candidates.length].skillId;
  }

  private showSkillRewardChoice(rewardKind: EncounterRewardKind, onSelect: () => void) {
    const player = this.getPlayer();
    const healthRatio = player.maxHealth > 0 ? player.health / player.maxHealth : 1;
    const offerHistory = player.getSkillRewardOfferHistory();
    const options = getSkillRewardOptions(
      {
        skillBar: player.skillBar,
        skillLevels: player.skillLevels,
        skillRewardStats: player.getSkillRewardStats(),
        playerVariantId: player.artVariantId,
        healthRatio,
        offerHistory,
      },
      rewardKind,
      this.runState.seed + this.runState.encounterIndex * 19 + this.runState.selectedNodeIds.length,
    );

    if (options.length === 0) {
      onSelect();
      return;
    }
    player.recordSkillRewardOffer(options);

    const randomSkillCount = getRandomSkillSlots(player.skillBar).length;
    const hasEmptyRandomSlot = getFirstEmptyRandomSkillSlot(player.skillBar) !== null;
    const pressureSummary = createRewardChoicePressureSummary({
      options,
      rewardKind,
      randomSkillCount,
      hasEmptyRandomSlot,
      healthRatio,
      offerHistory,
    });

    this.setResting(true);
    this.setMessage("");
    this.markHudDirty();

    const cam = this.s.cameras.main;
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    const panelWidth = Math.min(680, Math.max(560, cam.width - 48));
    const panelHeight = Math.min(360, Math.max(330, cam.height - 48));
    const panelTop = cy - panelHeight / 2;
    const cardWidth = Math.min(168, Math.max(142, (panelWidth - 104) / 3));
    const cardHeight = Math.min(214, panelHeight - 122);
    const cardGap = Math.max(16, (panelWidth - cardWidth * options.length) / (options.length + 1));
    const cardStartX = cx - ((options.length - 1) * (cardWidth + cardGap)) / 2;
    const cardCenterY = panelTop + 100 + cardHeight / 2;
    const textWidth = cardWidth - 24;

    const bg = this.s.add
      .rectangle(cx, cy, panelWidth, panelHeight, 0x1a1714, 0.92)
      .setStrokeStyle(2, 0xd8bd83, 0.55)
      .setDepth(100);
    const title = this.s.add
      .text(cx, panelTop + 32, pressureSummary.title, {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "24px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(101);
    const hint = this.s.add
      .text(cx, panelTop + 66, pressureSummary.subtitle, {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#a09882",
        align: "center",
        wordWrap: { width: panelWidth - 48 },
      })
      .setOrigin(0.5)
      .setDepth(101);

    const buttons: Phaser.GameObjects.Container[] = [];
    const destroyUi = () => {
      bg.destroy();
      title.destroy();
      hint.destroy();
      for (const btn of buttons) btn.destroy();
    };

    for (let i = 0; i < options.length; i++) {
      const option = options[i];
      const bx = cardStartX + i * (cardWidth + cardGap);
      const by = cardCenterY;
      const badge = this.getSkillRewardBadge(option);
      const pressure = pressureSummary.choices[i] ?? {
        pressureLabel: "稳一点",
        pressureDetail: "这张牌不会把局面带偏",
        tradeoffLabel: "放弃其他两张牌",
      };
      const tint = this.getSkillRewardCategoryTint(option);
      const cardTop = -cardHeight / 2;
      const btnBg = this.s.add.rectangle(0, 0, cardWidth, cardHeight, 0x2a241f, 0.92).setStrokeStyle(2, tint, 0.42);
      const btnBadge = this.s.add
        .text(0, cardTop + 14, wrapRewardCardText(`${option.categoryLabel} · ${badge}`, 9, 2), {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "11px",
          color: this.getSkillRewardCategoryColor(option),
          align: "center",
          wordWrap: { width: textWidth },
        })
        .setOrigin(0.5, 0);
      const btnLabel = this.s.add
        .text(0, cardTop + 54, wrapRewardCardText(option.label, 5, 2), {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: option.label.length > 4 ? "17px" : "20px",
          color: "#e5dcc6",
          align: "center",
          wordWrap: { width: textWidth },
        })
        .setOrigin(0.5, 0);
      const btnDesc = this.s.add
        .text(0, cardTop + 94, wrapRewardCardText(option.description, 11, 2), {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "11px",
          color: "#a09882",
          align: "center",
          wordWrap: { width: textWidth },
        })
        .setOrigin(0.5, 0);
      const btnPressure = this.s.add
        .text(
          0,
          cardTop + 122,
          wrapRewardCardText(
            `${pressure.pressureLabel}: ${pressure.pressureDetail}\n代价: ${pressure.tradeoffLabel}`,
            11,
            3,
          ),
          {
            fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
            fontSize: "9px",
            color: this.getSkillRewardCategoryColor(option),
            align: "center",
            wordWrap: { width: textWidth },
          },
        )
        .setOrigin(0.5, 0);
      const btnRecommend = this.s.add
        .text(0, cardTop + 152, wrapRewardCardText(option.recommendation, 12, 3), {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "10px",
          color: "#c8b98d",
          align: "center",
          wordWrap: { width: textWidth },
        })
        .setOrigin(0.5, 0);

      const container = this.s.add
        .container(bx, by, [btnBg, btnBadge, btnLabel, btnDesc, btnPressure, btnRecommend])
        .setDepth(102);
      btnBg.setInteractive({ useHandCursor: true });
      btnBg.on("pointerover", () => btnBg.setFillStyle(0x3a342f, 0.92));
      btnBg.on("pointerout", () => btnBg.setFillStyle(0x2a241f, 0.92));
      btnBg.on("pointerdown", () => {
        if (option.kind === "newSkill" && getFirstEmptyRandomSkillSlot(player.skillBar) === null) {
          destroyUi();
          this.showSkillReplacementChoice(option.skillId, onSelect);
          return;
        }

        this.applySkillRewardOption(option);
        destroyUi();
        this.markHudDirty();
        onSelect();
      });
      buttons.push(container);
    }
  }

  showSkillRewardChoiceForTest(rewardKind: EncounterRewardKind = "attack"): string {
    if (!import.meta.env.DEV) return "dev tools unavailable";
    this.showSkillRewardChoice(rewardKind, () => {
      this.setResting(false);
      this.setMessage("");
      this.markHudDirty();
    });
    return `skill reward panel shown: ${rewardKind}`;
  }

  private showSkillReplacementChoice(skillId: SkillId, onSelect: () => void) {
    const player = this.getPlayer();
    const randomSlots = getRandomSkillSlots(player.skillBar);
    if (randomSlots.length === 0) {
      const previousSynergyState = createSkillSynergyState(player.skillBar);
      player.equipRandomSkill(skillId);
      this.showSkillSynergyActivation(previousSynergyState, createSkillSynergyState(player.skillBar));
      onSelect();
      return;
    }

    const cam = this.s.cameras.main;
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    const nextSkill = SkillConfigs[skillId];
    const nextMetadata = getSkillRewardMetadata(skillId);
    const bg = this.s.add.rectangle(cx, cy, 430, 244, 0x1a1714, 0.9).setStrokeStyle(2, 0xd8bd83, 0.55).setDepth(100);
    const title = this.s.add
      .text(cx, cy - 104, `\u66ff\u6362\u4e00\u4e2a\u65e7\u79d8\u7c4d: ${nextSkill.label}`, {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "22px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(101);
    const hint = this.s.add
      .text(cx, cy - 75, `${nextMetadata.categoryLabel} · ${nextMetadata.recommendation}`, {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#c8b98d",
      })
      .setOrigin(0.5)
      .setDepth(101);
    const fixedHint = this.s.add
      .text(cx, cy - 53, "\u95e8\u6d3e\u56fa\u5b9a\u6280\u4e0d\u53ef\u66ff\u6362\uff0c\u53ea\u66ff\u6362 4-6 \u683c", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#a09882",
      })
      .setOrigin(0.5)
      .setDepth(101);

    const buttons: Phaser.GameObjects.Container[] = [];
    const destroyUi = () => {
      bg.destroy();
      title.destroy();
      hint.destroy();
      fixedHint.destroy();
      for (const btn of buttons) btn.destroy();
    };

    for (let i = 0; i < randomSlots.length; i++) {
      const entry = randomSlots[i];
      const oldSkill = SkillConfigs[entry.skillId];
      const oldMetadata = getSkillRewardMetadata(entry.skillId);
      const bx = cx - 126 + i * 126;
      const by = cy + 45;
      const btnBg = this.s.add.rectangle(0, 0, 116, 126, 0x2a241f, 0.92).setStrokeStyle(1, 0xe5dcc6, 0.32);
      const slotText = this.s.add
        .text(0, -47, `Slot ${entry.slot + 1} · ${oldMetadata.categoryLabel}`, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "11px",
          color: "#d8bd83",
        })
        .setOrigin(0.5);
      const label = this.s.add
        .text(0, -18, oldSkill.label, {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: oldSkill.label.length > 4 ? "16px" : "20px",
          color: "#e5dcc6",
          align: "center",
          wordWrap: { width: 96 },
        })
        .setOrigin(0.5);
      const desc = this.s.add
        .text(0, 16, "\u70b9\u51fb\u66ff\u6362", {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "11px",
          color: "#a09882",
        })
        .setOrigin(0.5);
      const route = this.s.add
        .text(0, 43, oldMetadata.recommendation, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "9px",
          color: "#786f5d",
          align: "center",
          wordWrap: { width: 98 },
        })
        .setOrigin(0.5);
      const container = this.s.add.container(bx, by, [btnBg, slotText, label, desc, route]).setDepth(102);
      btnBg.setInteractive({ useHandCursor: true });
      btnBg.on("pointerover", () => btnBg.setFillStyle(0x3a342f, 0.92));
      btnBg.on("pointerout", () => btnBg.setFillStyle(0x2a241f, 0.92));
      btnBg.on("pointerdown", () => {
        const previousSynergyState = createSkillSynergyState(player.skillBar);
        player.replaceRandomSkill(entry.slot, skillId);
        this.vfx.showCounterText(player.body.x, player.body.y, nextSkill.label);
        this.showSkillSynergyActivation(previousSynergyState, createSkillSynergyState(player.skillBar));
        audio.play("ui-confirm", this.soundAt(player.body.x));
        destroyUi();
        this.markHudDirty();
        onSelect();
      });
      buttons.push(container);
    }
  }

  private applySkillRewardOption(option: SkillRewardOption) {
    const player = this.getPlayer();
    const previousSynergyState = createSkillSynergyState(player.skillBar);
    if (option.kind === "newSkill") {
      player.equipRandomSkill(option.skillId);
      this.vfx.showCounterText(player.body.x, player.body.y, option.label);
    } else if (option.kind === "upgradeSkill") {
      player.upgradeSkill(option.skillId);
      this.vfx.showCounterText(player.body.x, player.body.y, option.label);
    } else {
      player.applySkillStatReward(option.statId);
      this.vfx.showCounterText(player.body.x, player.body.y, option.label);
    }
    this.showSkillSynergyActivation(previousSynergyState, createSkillSynergyState(player.skillBar));
    audio.play("ui-confirm", this.soundAt(player.body.x));
  }

  private showSkillSynergyActivation(previous: SkillSynergyState, next: SkillSynergyState) {
    const change = getSkillSynergyActivationChange(previous, next);
    if (!change) return;
    this.setMessage(`${change.name}: ${change.effect}`);
    this.vfx.showCounterText(this.getPlayer().body.x, this.getPlayer().body.y, change.name);
    this.markHudDirty();
  }

  private getSkillRewardBadge(option: SkillRewardOption): string {
    if (option.kind === "newSkill") {
      return getFirstEmptyRandomSkillSlot(this.getPlayer().skillBar) === null
        ? "\u65b0\u79d8\u7c4d / \u9700\u66ff\u6362"
        : "\u65b0\u79d8\u7c4d";
    }
    if (option.kind === "upgradeSkill") return "\u5df2\u6709\u79d8\u7c4d\u5347\u7ea7";
    return "\u8f6c\u4e3a\u5c5e\u6027";
  }

  private getSkillRewardCategoryColor(option: SkillRewardOption): string {
    switch (option.category) {
      case "attack":
        return "#f0a66a";
      case "defense":
        return "#a8d28d";
      case "mobility":
        return "#8fc7d8";
      case "control":
        return "#d8c27a";
      case "sustain":
        return "#9ed38b";
      case "special":
        return "#d8a4d6";
      case "stat":
        return "#b9c9a6";
    }
  }

  private getSkillRewardCategoryTint(option: SkillRewardOption): number {
    switch (option.category) {
      case "attack":
        return 0xf0a66a;
      case "defense":
        return 0xa8d28d;
      case "mobility":
        return 0x8fc7d8;
      case "control":
        return 0xd8c27a;
      case "sustain":
        return 0x9ed38b;
      case "special":
        return 0xd8a4d6;
      case "stat":
        return 0xb9c9a6;
    }
  }

  private showInsightChoice(rewardKind: EncounterRewardKind, options: MartialInsightConfig[], onSelect: () => void) {
    const cam = this.s.cameras.main;
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    const player = this.getPlayer();

    const sectHud = this.getSectHudState();
    const bg = this.s.add.rectangle(cx, cy, 380, 230, 0x1a1714, 0.88).setStrokeStyle(2, 0xe5dcc6, 0.5).setDepth(100);
    const title = this.s.add
      .text(cx, cy - 96, `${EncounterRewardLabels[rewardKind]}顿悟`, {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "24px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5)
      .setDepth(101);
    const hybridHints = this.getHybridHintLabels(rewardKind).slice(0, 2);
    const hintText = [`门派: ${sectHud.label} · 偏向: ${sectHud.insightFocusLine}`, ...hybridHints].join("\n");
    const hint = this.s.add
      .text(cx, cy - 69, hintText, {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#a09882",
        align: "center",
        wordWrap: { width: 340 },
      })
      .setOrigin(0.5)
      .setDepth(101);

    const buttons: Phaser.GameObjects.Container[] = [];

    for (let i = 0; i < options.length; i++) {
      const opt = options[i];
      const match = getSectInsightMatchPreview(this.selectedSectId, opt, rewardKind);
      const badgeLabel = match.labels.length > 0 ? match.labels.join(" · ") : "通用顿悟";
      const badgeColor =
        match.labels.length === 0
          ? "#807664"
          : match.sectMatched && match.routeMatched
            ? "#f3dfab"
            : match.sectMatched
              ? "#b9c9a6"
              : "#d8bd83";

      // 稀有度颜色和边框
      const rarityColors = {
        common: { bg: 0x2a241f, border: 0xe5dcc6, borderAlpha: 0.3, glow: 0x8a8a8a },
        uncommon: { bg: 0x2a2f24, border: 0x9ed38b, borderAlpha: 0.5, glow: 0x9ed38b },
        rare: { bg: 0x2f2a24, border: 0xf0a66a, borderAlpha: 0.7, glow: 0xf0a66a },
      };
      const rarityStyle = rarityColors[opt.rarity];
      const rarityLabel = opt.rarity === "rare" ? "稀有" : opt.rarity === "uncommon" ? "罕见" : "";

      const bx = cx - 110 + i * 110;
      const by = cy + 25;

      // 稀有顿悟添加光晕效果
      if (opt.rarity !== "common") {
        const glow = this.s.add.circle(0, 0, 54, rarityStyle.glow, 0.08).setStrokeStyle(1, rarityStyle.glow, 0.15);
        const glowContainer = this.s.add.container(bx, by, [glow]).setDepth(101);
        buttons.push(glowContainer);
      }

      const btnBg = this.s.add
        .rectangle(0, 0, 100, 122, rarityStyle.bg, 0.9)
        .setStrokeStyle(opt.rarity === "rare" ? 2 : 1, rarityStyle.border, rarityStyle.borderAlpha);

      // 稀有度标签
      const rarityText = rarityLabel
        ? this.s.add
            .text(0, -56, rarityLabel, {
              fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
              fontSize: "9px",
              color: opt.rarity === "rare" ? "#f0a66a" : "#9ed38b",
              align: "center",
            })
            .setOrigin(0.5)
        : null;

      const btnBadge = this.s.add
        .text(0, -45, badgeLabel, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "10px",
          color: badgeColor,
          align: "center",
          wordWrap: { width: 86 },
        })
        .setOrigin(0.5);
      const btnLabel = this.s.add
        .text(0, -21, opt.label, {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "20px",
          color: opt.rarity === "rare" ? "#f3dfab" : "#e5dcc6",
        })
        .setOrigin(0.5);
      const btnDesc = this.s.add
        .text(0, 19, opt.description, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "11px",
          color: "#a09882",
          align: "center",
          wordWrap: { width: 82 },
        })
        .setOrigin(0.5);

      const containerChildren = rarityText
        ? [btnBg, rarityText, btnBadge, btnLabel, btnDesc]
        : [btnBg, btnBadge, btnLabel, btnDesc];
      const container = this.s.add.container(bx, by, containerChildren).setDepth(102);
      btnBg.setInteractive({ useHandCursor: true });
      btnBg.on("pointerover", () => {
        btnBg.setFillStyle(rarityStyle.bg === 0x2a241f ? 0x3a342f : rarityStyle.bg + 0x0a0a0a, 0.9);
        btnBg.setStrokeStyle(
          opt.rarity === "rare" ? 2 : 1,
          rarityStyle.border,
          Math.min(1, rarityStyle.borderAlpha + 0.2),
        );
      });
      btnBg.on("pointerout", () => {
        btnBg.setFillStyle(rarityStyle.bg, 0.9);
        btnBg.setStrokeStyle(opt.rarity === "rare" ? 2 : 1, rarityStyle.border, rarityStyle.borderAlpha);
      });
      btnBg.on("pointerdown", () => {
        player.applyMartialInsight(opt.id);
        this.onMartialInsightApplied(opt.id);
        this.vfx.showCounterText(player.body.x, player.body.y, opt.label);
        audio.play("counter", this.soundAt(player.body.x));
        bg.destroy();
        title.destroy();
        hint.destroy();
        for (const btn of buttons) btn.destroy();
        this.markHudDirty();
        onSelect();
      });
      buttons.push(container);
    }
  }

  private saveBestRunClear() {
    try {
      localStorage.setItem("ink-wuxia-roguelite-cleared", "1");
    } catch {
      /* ignore */
    }
  }

  recordRunRelicProgress(
    cleared: boolean,
    options: {
      rewardSeed?: number;
      routeDepth?: number;
    } = {},
  ) {
    if (this.runRewardRecorded) {
      return {
        save: this.relicSave,
        gainedFragments: 0,
        gainedLegacyDust: 0,
        unlockedRelic: null,
        legacyTreasures: [],
        summary: this.appendRunEndNotes("本局奖励已结算", this.runDiagnostics.outcome === "cleared"),
      };
    }

    this.runRewardRecorded = true;
    const snapshot = this.createPlayerResourceSnapshot();
    if (!cleared && this.runState.phase === "combat") {
      this.runDiagnostics = recordRouteEnded(
        this.runDiagnostics,
        this.runState.encounterIndex,
        this.s.time.now,
        snapshot,
      );
    }
    if (!this.runDiagnostics.outcome) {
      this.runDiagnostics = recordRunEnded(
        this.runDiagnostics,
        this.s.time.now,
        cleared ? "cleared" : "defeated",
        snapshot,
      );
    }
    this.recordRunTuningSample();
    const player = this.getPlayer();
    const routeDepth = options.routeDepth ?? this.runState.selectedNodeIds.length;
    const result = awardRelicProgress(this.relicSave, cleared, this.selectedCalamityTier, {
      seed: options.rewardSeed ?? this.runState.seed + this.runState.selectedNodeIds.length * 101 + (cleared ? 17 : 3),
      runTreasureIds: player.runTreasures,
      routeDepth,
    });
    this.relicSave = result.save;
    this.saveRelicSave(this.relicSave);
    this.showLegacyTreasureAwardOverlay(result);
    this.markHudDirty();
    return {
      ...result,
      summary: this.appendRunEndNotes(result.summary, cleared),
    };
  }

  private showLegacyTreasureAwardOverlay(result: RelicAwardResult) {
    if (result.legacyTreasures.length === 0) return;

    const cam = this.s.cameras.main;
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    const cardCount = Math.min(4, result.legacyTreasures.length);
    const panelWidth = Math.min(cam.width - 48, Math.max(420, 148 + cardCount * 132));
    const panelHeight = 236;
    const topY = cy - panelHeight / 2;
    const bg = this.s.add
      .rectangle(cx, cy, panelWidth, panelHeight, 0x171411, 0.94)
      .setStrokeStyle(2, 0xf3dfab, 0.56)
      .setDepth(180);
    const title = this.s.add
      .text(cx, topY + 28, "带出遗宝", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "24px",
        color: "#f3dfab",
      })
      .setOrigin(0.5)
      .setDepth(181);
    const subtitle = this.s.add
      .text(cx, topY + 56, `残页 +${result.gainedFragments} · 玄尘 +${result.gainedLegacyDust}`, {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#c8b98d",
      })
      .setOrigin(0.5)
      .setDepth(181);
    const cards: Phaser.GameObjects.Container[] = [];
    const startX = cx - ((cardCount - 1) * 132) / 2;

    for (let index = 0; index < cardCount; index++) {
      const treasure = result.legacyTreasures[index];
      const x = startX + index * 132;
      const cardBg = this.s.add
        .rectangle(0, 0, 116, 138, 0x241f1b, 0.96)
        .setStrokeStyle(1, getLegacyTreasureRarityStrokeColor(treasure.rarity), 0.58);
      const icon = this.s.add.image(0, -38, getLegacyTreasureIconTextureKey(treasure.slot)).setDisplaySize(48, 48);
      const rarity = this.s.add
        .text(0, -64, getLegacyTreasureRarityLabel(treasure.rarity), {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "10px",
          color: getLegacyTreasureRarityTextColor(treasure.rarity),
        })
        .setOrigin(0.5);
      const label = this.s.add
        .text(0, 4, compactUiText(treasure.label, 7), {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "16px",
          color: "#e5dcc6",
          align: "center",
          wordWrap: { width: 96 },
        })
        .setOrigin(0.5);
      const affixes = this.s.add
        .text(
          0,
          42,
          getLegacyTreasureAffixLabels(treasure)
            .map((line) => line.split(":")[0])
            .join(" / "),
          {
            fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
            fontSize: "10px",
            color: "#c8b98d",
            align: "center",
            wordWrap: { width: 96 },
          },
        )
        .setOrigin(0.5);
      cards.push(this.s.add.container(x, cy + 28, [cardBg, icon, rarity, label, affixes]).setDepth(181));
    }

    const moreText =
      result.legacyTreasures.length > cardCount
        ? this.s.add
            .text(cx, topY + 214, `另有 ${result.legacyTreasures.length - cardCount} 件已入收藏`, {
              fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
              fontSize: "11px",
              color: "#a09882",
            })
            .setOrigin(0.5)
            .setDepth(181)
        : null;

    this.s.time.delayedCall(5200, () => {
      bg.destroy();
      title.destroy();
      subtitle.destroy();
      moreText?.destroy();
      for (const card of cards) card.destroy();
    });
  }

  getRunBuildRecap(): string {
    const player = this.getPlayer();
    const sect = getSectBuildConfig((player as SectRuntimePlayer).sectId ?? this.selectedSectId);

    return createRunBuildRecap({
      sectLabel: sect.label,
      weaponLabel: WeaponConfigs[player.weapon].label,
      routeLabels: this.getRunRouteLabels(),
      routeIdentityLine: getPresetRouteIdentityLine(this.runPresetId, this.runState.selectedNodeIds),
      routePlanLabel: getRunPresetRoutePlanSummary(this.runPresetId),
      insightLabels: player.martialInsights.map(getMartialInsightLabel),
      relicLabels: player.relics.map(getRelicLabel),
      nightlordLabel: getNightlordConfig(this.selectedNightlordId).label,
      calamityLabel: this.currentCalamity.label,
      mapMutationLabel: this.activeMapMutation?.config.label ?? null,
      highRiskGainLabels: this.highRiskGainLabels,
      runEventRewardLabels: this.runEventRewardLabels,
      highRiskSpoilsEchoLabels: this.highRiskSpoilsEchoLabels,
      routeWagerSettlementLabels: this.getRouteWagerSettlementLabels(),
    });
  }

  getRunRouteLabels(): string[] {
    const diagnosticLabels = this.runDiagnostics.routes
      .map((route) => route.routeLabel)
      .filter((label) => label.trim().length > 0);
    return diagnosticLabels.length > 0
      ? diagnosticLabels
      : this.runState.selectedNodeIds.map((id) => EncounterNodes[id].label);
  }

  getRunNextSuggestion(cleared: boolean): string {
    const player = this.getPlayer();
    const sect = getSectBuildConfig((player as SectRuntimePlayer).sectId ?? this.selectedSectId);

    return createRunNextSuggestion({
      cleared,
      sectLabel: sect.label,
      sectFocusLabels: sect.insightWeightTags.map((tag) => EncounterRewardLabels[tag]),
      routeRewardLabels: this.runState.selectedNodeIds.map(
        (id) => EncounterRewardLabels[EncounterNodes[id].rewardKind],
      ),
      nightlordAddCount: Math.max(0, this.getNightlordSpawnsForCurrentRun().length - 1),
    });
  }

  private appendRunEndNotes(summary: string, cleared: boolean): string {
    return `${summary}\n${formatMatchSummary(this.getMatchSummary())}\n${this.getRunBuildRecap()}\n${this.getRunNextSuggestion(cleared)}`;
  }

  private recordRunTuningSample() {
    const player = this.getPlayer();
    const sample = createRunTuningSample(this.getRunDiagnostics(), Date.now(), undefined, {
      playerVariantId: player.artVariantId,
      fixedSkillIds: player.skillBar.slice(0, 3).filter((skillId): skillId is SkillId => skillId !== null),
      randomSkillIds: getRandomSkillSlots(player.skillBar).map((slot) => slot.skillId),
      skillLevels: player.skillLevels,
    });
    if (!sample) return;

    const samples = appendRunTuningSample(this.loadRunTuningSamples(), sample);
    this.saveRunTuningSamples(samples);
    this.runTuningReport = summarizeRunTuningSamplesForPreset(samples);
  }

  private loadRunTuningSamples() {
    try {
      return parseRunTuningSamples(localStorage.getItem(RunTuningStorageKey));
    } catch {
      return [];
    }
  }

  private saveRunTuningSamples(samples: ReturnType<typeof parseRunTuningSamples>) {
    try {
      localStorage.setItem(RunTuningStorageKey, serializeRunTuningSamples(samples));
    } catch {
      /* ignore */
    }
  }

  private loadRelicSave(): RelicSaveData {
    try {
      return parseRelicSave(localStorage.getItem(RelicStorageKey));
    } catch {
      return createDefaultRelicSave();
    }
  }

  private saveRelicSave(save: RelicSaveData) {
    try {
      localStorage.setItem(RelicStorageKey, serializeRelicSave(save));
    } catch {
      /* ignore */
    }
  }

  private loadSectId(): SectId {
    const characterSectId = getCharacterSectId(getSelectedPlayerArtVariantId());
    try {
      const stored = localStorage.getItem(SectBuildStorageKey);
      return stored ? parseSectId(stored) : characterSectId;
    } catch {
      return characterSectId;
    }
  }

  private loadCalamityTier(maxUnlockedTier: number): number {
    try {
      return parseCalamityTier(localStorage.getItem(CalamityTierStorageKey), maxUnlockedTier);
    } catch {
      return 0;
    }
  }

  private saveCalamityTier(tier: number) {
    try {
      localStorage.setItem(CalamityTierStorageKey, String(tier));
    } catch {
      /* ignore */
    }
  }

  private saveSectId(sectId: SectId) {
    try {
      localStorage.setItem(SectBuildStorageKey, sectId);
    } catch {
      /* ignore */
    }
  }

  private createPlayerResourceSnapshot() {
    const player = this.getPlayer();
    const getItemCount = (id: "healthPotion" | "qiPotion" | "poisePotion") =>
      player.itemBar.find((slot) => slot.id === id)?.count ?? 0;

    return createResourceSnapshot({
      health: player.health,
      maxHealth: player.maxHealth,
      qi: player.qi,
      maxQi: player.maxQi,
      poise: player.poise,
      maxPoise: player.maxPoise,
      healthPotions: getItemCount("healthPotion"),
      qiPotions: getItemCount("qiPotion"),
      poisePotions: getItemCount("poisePotion"),
    });
  }

  private getRunSeed(): number {
    const rawSeed = this.s.registry.get("debugRunSeed");
    if (typeof rawSeed === "number" && Number.isFinite(rawSeed)) {
      return Math.round(rawSeed);
    }
    if (this.activeDailyChallenge) return this.activeDailyChallenge.routeSeed;
    if (this.runPresetId === "verticalSlice") return getRunPreset(this.runPresetId).seed;
    return Phaser.Math.Between(0, 100_000);
  }

  private soundAt(x: number, volume = 1): AudioPlayOptions {
    const camera = this.s.cameras.main;
    const viewWidth = camera.width;
    return {
      x,
      listenerX: camera.scrollX + viewWidth / 2,
      maxPanDistance: Math.max(240, viewWidth * 0.45),
      volume,
    };
  }
}

const NightlordPhaseHeadlines: Record<NightlordId, Record<BossPhase, string>> = {
  inkBlade: {
    1: "墨刃夜枭 · 探影初段",
    2: "墨刃夜枭 · 影回二段",
    3: "墨刃夜枭 · 千刃三段",
    4: "墨刃夜枭 · 终影四段",
  },
  bloodMoonGeneral: {
    1: "血月刀魁 · 铁进初段",
    2: "血月刀魁 · 血旌二段",
    3: "血月刀魁 · 月斩三段",
    4: "血月刀魁 · 铁垒四段",
  },
  emptyTempleAbbot: {
    1: "无相僧 · 钟守初段",
    2: "无相僧 · 掌封二段",
    3: "无相僧 · 经轮三段",
    4: "无相僧 · 无我四段",
  },
};

const NightlordPhaseTacticalLabels: Record<NightlordId, Record<BossPhase, readonly string[]>> = {
  inkBlade: {
    1: ["探影试探"],
    2: ["分身扰阵"],
    3: ["千刃压场"],
    4: ["终影收口"],
  },
  bloodMoonGeneral: {
    1: ["铁进试压"],
    2: ["血旗护阵"],
    3: ["月斩压身"],
    4: ["赤铠收口"],
  },
  emptyTempleAbbot: {
    1: ["钟守试脉"],
    2: ["掌封"],
    3: ["经轮倒转"],
    4: ["无我压场"],
  },
};

function getLegacyTreasureLoadoutLine(save: RelicSaveData): string {
  const labels = getLegacyTreasureEquippedLabels(save);
  if (labels.length === 0) return "遗宝：未携带";
  const hiddenCount = Math.max(0, labels.length - 2);
  const hiddenText = hiddenCount > 0 ? ` +${hiddenCount}` : "";
  const resonanceLabels = getLegacyTreasureResonanceLabels(getEquippedLegacyTreasures(save));
  const resonanceText =
    resonanceLabels.length > 0 ? ` · 共鸣 ${resonanceLabels.map((line) => line.split(":")[0]).join("/")}` : "";
  return `遗宝：${labels.slice(0, 2).join(" / ")}${hiddenText}${resonanceText}`;
}

function getRelicLoadoutHint(save: RelicSaveData): string {
  return `信物 ${getRelicSlotCount(save)} 件 · 遗宝 ${getLegacyTreasureSlotCount(save)} 件 · 收藏 ${save.legacyTreasures.length}/42 · 残页 ${save.fragments} · 玄尘 ${save.legacyDust}`;
}

type ScenePluginWithLayering = Phaser.Scenes.ScenePlugin & {
  bringToTop?: (key?: string) => void;
};

function getShortLegacyAffixLabel(affixId: keyof typeof LegacyTreasureAffixConfigs): string {
  return LegacyTreasureAffixConfigs[affixId]?.label ?? "";
}

function getLegacyTreasureRarityTextColor(rarity: LegacyTreasure["rarity"]): string {
  switch (rarity) {
    case "legendary":
      return "#f3df8f";
    case "epic":
      return "#d8a4d6";
    case "rare":
      return "#7fc7d9";
    default:
      return "#b9c9a6";
  }
}

function getLegacyTreasureRarityStrokeColor(rarity: LegacyTreasure["rarity"]): number {
  switch (rarity) {
    case "legendary":
      return 0xf3df8f;
    case "epic":
      return 0xd8a4d6;
    case "rare":
      return 0x7fc7d9;
    default:
      return 0xb9c9a6;
  }
}

function compactUiText(text: string, maxChars: number): string {
  return text.length > maxChars ? `${text.slice(0, Math.max(1, maxChars - 1))}…` : text;
}

function wrapRewardCardText(text: string, maxCharsPerLine: number, maxLines: number): string {
  const lines = text
    .split("\n")
    .flatMap((segment) => wrapSectDescriptionText(segment, maxCharsPerLine).split("\n"))
    .filter((line) => line.length > 0);
  if (lines.length <= maxLines) return lines.join("\n");

  const visible = lines.slice(0, maxLines);
  visible[maxLines - 1] = compactUiText(lines.slice(maxLines - 1).join(""), maxCharsPerLine);
  return visible.join("\n");
}

function getNightlordPhaseHeadline(nightlordId: NightlordId, phase: BossPhase): string {
  return NightlordPhaseHeadlines[nightlordId][phase];
}

function getNightlordPhaseTacticalLabels(nightlordId: NightlordId, phase: BossPhase): readonly string[] {
  return NightlordPhaseTacticalLabels[nightlordId][phase] ?? [];
}

function wrapSectDescriptionText(text: string, maxCharsPerLine: number): string {
  const normalized = text.trim();
  if (normalized.length <= maxCharsPerLine) return normalized;

  const breakPunctuation = "，。、；：,.;: ";
  const lines: string[] = [];
  let current = "";
  const chars = Array.from(normalized);

  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    const nextChar = chars[i + 1] ?? "";
    current += char;
    const shouldBreakAfterPunctuation = current.length >= 6 && breakPunctuation.includes(char);
    const shouldBreakAtWidth = current.length >= maxCharsPerLine && !breakPunctuation.includes(nextChar);
    const shouldBreak = shouldBreakAfterPunctuation || shouldBreakAtWidth;
    if (!shouldBreak) continue;

    lines.push(current.trim());
    current = "";
  }

  if (current) lines.push(current.trim());

  return lines.join("\n");
}
