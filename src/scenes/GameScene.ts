import Phaser from "phaser";
import type { HudState } from "./UIScene";
import { audio, type AudioPlayOptions, type SoundId } from "../audio/AudioManager";
import { Player, type FighterState } from "../entities/Player";
import { Enemy } from "../entities/Enemy";
import { VFXManager, type SkillPreviewVfx } from "../vfx/VFXManager";
import { getEnemyAnimatedArtRuntimeState } from "../assets/EnemyArt";
import { getVfxArtRuntimeState } from "../assets/VfxArt";
import {
  PlayerActionFrameCounts,
  PlayerFrameSize,
  PlayerSpriteScale,
  PlayerWeaponVariantManifestKey,
  getPlayerAnimationKey,
  getPlayerAnimationRepeat,
  getPlayerDirectionFromAngle,
  getPlayerFallbackFrameKey,
  getPlayerVisualAssetDirection,
  getPlayerWeaponVariantAnimationKey,
  getPlayerWeaponVariantCharacterId,
  getPlayerWeaponVariantFrameRate,
  getPlayerWeaponVariantTextureKey,
  getPlayerWeaponVariantForWeapon,
  getPlayerArtRuntimeState,
  getSelectedPlayerArtVariantId,
  isIntegratedPlayerWeaponVariantEntry,
  isPlayerAction,
  isPlayerArtVariantId,
  isPlayerDirection,
  recordCreatedPlayerWeaponVariantAnimations,
  recordQueuedPlayerWeaponVariantArtLoads,
  resolvePlayerWeaponVariantEntryUrl,
  setIntegratedPlayerWeaponVariantAnimationKeys,
  shouldLoadPlayerWeaponVariantArt,
  type PlayerAction,
  type PlayerArtVariantId,
  type PlayerDirection,
  type PlayerWeaponVariantManifest,
  type PlayerWeaponVariantManifestEntry,
} from "../assets/PlayerArt";
import {
  getDeferredArenaBackgroundTimeFrames,
  TimeOfDayFadeMs,
  TimeOfDayLabels,
  TimeOfDaySequence,
  TimeOfDayStageDurationMs,
  type ArenaBackgroundId,
  type TimeOfDayId,
} from "../assets/BackgroundArt";
import { Arena, type MapSpawnSelection } from "../arenas/Arena";
import { BambooArena } from "../arenas/BambooArena";
import { FrostArena } from "../arenas/FrostArena";
import { TilemapArena, type MapArtDebugEntry } from "../arenas/TilemapArena";
import { InputManager } from "../input/InputManager";
import type { InputAction } from "../input/InputManager";
import { isSceneLoaderBusy } from "../utils/SceneLoaderState";
import { CombatResolver, type CombatDamageSource, type DefeatedEnemyEvent } from "../combat/CombatResolver";
import {
  getAssassinAlpha,
  getBossSpecialMoveById,
  getBossSpecialCounterReward,
  getBossSpecialFollowupForPhase,
  getBossSpecialMoveDecision,
  getBossSpecialMoveForKind,
  getEnemyAttackRangeMultiplier,
  getEnemyChaseSpeedMultiplier,
  getEnemyChaseMoveAngle,
  getEnemyPoiseAfterRegen,
  getEnemyPostStrikeRetreatMs,
  getEnemyRallyPlan,
  getEnemyStrikeSpeedMultiplier,
  getEnemySummonPlan,
  getEnemyWindupMultiplier,
  isBossSpecialMoveInDistance,
  isStrikeRetreatEnemy,
  shouldArcherRetreat,
  shouldRaiderFeint,
  type BossPhase,
  type BossPhaseRuntime,
  type BossSpecialCounterMethod,
  type BossSpecialFollowupRuntime,
  type BossSpecialMoveRuntime,
} from "../combat/EnemyAI";
import { shouldSnapAttackFacingToTarget } from "../combat/CombatMath";
import { buildPlayerAttack } from "../combat/PlayerAttack";
import { getMartialInsightLabel } from "../combat/MartialInsights";
import { pickupInventoryItem } from "../combat/PlayerInventory";
import { getActiveDamageMultiplier, getActiveMoveSpeed } from "../combat/PlayerEffects";
import { applyItemEffectState } from "../combat/PlayerProgression";
import { applyOutOfCombatRegen, applyPlayerRegeneration } from "../combat/PlayerResources";
import {
  createEnemyTelegraphCue,
  createNearMissDodgeCue,
  createCombatClarityState,
  getAttackArcColor,
  getWeaponAttackReadabilityCue,
  getSkillPreviewColor,
  isEnemyInAttackArc,
  isEnemyInWeaponRange,
} from "../vfx/CombatClarity";
import { castSkillState, getShadowStepTarget } from "../combat/PlayerSkills";
import { WaveManager } from "../combat/WaveManager";
import {
  getTriggerInsightForBase,
  isTriggerInsightBase,
  resolveTriggerInsightParams,
  type TriggerInsightConfig,
  type TriggerInsightId,
  type TriggerType,
} from "../combat/TriggerInsights";
import {
  detectActiveHybrids,
  getActiveHybridEffects,
  getHybridHints,
  type ActiveHybrid,
  type HybridInsightEffects,
} from "../combat/HybridInsights";
import {
  getUltimateForSect,
  createUltimateState,
  addUltimateCharge,
  consumeUltimate,
  isUltimateOnCooldown,
  getUltimateChargeRatio,
  UltimateCooldownMs,
  type UltimateConfig,
  type UltimateState,
} from "../combat/UltimateSkillsLegacy";
import {
  createClutchState,
  updateClutchState,
  isClutchActive,
  getClutchBonuses,
  type ClutchState,
} from "../combat/ClutchFeedbackLegacy";
import {
  createHighlightTrackingState,
  updateHighlightTracking,
  recordHighlightMoment,
  getTopHighlights,
  recordClutchKill,
  recordUltimateKill,
  recordBossDefeat,
  type HighlightTrackingState,
  type HighlightType,
} from "../game/HighlightTrackingLegacy";
import { generateDefeatNarrative } from "../game/DefeatNarrative";
import { buildRunRecapData } from "../game/RunRecapLegacy";
import { playBossPhaseTransition } from "../vfx/BossPhaseTransition";
import { showScreenEffect } from "../vfx/ScreenEffects";
import {
  createChainState,
  decayChains,
  getChainDamageBonus,
  getChainPeaks,
  getChainReward,
  isChainSpecialActive,
  recordPerfectDodge,
  recordPerfectParry,
  type ChainState,
  type ChainType,
} from "../combat/PerfectChainRewards";
import { getLegacyTreasureEquippedLabels, getRelicLabel } from "../progression/Relics";
import {
  MaxRunTreasureSlots,
  RunTreasureConfigs,
  getRunTreasureBuildDescriptions,
  getRunTreasureConfig,
  getRunTreasureLabel,
  getRunTreasurePlaystyleLabel,
  getRunTreasureRarityPresentation,
  getRunTreasureRouteAffinityLabels,
  getRunTreasureSetProgressLabels,
  getRunTreasureSynergyLabels,
  type RunTreasureId,
} from "../progression/RunTreasures";
import {
  DefaultSafeZoneConfig,
  createSafeZoneConfigForBounds,
  createSafeZoneState,
  getDistanceFromSafeZoneEdge,
  getSafeZoneDamagePerSecond,
  getSafeZonePressureReadability,
  getSafeZoneSnapshot,
  isPointInsideSafeZone,
  type SafeZonePressureSeverity,
  type SafeZoneSnapshot,
  type SafeZoneState,
} from "../game/SafeZone";
import { createMapPingHudState, type MapPingHudState, type MapPingTarget } from "../game/MapPings";
import {
  createMapDensityTelemetry,
  type MapDensitySignal,
  type MapDensityTelemetry,
} from "../game/MapDensityTelemetry";
import {
  createLocalMultiplayerSimulation,
  stepLocalMultiplayerSimulation,
  type LocalMultiplayerSimulation,
  type LocalMultiplayerPoiState,
  type SimulatedPlayerTargetKind,
  type SimulatedPlayerTarget,
} from "../game/LocalMultiplayerSimulation";
import {
  MultiplayerRoomClient,
  applyMultiplayerRoomToken,
  createMultiplayerDebugConfig,
  createMultiplayerLobbyRoom,
  fetchMultiplayerLobbyRooms,
  type MultiplayerDebugConfig,
  type MultiplayerDebugHudState,
  type MultiplayerLobbyRoomSummary,
  type MultiplayerRemoteInterpolationMode,
} from "../game/MultiplayerRoomClient";
import type {
  AuthoritativeMatchEvent,
  AuthoritativeServerSnapshot,
  ServerActiveSkillEffectKind,
  ServerActiveSkillEffectState,
  ServerEnemyState,
  ServerEnemyStatus,
  ServerLootDropState,
  ServerPlayerState,
  ServerPlayerStatus,
  ServerPoiState,
  ServerPoiStatus,
} from "../server/AuthoritativeMatch";
import {
  PlayerConfig,
  EnemyConfigs,
  GuardConfig,
  StaggerConfig,
  ArenaConfig,
  Levels,
  WeaponConfigs,
  WeaponKinds,
  QiAttack,
  SkillConfigs,
  ItemConfigs,
  ItemEffects,
  ItemUseCooldownMs,
  DefaultItemBar,
  getEnemyEliteVariantConfig,
  isCoreSupplyItem,
  type AttackSpec,
  type ArenaKind,
  type EnemyKind,
  type ItemId,
  type SkillId,
  type WeaponKind,
} from "../config/GameConfig";
import {
  EmptySkillRewardOfferHistory,
  MaxSkillUpgradeLevel,
  createInitialSkillBar,
  getSkillUpgradeLevel,
  getSkillUpgradeRuntime,
} from "../combat/SkillLoadout";
import {
  createSkillSynergyState,
  formatSkillSynergyHudLabels,
  getSkillSynergyActivationChange,
  getSkillSynergyRuntime,
  type SkillSynergyCategory,
  type SkillSynergyState,
} from "../combat/SkillSynergies";
import { RunEncounterCount, type EncounterNodeId, type EncounterRewardKind } from "../game/EncounterConfig";
import { getNightlordCommercialPhaseDesign, getNightlordFailureRecap, type NightlordId } from "../game/NightlordConfig";
import { getNightlordTrialPreset, type NightlordTrialId } from "../game/NightlordTrials";
import {
  createNightlordMechanicState,
  getNightlordMechanic,
  getNightlordPhaseTransition,
  type NightlordMechanicState,
} from "../game/NightlordMechanics";
import { computeRunScore, type RunScoreBreakdown, type RunScoreInput } from "../game/RunScoring";
import { createHighlightMoment, type HighlightMoment, type RunRecapData } from "../game/RunRecapLegacy";
import {
  createCombatMomentCue,
  createOpeningHookState,
  createRunTensionState,
  type CombatMomentCue,
} from "../game/RetentionLoop";
import {
  createFirstRunOnboardingState,
  getFirstRunOnboardingSnapshot,
  recordFirstRunOnboardingSignal,
  saveFirstRunOnboardingState,
  type FirstRunOnboardingSignal,
  type FirstRunOnboardingState,
} from "../game/FirstRunOnboarding";
import { showGameErrorFallback } from "../game/ErrorFallback";
import { getSimulatedErrorFallbackMode, isExplicitDebugMode } from "../game/RuntimeFlags";
import {
  createBuildIdentitySummary,
  createCombatJuiceCue,
  shouldCelebrateChainTier,
  type BuildIdentitySummary,
} from "../game/CombatJuice";
import { getCharacterBuildFantasyLabels, getCharacterIdentity } from "../game/CharacterIdentity";
import { computeAsyncSocialStats, markWeeklyChallengeComplete, recordRunToHistory } from "../game/AsyncSocial";
import {
  applyDailyChallengeSafeZoneModifier,
  getSelectedDailyChallenge,
  recordDailyChallengeAttempt,
} from "../game/DailyChallenge";
import {
  createCoopSynergyState,
  getCoopSummary,
  recordCoopEvent,
  type CoopAction,
  type CoopSynergyState,
} from "../game/CoopSynergyRewards";
import { parseSectId, SectBuildConfigs, SectBuildStorageKey } from "../progression/SectBuilds";

const SkillInputActions: InputAction[] = ["skill1", "skill2", "skill3", "skill4", "skill5", "skill6"];
const MultiplayerLobbyRefreshDebounceMs = 140;
const MultiplayerRewardedMatchStoragePrefix = "ink-wuxia-multiplayer-rewarded:";
const MultiplayerPlayerSpriteYOffset = -7;
const MultiplayerPlayerFootRingYOffset = 17;
const MultiplayerPlayerMovementEpsilonSq = 0.36;
const MultiplayerPlayerAttackVisualMs = 360;
const NetworkPlaytestPassiveMessages = new Set(["联机测试", "等待服务器"]);

type SimulatedPlayerVisual = {
  ring: Phaser.GameObjects.Arc;
  body: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
};

type PoiControlVisual = {
  ring: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
};

type MultiplayerPlayerVisual = {
  ring: Phaser.GameObjects.Ellipse;
  body: Phaser.GameObjects.Arc;
  sprite: Phaser.GameObjects.Sprite;
  label: Phaser.GameObjects.Text;
  healthBack: Phaser.GameObjects.Rectangle;
  healthFill: Phaser.GameObjects.Rectangle;
  lastX: number;
  lastY: number;
  lastFacing: number;
  lastAnimationKey: string;
  lastProcessedAttackSequence: number;
  attackActionUntilMs: number;
};

type MultiplayerPoiVisual = {
  ring: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
};

type MultiplayerEnemyVisual = {
  ring: Phaser.GameObjects.Arc;
  body: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
  healthBack: Phaser.GameObjects.Rectangle;
  healthFill: Phaser.GameObjects.Rectangle;
  lastHealth: number;
  lastStatus: ServerEnemyState["status"];
};

type MultiplayerLootVisual = {
  ring: Phaser.GameObjects.Arc;
  body: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
};

type MultiplayerSkillEffectVisual = {
  ring: Phaser.GameObjects.Arc;
  core: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
};

type SkillScalar = number | ((enemy: Enemy) => number);

type SkillHitOptions = {
  damageMultiplier?: SkillScalar;
  poiseMultiplier?: SkillScalar;
  knockbackMultiplier?: SkillScalar;
  staggerMs?: SkillScalar;
  attackDelayMs?: SkillScalar;
  pullStrength?: SkillScalar;
  onHit?: (enemy: Enemy) => void;
};

type RunCombatStats = {
  totalDamageDealt: number;
  criticalHitCount: number;
  skillUses: number;
  skillHits: number;
  damageTaken: number;
  nearDeathCount: number;
  blockAttempts: number;
  effectiveBlocks: number;
  dodgeAttempts: number;
  dodgeSuccesses: number;
  perfectDodgeCount: number;
  perfectParryCount: number;
  ultimateUses: number;
  itemsUsed: number;
  startedAtMs: number;
};

type NightlordTransitionHud = {
  title: string;
  subtitle: string;
  detail: string;
  untilMs: number;
};

type ActiveCombatMomentCue = CombatMomentCue & {
  untilMs: number;
};

type EnemyHitMemory = {
  count: number;
  lastAtMs: number;
};

type NightlordCombatStats = {
  trialId: NightlordTrialId | null;
  trialLabel: string;
  trialIntentLabel: string;
  trialStartedAtMs: number;
  specialCasts: Record<string, number>;
  comboFollowups: Record<string, number>;
  counterRewards: Record<string, number>;
  counterMethods: Record<string, number>;
  playerHitsBySource: Record<string, number>;
  playerDamageBySource: Record<string, number>;
  phaseStats: Record<number, NightlordCombatPhaseStats>;
  punishWindows: Array<{
    bossKind: EnemyKind;
    specialMove: string;
    phase: number;
    durationMs: number;
    damageMultiplier: number;
    poiseMultiplier: number;
    counterRewarded: boolean;
  }>;
  punishHitsLanded: number;
  punishDamageDealt: number;
  lowestQi: number | null;
  zeroQiEvents: number;
  wasQiEmpty: boolean;
  recentEvents: NightlordCombatEvent[];
  playerHitsTaken: number;
  playerDamageTaken: number;
  deathReasons: string[];
};

type NightlordCombatPhaseStats = {
  specialCasts: number;
  comboFollowups: number;
  counterRewards: number;
  punishWindows: number;
  punishHitsLanded: number;
  punishDamageDealt: number;
  playerHitsTaken: number;
  playerDamageTaken: number;
};

type NightlordCombatEvent = {
  timeMs: number;
  phase: number;
  label: string;
};

type NightlordTrialCalibration = {
  riskLevel: "none" | "stable" | "watch" | "hot";
  summaryLabel: string;
  counterRate: number;
  punishConversionRate: number;
  topThreatLabel: string;
  notes: string[];
};

type NightlordCounterplayTuning = {
  labels: string[];
  counterBonusPunishMs: number;
  counterDamageMultiplierBonus: number;
  counterPoiseMultiplierBonus: number;
  qiRestoreBonus: number;
  punishWindowMultiplier: number;
  followupDelayMultiplier: number;
  followupDurationMultiplier: number;
  followupRadiusMultiplier: number;
  followupDamageMultiplier: number;
  followupQiDrainMultiplier: number;
};

type NightlordHudCues = {
  battlefieldId: string;
  bossPhase: number;
  phaseLabel: string;
  routeEchoLabel: string;
  counterplayLabel: string;
  punishLabel: string;
  trialCalibrationLabel: string;
};

const NeutralNightlordCounterplayTuning: NightlordCounterplayTuning = {
  labels: [],
  counterBonusPunishMs: 0,
  counterDamageMultiplierBonus: 0,
  counterPoiseMultiplierBonus: 0,
  qiRestoreBonus: 0,
  punishWindowMultiplier: 1,
  followupDelayMultiplier: 1,
  followupDurationMultiplier: 1,
  followupRadiusMultiplier: 1,
  followupDamageMultiplier: 1,
  followupQiDrainMultiplier: 1,
};

function createNightlordCombatStats(): NightlordCombatStats {
  return {
    trialId: null,
    trialLabel: "",
    trialIntentLabel: "",
    trialStartedAtMs: 0,
    specialCasts: {},
    comboFollowups: {},
    counterRewards: {},
    counterMethods: {},
    playerHitsBySource: {},
    playerDamageBySource: {},
    phaseStats: {},
    punishWindows: [],
    punishHitsLanded: 0,
    punishDamageDealt: 0,
    lowestQi: null,
    zeroQiEvents: 0,
    wasQiEmpty: false,
    recentEvents: [],
    playerHitsTaken: 0,
    playerDamageTaken: 0,
    deathReasons: [],
  };
}

function createNightlordCombatPhaseStats(): NightlordCombatPhaseStats {
  return {
    specialCasts: 0,
    comboFollowups: 0,
    counterRewards: 0,
    punishWindows: 0,
    punishHitsLanded: 0,
    punishDamageDealt: 0,
    playerHitsTaken: 0,
    playerDamageTaken: 0,
  };
}

function roundBossMultiplier(value: number): number {
  return Number(value.toFixed(2));
}

function createRunCombatStats(startedAtMs = 0): RunCombatStats {
  return {
    totalDamageDealt: 0,
    criticalHitCount: 0,
    skillUses: 0,
    skillHits: 0,
    damageTaken: 0,
    nearDeathCount: 0,
    blockAttempts: 0,
    effectiveBlocks: 0,
    dodgeAttempts: 0,
    dodgeSuccesses: 0,
    perfectDodgeCount: 0,
    perfectParryCount: 0,
    ultimateUses: 0,
    itemsUsed: 0,
    startedAtMs,
  };
}

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private playerArtVariantId: PlayerArtVariantId = getSelectedPlayerArtVariantId();
  private inputMgr!: InputManager;
  private enemies: Enemy[] = [];
  private enemyGroup!: Phaser.Physics.Arcade.Group;
  private vfx!: VFXManager;
  private arenaObj!: Arena;
  private currentBackgroundId: ArenaBackgroundId | null = null;
  private currentTimeOfDay: TimeOfDayId = "dawn";
  private timeOfDayIndex = 0;
  private nextTimeOfDayAt = 0;
  private combat!: CombatResolver;
  private waveMgr!: WaveManager;
  private playerSpawnSelection!: MapSpawnSelection;
  private safeZone!: SafeZoneState;
  private safeZoneGraphics!: Phaser.GameObjects.Graphics;
  private nextSafeZonePulseAt = 0;
  private nightlordArenaGraphics: Phaser.GameObjects.Graphics | null = null;
  private nextNightlordArenaPulseAt = 0;
  private nextNightlordArenaHazardAt = 0;
  private localMultiplayer: LocalMultiplayerSimulation | null = null;
  private simulatedPlayerVisuals = new Map<string, SimulatedPlayerVisual>();
  private poiControlVisuals = new Map<string, PoiControlVisual>();
  private multiplayerDebugConfig: MultiplayerDebugConfig | null = null;
  private multiplayerClient: MultiplayerRoomClient | null = null;
  private multiplayerLobbyRooms: MultiplayerLobbyRoomSummary[] = [];
  private multiplayerLobbyLoading = false;
  private multiplayerLobbyCreating = false;
  private multiplayerLobbyError: string | null = null;
  private multiplayerLobbySelectedRoomId: string | null = null;
  private multiplayerLobbyLastUpdatedAtMs: number | null = null;
  private multiplayerLobbyRequestAbortController: AbortController | null = null;
  private multiplayerLobbyCreateAbortController: AbortController | null = null;
  private nextMultiplayerLobbyRefreshAt = 0;
  private multiplayerLobbyRefreshTimer: Phaser.Time.TimerEvent | null = null;
  private multiplayerSafeZoneGraphics: Phaser.GameObjects.Graphics | null = null;
  private multiplayerCameraTarget: Phaser.GameObjects.Arc | null = null;
  private multiplayerPlayerVisuals = new Map<string, MultiplayerPlayerVisual>();
  private multiplayerPoiVisuals = new Map<string, MultiplayerPoiVisual>();
  private multiplayerEnemyVisuals = new Map<string, MultiplayerEnemyVisual>();
  private multiplayerLootVisuals = new Map<string, MultiplayerLootVisual>();
  private multiplayerSkillEffectVisuals = new Map<string, MultiplayerSkillEffectVisual>();
  private pendingMultiplayerLootClaims = new Set<string>();
  private pendingMultiplayerPoiInteractions = new Set<string>();
  private pendingMultiplayerRevives = new Set<string>();
  private pendingMultiplayerRewardClaims = new Set<string>();
  private nextMultiplayerInputAt = 0;
  private nextMultiplayerPingAt = 0;
  private nextMultiplayerLootClaimAt = 0;
  private nextMultiplayerPoiInteractionAt = 0;
  private nextMultiplayerReviveAt = 0;
  private persistedMultiplayerRewardMatchIds = new Set<string>();
  private nextNetworkPlaytestQiRequestAt = 0;
  private nextNetworkPlaytestSkillRequestAt = 0;
  private firstRunOnboarding: FirstRunOnboardingState = createFirstRunOnboardingState();
  private message = "墨影江湖";
  private gameOver = false;
  private gameOverClick = false;
  private resting = false;
  private arena = new Phaser.Geom.Rectangle(ArenaConfig.x, ArenaConfig.y, ArenaConfig.width, ArenaConfig.height);
  private hudDirty = true;
  private hudFrameCounter = 0;
  private guMarks = new Map<Enemy, number>();
  private nextMobilitySynergyDashAt = 0;
  private itemUseCooldownUntil = 0;
  private itemEffectUntilById: Partial<Record<ItemId, number>> = {};
  private activeTriggers: TriggerInsightConfig[] = [];
  private triggerByType: Partial<Record<TriggerType, TriggerInsightConfig>> = {};
  private activeHybrids: ActiveHybrid[] = [];
  private activeHybridEffects: HybridInsightEffects = {};
  private clutchState: ClutchState = createClutchState();
  private highlightState: HighlightTrackingState = createHighlightTrackingState();
  private clarityState = createCombatClarityState();
  private skillPreviewGraphics: SkillPreviewVfx | null = null;
  private previewSkillSlot: number | null = null;
  private previewSkillWasDown = false;
  private chainState: ChainState = createChainState();
  private killChainCount = 0;
  private lastKillAtMs = 0;
  private lastEliteClearAtMs = 0;
  private ultimateConfig: UltimateConfig | null = null;
  private ultimateState: UltimateState = createUltimateState(1);
  private ultimateDamageTakenBank = 0;
  private nextPassiveUltimateChargeAt = 0;
  private dodgeHeavyBuffUntil = 0;
  private dodgeLightRangeDoubleUntil = 0;
  private returningWindReady = false;
  private nextHeavyFreeFromChain = false;
  private diamondChainSlowTriggeredAt = 0;
  private inkEchoUntil = 0;
  private lastPerfectDodgeAt = 0;
  private lastNearMissDodgeAt = 0;
  private lastHeartbeatAt = 0;
  private runCombatStats: RunCombatStats = createRunCombatStats();
  private lastPlayerPosition = { x: 0, y: 0 };
  private runDistanceMoved = 0;
  private nearDeathArmed = true;
  private enemyHitMemory = new Map<Enemy, EnemyHitMemory>();
  private pendingCriticalEnemies = new WeakSet<Enemy>();
  private highlightMoments: HighlightMoment[] = [];
  private lastRunScore: RunScoreBreakdown | null = null;
  private lastRunRecap: RunRecapData | null = null;
  private nightlordMechanicState: NightlordMechanicState = createNightlordMechanicState();
  private nightlordTransitionHud: NightlordTransitionHud = { title: "", subtitle: "", detail: "", untilMs: 0 };
  private combatMomentCue: ActiveCombatMomentCue | null = null;
  private shadowCloneEnemy: Enemy | null = null;
  private shadowCloneBoss: Enemy | null = null;
  private shadowCloneLink: Phaser.GameObjects.Graphics | null = null;
  private bloodSacrificeAdds = new Set<Enemy>();
  private nextBloodShieldFlashAt = 0;
  private sealedSkillSlots = new Set<number>();
  private sealBreakProgress = 0;
  private announcedHybridLabels = new Set<string>();
  private coopState: CoopSynergyState = createCoopSynergyState();
  private nightlordCombatStats: NightlordCombatStats = createNightlordCombatStats();
  private testAimOverrideUntil = 0;
  private testAimOverrideAngle = 0;
  private suppressPointerAttackUntilRelease = false;
  private suppressPointerAttackUntilTime = 0;
  private pendingPlayerWeaponVariantTextureKeys = new Set<string>();
  private pendingPlayerWeaponVariantEntries = new Map<string, PlayerWeaponVariantManifestEntry>();
  private loadingPlayerWeaponVariantArt = false;
  private playerWeaponVariantArtRetryScheduled = false;
  private deferredBackgroundFrameLoading = false;
  private deferredBackgroundFrameRetryScheduled = false;
  private readonly handleEnemyDead = (event?: DefeatedEnemyEvent) => {
    try {
      this.player.qi = Math.min(this.player.maxQi, this.player.qi + 10);
      this.vfx?.showCounterText(this.player.body.x, this.player.body.y - 48, "+内力");

      // 记录高光时刻
      const healthRatio = this.player.maxHealth > 0 ? this.player.health / this.player.maxHealth : 0;
      const now = this.time.now;

      // 残血击杀
      if (healthRatio <= 0.15 && event) {
        const enemyType = event.isBoss ? "Boss" : event.wasElite ? "精英" : "敌人";
        this.highlightState = recordClutchKill(this.highlightState, healthRatio, enemyType, now);
      }

      // 绝学击杀
      if (event?.source === "ultimate") {
        this.highlightState = recordUltimateKill(this.highlightState, 1, this.ultimateConfig?.label ?? "绝学", now);
      }

      // Boss无伤击杀（在Boss死亡时检查）
      if (event?.isBoss && !this.highlightState.bossEncounterTookDamage) {
        this.highlightState = recordBossDefeat(this.highlightState, event.kind, now);
      }

      this.applyKillChainReward(event);
      this.applyEliteDeathClear(event);
      this.waveMgr.checkWaveClear(this.gameOver);
    } catch (error) {
      console.error("handleEnemyDead error:", error);
      // 确保至少恢复内力，防止游戏卡住
      try {
        this.player.qi = Math.min(this.player.maxQi, this.player.qi + 10);
      } catch (e) {
        console.error("Failed to restore qi:", e);
      }
    }
  };
  private readonly handlePlayerWeaponVariantArtRequested = (weapon: WeaponKind) => {
    this.ensurePlayerWeaponVariantArt(weapon);
  };
  private readonly handleHudOnboardingSkip = () => {
    this.recordFirstRunOnboardingSignal("skip");
  };

  constructor() {
    super("GameScene");
  }

  create() {
    this.enemies.length = 0;
    this.gameOver = false;
    this.gameOverClick = false;
    this.resting = false;
    this.hudDirty = true;
    this.hudFrameCounter = 0;
    this.guMarks.clear();
    this.nextMobilitySynergyDashAt = 0;
    this.itemUseCooldownUntil = 0;
    this.itemEffectUntilById = {};
    this.activeTriggers = [];
    this.triggerByType = {};
    this.activeHybrids = [];
    this.activeHybridEffects = {};
    this.clutchState = createClutchState();
    this.chainState = createChainState();
    this.killChainCount = 0;
    this.lastKillAtMs = 0;
    this.lastEliteClearAtMs = 0;
    this.ultimateConfig = null;
    this.ultimateState = createUltimateState(1);
    this.ultimateDamageTakenBank = 0;
    this.nextPassiveUltimateChargeAt = 0;
    this.dodgeHeavyBuffUntil = 0;
    this.dodgeLightRangeDoubleUntil = 0;
    this.returningWindReady = false;
    this.nextHeavyFreeFromChain = false;
    this.diamondChainSlowTriggeredAt = 0;
    this.inkEchoUntil = 0;
    this.lastPerfectDodgeAt = 0;
    this.lastNearMissDodgeAt = 0;
    this.lastHeartbeatAt = 0;
    this.runCombatStats = createRunCombatStats(this.time.now);
    this.lastPlayerPosition = { x: 0, y: 0 };
    this.runDistanceMoved = 0;
    this.nearDeathArmed = true;
    this.enemyHitMemory.clear();
    this.pendingCriticalEnemies = new WeakSet<Enemy>();
    this.highlightMoments = [];
    this.lastRunScore = null;
    this.lastRunRecap = null;
    this.nextNightlordArenaHazardAt = 0;
    this.nightlordMechanicState = createNightlordMechanicState();
    this.nightlordTransitionHud = { title: "", subtitle: "", detail: "", untilMs: 0 };
    this.combatMomentCue = null;
    this.shadowCloneEnemy = null;
    this.shadowCloneBoss = null;
    this.shadowCloneLink?.destroy();
    this.shadowCloneLink = null;
    this.bloodSacrificeAdds.clear();
    this.nextBloodShieldFlashAt = 0;
    this.sealedSkillSlots.clear();
    this.sealBreakProgress = 0;
    this.announcedHybridLabels.clear();
    this.coopState = createCoopSynergyState();
    this.nightlordCombatStats = createNightlordCombatStats();
    this.testAimOverrideUntil = 0;
    this.testAimOverrideAngle = 0;
    this.suppressPointerAttackUntilRelease = false;
    this.suppressPointerAttackUntilTime = 0;
    this.pendingPlayerWeaponVariantTextureKeys.clear();
    this.pendingPlayerWeaponVariantEntries.clear();
    this.loadingPlayerWeaponVariantArt = false;
    this.playerWeaponVariantArtRetryScheduled = false;
    this.deferredBackgroundFrameLoading = false;
    this.deferredBackgroundFrameRetryScheduled = false;
    this.playerArtVariantId = getSelectedPlayerArtVariantId();
    this.destroySimulatedPlayerVisuals();
    this.destroyPoiControlVisuals();
    this.multiplayerClient?.disconnect();
    this.multiplayerClient = null;
    this.destroyMultiplayerDebugVisuals();
    this.multiplayerDebugConfig = createMultiplayerDebugConfig();
    this.multiplayerLobbyRooms = [];
    this.multiplayerLobbyLoading = false;
    this.multiplayerLobbyCreating = false;
    this.multiplayerLobbyError = null;
    this.multiplayerLobbySelectedRoomId = null;
    this.multiplayerLobbyLastUpdatedAtMs = null;
    this.multiplayerLobbyRequestAbortController?.abort();
    this.multiplayerLobbyRequestAbortController = null;
    this.multiplayerLobbyCreateAbortController?.abort();
    this.multiplayerLobbyCreateAbortController = null;
    this.clearScheduledMultiplayerLobbyRefresh();
    this.nextMultiplayerLobbyRefreshAt = 0;
    this.nextMultiplayerInputAt = 0;
    this.nextMultiplayerPingAt = 0;
    this.nextMultiplayerLootClaimAt = 0;
    this.nextMultiplayerReviveAt = 0;
    this.nextNetworkPlaytestQiRequestAt = 0;
    this.nextNetworkPlaytestSkillRequestAt = 0;
    this.firstRunOnboarding = createFirstRunOnboardingState();
    this.pendingMultiplayerLootClaims.clear();
    this.pendingMultiplayerPoiInteractions.clear();
    this.pendingMultiplayerRevives.clear();
    this.pendingMultiplayerRewardClaims.clear();
    this.localMultiplayer = null;
    this.timeOfDayIndex = 0;
    this.currentTimeOfDay = TimeOfDaySequence[this.timeOfDayIndex];
    this.nextTimeOfDayAt = this.time.now + TimeOfDayStageDurationMs;
    this.vfx = new VFXManager(this);
    this.safeZone = createSafeZoneState(
      applyDailyChallengeSafeZoneModifier(
        createSafeZoneConfigForBounds(this.arena, DefaultSafeZoneConfig),
        getSelectedDailyChallenge(),
      ),
      this.time.now,
    );
    this.safeZoneGraphics = this.add.graphics().setDepth(-2);
    this.nextSafeZonePulseAt = 0;

    this.enemyGroup = this.physics.add.group();
    this.waveMgr = new WaveManager({
      scene: this,
      enemies: this.enemies,
      enemyGroup: this.enemyGroup,
      vfx: this.vfx,
      markHudDirty: () => {
        this.hudDirty = true;
      },
      getMessage: () => this.message,
      getNightlordCombatRecap: () => this.getNightlordCombatRecapLine(),
      getHybridHintLabels: (rewardKind) => getHybridHints(this.player?.martialInsights ?? [], rewardKind),
      onMartialInsightApplied: () => this.refreshProgressionIntegrations(),
      onHighlight: (type, label, description) => this.addHighlight(type, label, description),
      onRunCleared: (relicSummary) => this.finalizeRunEnd(true, "夜尽天明", relicSummary),
      setMessage: (msg) => {
        this.message = msg;
      },
      setGameOver: (v) => {
        this.gameOver = v;
      },
      setResting: (v) => {
        this.resting = v;
      },
    });

    const levelInfo = this.waveMgr.initLevel();
    this.message = levelInfo.name;
    this.currentBackgroundId = levelInfo.background;

    this.physics.world.setBounds(this.arena.x, this.arena.y, this.arena.width, this.arena.height);
    this.createArena(levelInfo.arena, levelInfo.background);
    this.waveMgr.setRouteAnchors(this.arenaObj.getRouteAnchors());
    this.waveMgr.setNavigationProbe((x, y) => this.arenaObj.isPointWalkable(x, y));
    this.waveMgr.setSafeZoneSnapshot(getSafeZoneSnapshot(this.safeZone, this.time.now));
    const debugSpawnIndex = this.consumeDebugSpawnIndex();
    this.playerSpawnSelection = this.arenaObj.getPlayerSpawnSelection({
      preferredId: debugSpawnIndex === undefined && !this.isNetworkPlaytestMode() ? "solo_start" : undefined,
      seed: this.waveMgr.runSeed,
      preferredIndex: debugSpawnIndex,
    });
    const spawn = this.playerSpawnSelection.position;
    this.player = new Player(this, spawn.x, spawn.y, this.playerArtVariantId);
    if (this.isNetworkPlaytestMode()) {
      this.player.body.setVisible(false);
      this.multiplayerCameraTarget = this.add.circle(spawn.x, spawn.y, 1, 0x000000, 0).setVisible(false);
      this.cameras.main.startFollow(this.multiplayerCameraTarget, true, 0.16, 0.16);
    } else {
      this.cameras.main.startFollow(this.player.body, true, 0.08, 0.08);
    }
    this.cameras.main.setBounds(this.arena.x, this.arena.y, this.arena.width, this.arena.height);
    this.cameras.main.setZoom(1.25);
    this.preloadInitialMapArt(spawn.x, spawn.y);
    this.input.mouse?.disableContextMenu();
    this.inputMgr = new InputManager(this);
    this.waveMgr.setPlayer(this.player);
    this.player.weapon = getStoredSectStartingWeapon();
    this.player.blade.setFillStyle(WeaponConfigs[this.player.weapon].bladeColor);
    this.ensurePlayerWeaponVariantArt(this.player.weapon);
    this.refreshProgressionIntegrations();
    this.lastPlayerPosition = { x: this.player.body.x, y: this.player.body.y };

    this.combat = new CombatResolver({
      scene: this,
      player: this.player,
      enemies: this.enemies,
      enemyGroup: this.enemyGroup,
      vfx: this.vfx,
      inputMgr: this.inputMgr,
      markHudDirty: () => {
        this.hudDirty = true;
      },
      onPlayerDeath: (reason) => {
        const relicAward = this.waveMgr.recordRunRelicProgress(false);
        const defeatReason = reason ?? "败于乱刃";
        this.finalizeRunEnd(false, defeatReason, relicAward.summary);
        this.gameOver = true;
        this.hudDirty = true;
        audio.play("defeat", this.soundAt(this.player.body.x));
        audio.play(this.getPlayerDeathCrySoundId(), this.soundAt(this.player.body.x, 0.76));
      },
      getPlayerHurtCrySoundId: () => this.getPlayerHurtCrySoundId(),
      onBossSpecialCounter: (enemy, special, method) => this.applyBossSpecialCounterReward(enemy, special, method),
      onPlayerHit: (enemy, bossSpecial, appliedDamage) => {
        this.recordNightlordPlayerHit(enemy, bossSpecial, appliedDamage);
        this.handlePlayerDamaged(enemy, appliedDamage);
      },
      onEnemyDamaged: (enemy, appliedDamage, inBossPunishWindow, source) => {
        this.recordNightlordEnemyDamaged(enemy, appliedDamage, inBossPunishWindow);
        this.handleEnemyDamaged(enemy, appliedDamage, source);
      },
      onEnemyStaggered: (enemy, source) => this.handleEnemyStaggered(enemy, source),
      onPlayerPerfectParry: (enemy, bossSpecial) => this.handlePerfectParry(enemy, bossSpecial),
      onPlayerPerfectDodge: (enemy, bossSpecial) => this.handlePerfectDodge(enemy, bossSpecial),
      onPlayerNearMissDodge: (enemy, bossSpecial) => this.handleNearMissDodge(enemy, bossSpecial),
      onPlayerBlock: (enemy, bossSpecial, perfect) => this.handlePlayerBlock(enemy, bossSpecial, perfect),
      getPlayerDamageMultiplier: (enemy, source) => this.getIntegratedDamageMultiplier(enemy, source),
      getPlayerPoiseDamageMultiplier: (enemy, source) => this.getIntegratedPoiseDamageMultiplier(enemy, source),
      getParryWindowMs: () => this.getIntegratedParryWindowMs(),
      shouldSpendGuardPoise: (enemy, bossSpecial) => this.shouldSpendGuardPoise(enemy, bossSpecial),
    });

    this.physics.add.collider(this.player.body, this.enemyGroup);
    const collisionLayer = this.arenaObj.getCollisionLayer();
    if (collisionLayer) {
      this.physics.add.collider(this.player.body, collisionLayer);
      this.physics.add.collider(this.enemyGroup, collisionLayer);
    }
    if (this.isNetworkPlaytestMode()) {
      this.message = "联机测试";
    } else {
      this.waveMgr.spawnWave(this.consumeDebugStartWaveNumber());
      this.initLocalMultiplayerSimulation();
    }
    this.initMultiplayerDebugClient();
    if (!this.isNetworkPlaytestMode()) {
      this.time.delayedCall(1200, () => (this.message = ""));
    }
    this.game.events.on("hud:skill-click", this.handleHudSkillClick, this);
    this.game.events.on("hud:item-click", this.handleHudItemClick, this);
    this.game.events.on("hud:pointer-consumed", this.handleHudPointerConsumed, this);
    this.game.events.on("hud:lobby-refresh", this.handleHudLobbyRefresh, this);
    this.game.events.on("hud:lobby-create", this.handleHudLobbyCreate, this);
    this.game.events.on("hud:lobby-join", this.handleHudLobbyJoin, this);
    this.game.events.on("hud:lobby-ready", this.handleHudLobbyReady, this);
    this.game.events.on("hud:lobby-start", this.handleHudLobbyStart, this);
    this.game.events.on("hud:multiplayer-reward-claim", this.handleHudMultiplayerRewardClaim, this);
    this.game.events.on("hud:onboarding-skip", this.handleHudOnboardingSkip, this);
    this.events.on("enemy:dead", this.handleEnemyDead, this);
    this.events.on("player:weapon-variant-art-requested", this.handlePlayerWeaponVariantArtRequested, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
    this.input.once("pointerdown", () => {
      audio.resume();
      audio.startMusic();
    });
    this.time.delayedCall(240, () => this.startDeferredPresentationAssetLoad());
    if (import.meta.env.DEV && getSimulatedErrorFallbackMode() === "runtime") {
      this.time.delayedCall(260, () => {
        showGameErrorFallback("runtime", new Error("Simulated runtime failure for commercial shell smoke."));
      });
    }
  }

  private startDeferredPresentationAssetLoad() {
    this.vfx?.startDeferredCombatArtLoad();
    this.startDeferredBackgroundFrameLoad();
  }

  private recordFirstRunOnboardingSignal(signal: FirstRunOnboardingSignal) {
    const next = recordFirstRunOnboardingSignal(this.firstRunOnboarding, signal);
    if (next === this.firstRunOnboarding) return;
    this.firstRunOnboarding = next;
    saveFirstRunOnboardingState(next);
    this.hudDirty = true;
  }

  private syncFirstRunOnboardingContext(
    nightlordObjective: ReturnType<WaveManager["getMapNightlordObjectiveHudState"]>,
    isNightlord: boolean,
  ) {
    const currentStepId = getFirstRunOnboardingSnapshot(this.firstRunOnboarding).stepId;
    if ((nightlordObjective.active || isNightlord) && currentStepId === "routeChoice") {
      this.recordFirstRunOnboardingSignal("routeChoice");
    }
  }

  private startDeferredBackgroundFrameLoad() {
    if (this.deferredBackgroundFrameLoading) return;
    const backgroundId = this.currentBackgroundId;
    if (!backgroundId) return;
    const frames = getDeferredArenaBackgroundTimeFrames(backgroundId).filter(
      (frame) => !this.textures.exists(frame.key),
    );
    if (frames.length === 0) return;
    if (isSceneLoaderBusy(this)) {
      this.scheduleDeferredBackgroundFrameRetry();
      return;
    }

    this.deferredBackgroundFrameLoading = true;
    for (const frame of frames) {
      this.load.image(frame.key, frame.url);
    }
    this.load.once("complete", () => {
      this.deferredBackgroundFrameLoading = false;
      const remaining = getDeferredArenaBackgroundTimeFrames(backgroundId).some(
        (frame) => !this.textures.exists(frame.key),
      );
      if (remaining) this.startDeferredBackgroundFrameLoad();
    });
    this.load.start();
  }

  private scheduleDeferredBackgroundFrameRetry() {
    if (this.deferredBackgroundFrameRetryScheduled) return;
    this.deferredBackgroundFrameRetryScheduled = true;
    this.time.delayedCall(180, () => {
      this.deferredBackgroundFrameRetryScheduled = false;
      this.startDeferredBackgroundFrameLoad();
    });
  }

  private shutdown() {
    this.game.events.off("hud:skill-click", this.handleHudSkillClick, this);
    this.game.events.off("hud:item-click", this.handleHudItemClick, this);
    this.game.events.off("hud:pointer-consumed", this.handleHudPointerConsumed, this);
    this.game.events.off("hud:lobby-refresh", this.handleHudLobbyRefresh, this);
    this.game.events.off("hud:lobby-create", this.handleHudLobbyCreate, this);
    this.game.events.off("hud:lobby-join", this.handleHudLobbyJoin, this);
    this.game.events.off("hud:lobby-ready", this.handleHudLobbyReady, this);
    this.game.events.off("hud:lobby-start", this.handleHudLobbyStart, this);
    this.game.events.off("hud:multiplayer-reward-claim", this.handleHudMultiplayerRewardClaim, this);
    this.game.events.off("hud:onboarding-skip", this.handleHudOnboardingSkip, this);
    this.multiplayerLobbyRequestAbortController?.abort();
    this.multiplayerLobbyRequestAbortController = null;
    this.multiplayerLobbyCreateAbortController?.abort();
    this.multiplayerLobbyCreateAbortController = null;
    this.clearScheduledMultiplayerLobbyRefresh();
    this.events.off("enemy:dead", this.handleEnemyDead, this);
    this.events.off("player:weapon-variant-art-requested", this.handlePlayerWeaponVariantArtRequested, this);
    this.pendingPlayerWeaponVariantTextureKeys.clear();
    this.pendingPlayerWeaponVariantEntries.clear();
    this.loadingPlayerWeaponVariantArt = false;
    this.playerWeaponVariantArtRetryScheduled = false;
    this.inputMgr?.destroy();
    this.vfx?.destroy();
    this.destroySimulatedPlayerVisuals();
    this.destroyPoiControlVisuals();
    this.multiplayerClient?.disconnect();
    this.multiplayerClient = null;
    this.destroyMultiplayerDebugVisuals();
    this.localMultiplayer = null;
    this.destroyNightlordArenaAtmosphere();
    this.guMarks.clear();
  }

  update(time: number, delta: number) {
    try {
      this.updateInternal(time, delta);
    } catch (error) {
      if (isExplicitDebugMode()) {
        console.error("GameScene update error:", error);
      }
      showGameErrorFallback("runtime", error);
      // 防止游戏崩溃，尝试恢复
      if (!this.gameOver) {
        this.hudDirty = true;
      }
    }
  }

  private updateInternal(time: number, delta: number) {
    if (this.gameOver) {
      this.player.setVelocity(0, 0);
      this.player.updateAnimation(time, delta);
      this.updateMultiplayerDebugClient(time, delta);
      this.hudFrameCounter++;
      if (this.hudDirty || this.hudFrameCounter % 5 === 0) {
        this.publishHud();
        this.hudDirty = false;
      }
      // 首次进入 gameOver 时监听点击重新开始
      if (!this.gameOverClick) {
        this.gameOverClick = true;
        this.message = this.message + "\n点击重新开始";
        this.hudDirty = true;
        this.input.once("pointerdown", () => {
          this.gameOver = false;
          this.gameOverClick = false;
          this.registry.set("currentLevel", 0);
          this.scene.restart();
        });
      }
      return;
    }

    if (this.resting) {
      this.player.setVelocity(0, 0);
      this.player.updateAnimation(time, delta);
      this.updateLocalMultiplayerSimulation(time, delta);
      this.updateMultiplayerDebugClient(time, delta);
      this.hudFrameCounter++;
      if (this.hudDirty || this.hudFrameCounter % 5 === 0) {
        this.publishHud();
        this.hudDirty = false;
      }
      return;
    }

    if (this.isNetworkPlaytestMode()) {
      this.updateNetworkPlaytest(time, delta);
      return;
    }

    this.updatePlayer(time, delta);
    this.updateIntegratedSystems(time, delta);
    this.waveMgr.update(time, delta);
    this.updateEnemies(time, delta);
    this.updateBossComboEffects(time);
    this.recordNightlordPlayerResourceSample(time);
    this.updateTimeOfDay(time);
    this.updateSafeZone(time, delta);
    this.updateNightlordArenaAtmosphere(time);
    this.updateLocalMultiplayerSimulation(time, delta);
    this.updateMultiplayerDebugClient(time, delta);
    this.arenaObj.update(this.player, time, delta);
    this.player.updateAnimation(time, delta);

    const healthRatio = this.player.maxHealth > 0 ? this.player.health / this.player.maxHealth : 0;
    if (healthRatio < 0.3 && healthRatio > 0) {
      const clutchIntensity = isClutchActive(this.clutchState) ? this.clutchState.healthPulseIntensity : 0;
      this.vfx.addLowHealthVignette(Math.max(1 - healthRatio / 0.3, clutchIntensity));
    } else {
      this.vfx.clearLowHealthVignette();
    }

    this.hudFrameCounter++;
    if (this.hudDirty || this.hudFrameCounter % 5 === 0) {
      this.publishHud();
      this.hudDirty = false;
    }
  }

  private updateNetworkPlaytest(time: number, delta: number) {
    this.player.setVelocity(0, 0);
    this.updateNetworkPlaytestCombatInput(time);
    this.updateTimeOfDay(time);
    this.updateMultiplayerDebugClient(time, delta);
    this.player.updateAnimation(time, delta);
    this.vfx.clearLowHealthVignette();

    this.hudFrameCounter++;
    if (this.hudDirty || this.hudFrameCounter % 5 === 0) {
      this.publishHud();
      this.hudDirty = false;
    }
  }

  private createArena(kind: ArenaKind, backgroundId: ArenaBackgroundId) {
    switch (kind) {
      case "frost":
        this.arenaObj = new FrostArena(this, this.arena, backgroundId);
        break;
      default:
        this.arenaObj =
          this.arena.width > 2200
            ? new TilemapArena(this, this.arena, backgroundId)
            : new BambooArena(this, this.arena, backgroundId);
    }
    this.arenaObj.createGround();
    this.arenaObj.createDecorations();
    this.arenaObj.createTitle();
  }

  private initLocalMultiplayerSimulation() {
    this.localMultiplayer = createLocalMultiplayerSimulation({
      spawnRegions: this.arenaObj.getSpawnRegions(),
      seed: this.waveMgr.runSeed,
      count: 3,
      humanSpawnId: this.playerSpawnSelection.region.id,
      baseSpeed: PlayerConfig.speed * 0.86,
    });
    this.syncSimulatedPlayerVisuals(this.time.now);
  }

  private updateLocalMultiplayerSimulation(time: number, delta: number) {
    if (!this.localMultiplayer) return;

    const boss = this.enemies.find((enemy) => enemy.isBoss && enemy.state !== "dead");
    const routeChoices = this.waveMgr.getMapRouteChoiceHudState();
    const rewardChoices = this.waveMgr.getMapRewardChoiceHudState();
    const routeOpportunities = this.waveMgr.getRouteOpportunityHudState();
    const nightlordObjective = this.waveMgr.getMapNightlordObjectiveHudState();
    const safeZone = getSafeZoneSnapshot(this.safeZone, time);
    this.localMultiplayer = stepLocalMultiplayerSimulation(this.localMultiplayer, {
      deltaMs: delta,
      safeZone,
      human: { x: this.player.body.x, y: this.player.body.y },
      targets: this.createSimulationTargets(routeChoices, rewardChoices, routeOpportunities, nightlordObjective, boss),
      poiAnchors: this.arenaObj.getRouteAnchors(),
      arenaBounds: this.arena,
      nowMs: time,
    });
    this.syncSimulatedPlayerVisuals(time);
    this.syncPoiControlVisuals(time);
  }

  private createSimulationTargets(
    routeChoices: ReturnType<WaveManager["getMapRouteChoiceHudState"]>,
    rewardChoices: ReturnType<WaveManager["getMapRewardChoiceHudState"]>,
    routeOpportunities: ReturnType<WaveManager["getRouteOpportunityHudState"]>,
    nightlordObjective: ReturnType<WaveManager["getMapNightlordObjectiveHudState"]>,
    boss: Enemy | undefined,
  ): SimulatedPlayerTarget[] {
    const targets: SimulatedPlayerTarget[] = [];

    if (boss) {
      targets.push({
        id: "boss",
        label: "Nightlord",
        kind: "boss",
        x: boss.body.x,
        y: boss.body.y,
        priority: 150,
      });
    }

    if (nightlordObjective.active) {
      targets.push({
        id: "nightlord-objective",
        label: nightlordObjective.label,
        kind: "boss",
        x: nightlordObjective.x,
        y: nightlordObjective.y,
        priority: 145,
      });
    }

    for (const [index, choice] of rewardChoices.choices.entries()) {
      targets.push({
        id: `reward-${index}-${choice.label}`,
        label: choice.label,
        kind: "reward",
        x: choice.x,
        y: choice.y,
        priority: 130,
      });
    }

    for (const [index, choice] of routeChoices.choices.entries()) {
      targets.push({
        id: `route-${index}-${choice.label}`,
        label: choice.label,
        kind: "route",
        x: choice.x,
        y: choice.y,
        priority: 120,
      });
    }

    for (const [index, opportunity] of routeOpportunities.points.entries()) {
      targets.push({
        id: `opportunity-${index}-${opportunity.id}`,
        label: opportunity.label,
        kind: "reward",
        x: opportunity.x,
        y: opportunity.y,
        priority: 118,
      });
    }

    return targets;
  }

  private syncSimulatedPlayerVisuals(time: number) {
    if (!this.localMultiplayer) return;

    for (const player of this.localMultiplayer.players) {
      let visual = this.simulatedPlayerVisuals.get(player.id);
      if (!visual) {
        visual = this.createSimulatedPlayerVisual(player);
        this.simulatedPlayerVisuals.set(player.id, visual);
      }

      const alive = player.status === "alive";
      const color = player.faction === "ally" ? 0x5aa897 : 0xd44a2e;
      const pulse = alive ? 1 + Math.sin(time * 0.006 + player.index) * 0.08 : 0.86;
      visual.ring
        .setPosition(player.x, player.y)
        .setScale(pulse)
        .setAlpha(alive ? 0.92 : 0.28);
      visual.ring.setStrokeStyle(alive ? 2 : 1, alive ? color : 0x5f554a, alive ? 0.86 : 0.42);
      visual.body.setPosition(player.x, player.y).setAlpha(alive ? 0.96 : 0.32);
      visual.body.setFillStyle(alive ? color : 0x5f554a, alive ? 0.9 : 0.45);
      visual.label
        .setPosition(player.x, player.y - 30)
        .setText(
          `${player.faction === "ally" ? "盟" : "敌"}${player.index} ${this.getSimulatedTargetKindLabel(player.targetKind)}`,
        )
        .setAlpha(alive ? 0.86 : 0.38);
    }
  }

  private createSimulatedPlayerVisual(player: LocalMultiplayerSimulation["players"][number]): SimulatedPlayerVisual {
    const color = player.faction === "ally" ? 0x5aa897 : 0xd44a2e;
    const ring = this.add.circle(player.x, player.y, 18, color, 0.08).setStrokeStyle(2, color, 0.86).setDepth(9);
    const body = this.add.circle(player.x, player.y, 7, color, 0.9).setStrokeStyle(1, 0xe5dcc6, 0.72).setDepth(10);
    const label = this.add
      .text(player.x, player.y - 30, "", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "11px",
        color: "#f2e8d2",
        backgroundColor: "rgba(28, 24, 19, 0.38)",
        padding: { x: 4, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(10);
    return { ring, body, label };
  }

  private destroySimulatedPlayerVisuals() {
    for (const visual of this.simulatedPlayerVisuals.values()) {
      visual.ring.destroy();
      visual.body.destroy();
      visual.label.destroy();
    }
    this.simulatedPlayerVisuals.clear();
  }

  private syncPoiControlVisuals(time: number) {
    if (!this.localMultiplayer) return;

    const activeStates = new Map(
      this.localMultiplayer.poiStates.filter((state) => state.status !== "open").map((state) => [state.id, state]),
    );
    for (const [id, visual] of this.poiControlVisuals.entries()) {
      if (activeStates.has(id)) continue;
      visual.ring.destroy();
      visual.label.destroy();
      this.poiControlVisuals.delete(id);
    }

    for (const state of activeStates.values()) {
      let visual = this.poiControlVisuals.get(state.id);
      if (!visual) {
        visual = this.createPoiControlVisual(state);
        this.poiControlVisuals.set(state.id, visual);
      }

      const color = this.getPoiControlColor(state);
      const pulse = state.status === "contested" ? 1 + Math.sin(time * 0.009) * 0.12 : 1;
      visual.ring
        .setPosition(state.x, state.y)
        .setScale(pulse)
        .setAlpha(state.status === "contested" ? 0.92 : 0.68)
        .setStrokeStyle(state.status === "contested" ? 4 : 3, color, state.status === "contested" ? 0.92 : 0.72);
      visual.label
        .setPosition(state.x, state.y + 34)
        .setText(`${this.getPoiControlLabel(state)} ${state.label}`)
        .setAlpha(state.status === "contested" ? 0.94 : 0.76);
    }
  }

  private createPoiControlVisual(state: LocalMultiplayerPoiState): PoiControlVisual {
    const color = this.getPoiControlColor(state);
    const ring = this.add.circle(state.x, state.y, 38, color, 0.04).setStrokeStyle(3, color, 0.72).setDepth(8);
    const label = this.add
      .text(state.x, state.y + 34, "", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "11px",
        color: "#f2e8d2",
        backgroundColor: "rgba(28, 24, 19, 0.46)",
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(10);
    return { ring, label };
  }

  private destroyPoiControlVisuals() {
    for (const visual of this.poiControlVisuals.values()) {
      visual.ring.destroy();
      visual.label.destroy();
    }
    this.poiControlVisuals.clear();
  }

  private initMultiplayerDebugClient() {
    this.multiplayerDebugConfig ??= createMultiplayerDebugConfig();
    if (!this.multiplayerDebugConfig.enabled) return;

    this.multiplayerClient = new MultiplayerRoomClient(this.multiplayerDebugConfig);
    this.multiplayerSafeZoneGraphics = this.add.graphics().setDepth(6);
    this.multiplayerClient.connect();
    this.multiplayerLobbySelectedRoomId = this.getCurrentMultiplayerRoomId();
    this.refreshMultiplayerLobbyRooms(true);
    this.hudDirty = true;
  }

  private updateMultiplayerLobby(time: number) {
    if (!this.multiplayerDebugConfig?.enabled) return;
    if (time < this.nextMultiplayerLobbyRefreshAt) return;

    this.nextMultiplayerLobbyRefreshAt = time + 2500;
    this.refreshMultiplayerLobbyRooms();
  }

  private handleHudLobbyRefresh() {
    this.nextMultiplayerLobbyRefreshAt = this.time.now + 2500;
    this.clearScheduledMultiplayerLobbyRefresh();
    this.refreshMultiplayerLobbyRooms(true);
  }

  private handleHudLobbyCreate() {
    void this.createAndJoinMultiplayerLobbyRoom();
  }

  private handleHudLobbyJoin(payload: { roomId?: string; url?: string }) {
    const roomId = payload?.roomId;
    const url = payload?.url;
    if (!roomId || !url) return;
    this.joinMultiplayerLobbyRoom({ roomId, url });
  }

  private handleHudLobbyReady() {
    const hud = this.multiplayerClient?.getHudState();
    if (hud?.matchStatus && hud.matchStatus !== "waiting") {
      this.multiplayerLobbyError = "战局已经开始";
      this.hudDirty = true;
      return;
    }

    const nextReady = !(hud?.localReady ?? false);
    if (!this.multiplayerClient?.sendReady(nextReady, Date.now())) {
      this.multiplayerLobbyError = "加入房间后才能准备";
      this.hudDirty = true;
      return;
    }
    this.multiplayerLobbyError = null;
    this.scheduleMultiplayerLobbyRefresh();
    this.hudDirty = true;
  }

  private handleHudLobbyStart() {
    const hud = this.multiplayerClient?.getHudState();
    const currentSummary = this.getCurrentMultiplayerLobbySummary();
    const matchStatus = hud?.matchStatus ?? currentSummary?.matchStatus ?? null;
    if (matchStatus && matchStatus !== "waiting") {
      this.multiplayerLobbyError = "战局已经开始";
      this.hudDirty = true;
      return;
    }

    if (!hud?.playerId) {
      this.multiplayerLobbyError = "加入房间后才能开始";
      this.hudDirty = true;
      return;
    }

    if (currentSummary?.hostPlayerId && currentSummary.hostPlayerId !== hud.playerId) {
      this.multiplayerLobbyError = `只有房主 ${currentSummary.hostPlayerId} 可以开始`;
      this.hudDirty = true;
      return;
    }

    if (hud.canStart !== true && currentSummary?.canStart !== true) {
      const playerCount = hud.playerCount > 0 ? hud.playerCount : (currentSummary?.playerCount ?? 0);
      const readyCount = hud.playerCount > 0 ? hud.readyCount : (currentSummary?.readyCount ?? 0);
      this.multiplayerLobbyError = playerCount > 0 ? `等待准备 ${readyCount}/${playerCount}` : "等待玩家加入";
      this.hudDirty = true;
      return;
    }

    if (!this.multiplayerClient?.sendStart(Date.now())) {
      this.multiplayerLobbyError = "加入房间后才能开始";
      this.hudDirty = true;
      return;
    }
    this.multiplayerLobbyError = null;
    this.scheduleMultiplayerLobbyRefresh();
    this.hudDirty = true;
  }

  private scheduleMultiplayerLobbyRefresh() {
    if (this.multiplayerLobbyRefreshTimer) return;
    this.multiplayerLobbyRefreshTimer = this.time.delayedCall(MultiplayerLobbyRefreshDebounceMs, () => {
      this.multiplayerLobbyRefreshTimer = null;
      this.refreshMultiplayerLobbyRooms(true);
    });
  }

  private clearScheduledMultiplayerLobbyRefresh() {
    this.multiplayerLobbyRefreshTimer?.remove(false);
    this.multiplayerLobbyRefreshTimer = null;
  }

  private getCurrentMultiplayerLobbySummary(): MultiplayerLobbyRoomSummary | null {
    const currentRoomId = this.getCurrentMultiplayerRoomId();
    const currentRoomUrl = this.multiplayerDebugConfig?.url;
    return (
      this.multiplayerLobbyRooms.find((room) => room.roomId === currentRoomId || room.url === currentRoomUrl) ?? null
    );
  }

  private refreshMultiplayerLobbyRooms(force = false) {
    const roomUrl = this.multiplayerDebugConfig?.url;
    if (!this.multiplayerDebugConfig?.enabled || !roomUrl) return;
    if (this.multiplayerLobbyLoading && !force) return;

    // Cancel previous request to prevent race conditions
    if (this.multiplayerLobbyRequestAbortController) {
      this.multiplayerLobbyRequestAbortController.abort();
    }

    this.multiplayerLobbyRequestAbortController = new AbortController();
    const signal = this.multiplayerLobbyRequestAbortController.signal;

    this.multiplayerLobbyLoading = true;
    this.multiplayerLobbyError = null;
    this.hudDirty = true;

    void fetchMultiplayerLobbyRooms(roomUrl, fetch, this.multiplayerDebugConfig.roomToken)
      .then((rooms) => {
        if (signal.aborted) return;
        this.multiplayerLobbyRooms = rooms;
        this.multiplayerLobbyLastUpdatedAtMs = Date.now();
        this.multiplayerLobbyError = null;
        this.multiplayerLobbySelectedRoomId ??= this.getCurrentMultiplayerRoomId();
        this.hudDirty = true;
      })
      .catch((error: unknown) => {
        if (signal.aborted) return;
        this.multiplayerLobbyError = getErrorMessage(error);
        this.hudDirty = true;
      })
      .finally(() => {
        if (signal.aborted) return;
        this.multiplayerLobbyLoading = false;
        this.hudDirty = true;
      });
  }

  private async createAndJoinMultiplayerLobbyRoom() {
    const roomUrl = this.multiplayerDebugConfig?.url;
    if (!this.multiplayerDebugConfig?.enabled || !roomUrl || this.multiplayerLobbyCreating) return;

    // Cancel previous create request to prevent race conditions
    if (this.multiplayerLobbyCreateAbortController) {
      this.multiplayerLobbyCreateAbortController.abort();
    }

    this.multiplayerLobbyCreateAbortController = new AbortController();
    const signal = this.multiplayerLobbyCreateAbortController.signal;

    this.multiplayerLobbyCreating = true;
    this.multiplayerLobbyError = null;
    this.hudDirty = true;

    try {
      const room = await createMultiplayerLobbyRoom(undefined, roomUrl, fetch, this.multiplayerDebugConfig.roomToken);
      if (signal.aborted) return;
      this.multiplayerLobbyRooms = [
        room,
        ...this.multiplayerLobbyRooms.filter((entry) => entry.roomId !== room.roomId),
      ];
      this.multiplayerLobbyLastUpdatedAtMs = Date.now();
      this.joinMultiplayerLobbyRoom(room);
    } catch (error: unknown) {
      if (signal.aborted) return;
      this.multiplayerLobbyError = getErrorMessage(error);
      this.hudDirty = true;
    } finally {
      if (!signal.aborted) {
        this.multiplayerLobbyCreating = false;
        this.hudDirty = true;
      }
    }
  }

  private joinMultiplayerLobbyRoom(
    room: Pick<MultiplayerLobbyRoomSummary, "roomId" | "url"> & Partial<Pick<MultiplayerLobbyRoomSummary, "joinable">>,
  ) {
    if (!this.multiplayerDebugConfig?.enabled) return;

    this.multiplayerLobbySelectedRoomId = room.roomId;
    if (room.joinable === false) {
      this.multiplayerLobbyError = "房间暂不可加入";
      this.hudDirty = true;
      return;
    }

    const nextRoomUrl = applyMultiplayerRoomToken(room.url, this.multiplayerDebugConfig.roomToken);
    this.updateBrowserRoomQuery(room.roomId);
    if (this.multiplayerDebugConfig.url === nextRoomUrl && this.multiplayerClient) {
      this.hudDirty = true;
      return;
    }

    this.multiplayerClient?.disconnect();
    this.multiplayerClient = null;
    this.destroyMultiplayerDebugVisuals();
    this.multiplayerDebugConfig = {
      ...this.multiplayerDebugConfig,
      url: nextRoomUrl,
    };
    this.multiplayerClient = new MultiplayerRoomClient(this.multiplayerDebugConfig);
    this.multiplayerSafeZoneGraphics = this.add.graphics().setDepth(6);
    this.multiplayerClient.connect();
    this.nextMultiplayerInputAt = 0;
    this.nextMultiplayerPingAt = 0;
    this.nextMultiplayerLootClaimAt = 0;
    this.nextMultiplayerPoiInteractionAt = 0;
    this.nextMultiplayerReviveAt = 0;
    this.hudDirty = true;
    this.refreshMultiplayerLobbyRooms(true);
  }

  private updateBrowserRoomQuery(roomId: string) {
    if (typeof window === "undefined" || !window.history?.replaceState) return;

    const url = new URL(window.location.href);
    url.searchParams.set("netplay", "1");
    url.searchParams.set("room", roomId);
    url.searchParams.delete("roomId");
    url.searchParams.delete("roomUrl");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }

  private getMultiplayerLobbyHudState(): HudState["multiplayerLobby"] {
    const active = this.multiplayerDebugConfig?.enabled === true && this.multiplayerDebugConfig.playtestMode;
    const currentRoomId = this.getCurrentMultiplayerRoomId();
    const multiplayerHud = this.multiplayerClient?.getHudState();
    const currentSummary = this.getCurrentMultiplayerLobbySummary();
    const hostPlayerId = currentSummary?.hostPlayerId ?? null;
    const localPlayerId = multiplayerHud?.playerId ?? null;
    return {
      active,
      loading: this.multiplayerLobbyLoading,
      creating: this.multiplayerLobbyCreating,
      error: this.multiplayerLobbyError ?? multiplayerHud?.lastError ?? null,
      currentRoomId,
      currentRoomUrl: this.multiplayerDebugConfig?.url ?? "",
      selectedRoomId: this.multiplayerLobbySelectedRoomId ?? currentRoomId,
      connectionStatus: multiplayerHud?.status ?? "disabled",
      joined: multiplayerHud?.status === "joined" && multiplayerHud.playerId !== null,
      matchStatus: multiplayerHud?.matchStatus ?? null,
      localPlayerId,
      hostPlayerId,
      isHost: hostPlayerId !== null && localPlayerId === hostPlayerId,
      canStart: multiplayerHud?.canStart ?? false,
      localReady: multiplayerHud?.localReady ?? false,
      lastUpdatedAtMs: this.multiplayerLobbyLastUpdatedAtMs,
      rooms: this.multiplayerLobbyRooms,
    };
  }

  private getCurrentMultiplayerRoomId(): string | null {
    const roomUrl = this.multiplayerDebugConfig?.url;
    if (!roomUrl) return null;

    try {
      const url = new URL(roomUrl);
      const rawRoomId = url.pathname.split("/").filter(Boolean).at(-1);
      return rawRoomId ? decodeURIComponent(rawRoomId) : null;
    } catch {
      return null;
    }
  }

  private isNetworkPlaytestMode(): boolean {
    return this.multiplayerDebugConfig?.enabled === true && this.multiplayerDebugConfig.playtestMode;
  }

  private updateMultiplayerDebugClient(time: number, delta: number) {
    this.updateMultiplayerLobby(time);
    if (!this.multiplayerClient) return;

    this.multiplayerClient.updateConnection(Date.now());
    const axis = this.inputMgr.getMoveAxis();
    if (this.isNetworkPlaytestMode()) {
      this.multiplayerClient.predictLocalPlayer(axis.x, axis.y, delta);
    }

    if (time >= this.nextMultiplayerPingAt) {
      this.nextMultiplayerPingAt = time + 2500;
      this.multiplayerClient.ping(Date.now());
    }

    if (time >= this.nextMultiplayerInputAt) {
      this.nextMultiplayerInputAt = time + 50;
      this.multiplayerClient.sendInput({
        moveX: axis.x,
        moveY: axis.y,
        dash: false,
        guard: this.isNetworkPlaytestMode() ? this.inputMgr.isDown("guard") || this.inputMgr.isGamepadGuard() : false,
        aimAngle: this.getInputFacing(),
        sentAtMs: Date.now(),
      });
    }

    if (this.isNetworkPlaytestMode()) {
      this.claimNearbyMultiplayerLoot(time);
      this.interactNearbyMultiplayerOpportunity(time);
      this.reviveNearbyMultiplayerAlly(time);
    }

    this.syncMultiplayerDebugVisuals(time);
    this.presentMultiplayerServerEvents(this.multiplayerClient.drainServerEvents());
    this.persistServerValidatedMultiplayerReward(this.multiplayerClient.getSnapshot());
    this.syncNetworkPlaytestCamera();
  }

  private persistServerValidatedMultiplayerReward(snapshot: AuthoritativeServerSnapshot | null) {
    if (!this.isNetworkPlaytestMode() || !snapshot?.rewardSummary) return;

    const summary = snapshot.rewardSummary;
    const localPlayerId = this.multiplayerClient?.getLocalPlayerId();
    if (!localPlayerId || !summary.playerResults.some((result) => result.playerId === localPlayerId)) return;
    if (this.hasPersistedMultiplayerReward(summary.matchId)) return;

    const relicAward = this.waveMgr.recordRunRelicProgress(summary.cleared, {
      rewardSeed: summary.rewardSeed,
      routeDepth: summary.routeDepth,
    });
    this.markPersistedMultiplayerReward(summary.matchId);

    const title = summary.cleared ? "服务器确认通关" : "服务器结算战局";
    this.gameOver = true;
    this.message = this.buildRunEndMessage(title, relicAward.summary, summary.cleared);
    this.hudDirty = true;
  }

  private hasPersistedMultiplayerReward(matchId: string): boolean {
    if (this.persistedMultiplayerRewardMatchIds.has(matchId)) return true;
    try {
      if (localStorage.getItem(`${MultiplayerRewardedMatchStoragePrefix}${matchId}`) === "1") {
        this.persistedMultiplayerRewardMatchIds.add(matchId);
        return true;
      }
    } catch {
      /* ignore */
    }
    return false;
  }

  private markPersistedMultiplayerReward(matchId: string): void {
    this.persistedMultiplayerRewardMatchIds.add(matchId);
    try {
      localStorage.setItem(`${MultiplayerRewardedMatchStoragePrefix}${matchId}`, "1");
    } catch {
      /* ignore */
    }
  }

  private claimNearbyMultiplayerLoot(time: number) {
    if (!this.multiplayerClient || time < this.nextMultiplayerLootClaimAt) return;
    this.nextMultiplayerLootClaimAt = time + 160;

    const snapshot = this.multiplayerClient.getSnapshot();
    const localPlayerId = this.multiplayerClient.getLocalPlayerId();
    const localPlayer = localPlayerId ? snapshot?.players.find((player) => player.id === localPlayerId) : null;
    const predicted = this.multiplayerClient.getPredictedLocalPlayer();
    const origin = predicted ?? localPlayer;
    if (!snapshot || !origin || localPlayer?.status === "downed") return;

    const availableDropIds = new Set(
      snapshot.lootDrops.filter((drop) => drop.status === "available").map((drop) => drop.id),
    );
    for (const id of [...this.pendingMultiplayerLootClaims]) {
      if (!availableDropIds.has(id)) this.pendingMultiplayerLootClaims.delete(id);
    }

    const claimRadius = 58;
    const claimable = snapshot.lootDrops
      .filter((drop) => drop.status === "available" && !this.pendingMultiplayerLootClaims.has(drop.id))
      .map((drop) => ({
        drop,
        distance: Math.hypot(drop.x - origin.x, drop.y - origin.y),
      }))
      .filter((entry) => entry.distance <= claimRadius)
      .sort((a, b) => a.distance - b.distance)[0]?.drop;
    if (!claimable) return;

    const payload = this.multiplayerClient.sendLootClaim({
      lootDropId: claimable.id,
      sentAtMs: Date.now(),
    });
    if (payload) {
      this.pendingMultiplayerLootClaims.add(claimable.id);
      this.hudDirty = true;
    }
  }

  private interactNearbyMultiplayerOpportunity(time: number) {
    if (!this.multiplayerClient || time < this.nextMultiplayerPoiInteractionAt) return;
    this.nextMultiplayerPoiInteractionAt = time + 220;

    const snapshot = this.multiplayerClient.getSnapshot();
    const localPlayerId = this.multiplayerClient.getLocalPlayerId();
    const localPlayer = localPlayerId ? snapshot?.players.find((player) => player.id === localPlayerId) : null;
    const predicted = this.multiplayerClient.getPredictedLocalPlayer();
    const origin = predicted ?? localPlayer;
    if (!snapshot || !origin || !localPlayer || localPlayer.status !== "alive") return;

    const availableIds = new Set(
      snapshot.opportunityStates
        .filter((opportunity) => opportunity.status === "available")
        .map((opportunity) => opportunity.id),
    );
    for (const id of [...this.pendingMultiplayerPoiInteractions]) {
      if (!availableIds.has(id)) this.pendingMultiplayerPoiInteractions.delete(id);
    }

    const opportunity = snapshot.opportunityStates
      .filter(
        (entry) =>
          entry.status === "available" &&
          !this.pendingMultiplayerPoiInteractions.has(entry.id) &&
          (entry.expiresAtMs === null || snapshot.serverTimeMs < entry.expiresAtMs),
      )
      .map((entry) => ({
        entry,
        distance: Math.hypot(entry.x - origin.x, entry.y - origin.y),
      }))
      .filter((entry) => entry.distance <= 92)
      .sort((a, b) => a.distance - b.distance)[0]?.entry;
    if (!opportunity) return;

    const payload = this.multiplayerClient.sendPoiInteraction({
      poiId: opportunity.id,
      sentAtMs: Date.now(),
    });
    if (payload) {
      this.pendingMultiplayerPoiInteractions.add(opportunity.id);
      this.hudDirty = true;
    }
  }

  private reviveNearbyMultiplayerAlly(time: number) {
    if (!this.multiplayerClient || time < this.nextMultiplayerReviveAt) return;
    this.nextMultiplayerReviveAt = time + 260;

    const snapshot = this.multiplayerClient.getSnapshot();
    const localPlayerId = this.multiplayerClient.getLocalPlayerId();
    const localPlayer = localPlayerId ? snapshot?.players.find((player) => player.id === localPlayerId) : null;
    const predicted = this.multiplayerClient.getPredictedLocalPlayer();
    const origin = predicted ?? localPlayer;
    if (!snapshot || !origin || !localPlayer || localPlayer.status !== "alive") return;

    const activeDownedIds = new Set(
      snapshot.players
        .filter((player) => player.status === "downed" && player.teamId === localPlayer.teamId)
        .map((player) => player.id),
    );
    for (const id of [...this.pendingMultiplayerRevives]) {
      if (!activeDownedIds.has(id)) this.pendingMultiplayerRevives.delete(id);
    }

    const reviveRadius = snapshot.revivePressure?.reviveRadius ?? 72;
    const target = snapshot.players
      .filter(
        (player) =>
          player.id !== localPlayer.id &&
          player.teamId === localPlayer.teamId &&
          player.status === "downed" &&
          !this.pendingMultiplayerRevives.has(player.id) &&
          player.reviveAvailableAtMs !== null &&
          snapshot.serverTimeMs >= player.reviveAvailableAtMs,
      )
      .map((player) => ({
        player,
        distance: Math.hypot(player.x - origin.x, player.y - origin.y),
      }))
      .filter((entry) => entry.distance <= reviveRadius)
      .sort((a, b) => a.distance - b.distance)[0]?.player;
    if (!target) return;

    const payload = this.multiplayerClient.sendRevive({
      targetPlayerId: target.id,
      sentAtMs: Date.now(),
    });
    if (payload) {
      this.pendingMultiplayerRevives.add(target.id);
      this.vfx.showCounterText(target.x, target.y, "救援？");
      this.hudDirty = true;
    }
  }

  private updateNetworkPlaytestCombatInput(time: number) {
    if (!this.isNetworkPlaytestMode() || !this.multiplayerClient) return;

    const facing = this.getInputFacing();
    this.player.facing = facing;
    this.player.body.setRotation(facing);
    if (this.player.state === "dead") return;

    const locked = ["attack", "heavy", "dash", "qi", "hurt", "stagger"].includes(this.player.state);
    const isGuarding = (this.inputMgr.isDown("guard") || this.inputMgr.isGamepadGuard()) && !locked;
    this.player.isGuarding = isGuarding;
    if (isGuarding) {
      if (this.inputMgr.justDown("guard")) {
        const axis = this.inputMgr.getMoveAxis();
        this.player.parryWindowUntil = time + GuardConfig.parryWindowMs;
        this.multiplayerClient.sendInput({
          moveX: axis.x,
          moveY: axis.y,
          dash: false,
          guard: true,
          aimAngle: facing,
          sentAtMs: Date.now(),
        });
        this.nextMultiplayerInputAt = time + 50;
      }
      this.player.state = "guard";
      this.player.setVelocity(0, 0);
      if (time < this.player.parryWindowUntil) {
        this.vfx.addParryGuardHint(this.player.body.x, this.player.body.y, this.player.facing);
      } else {
        this.vfx.addGuardInk(this.player.body.x, this.player.body.y, this.player.facing);
      }
      return;
    }
    if (locked) return;

    this.player.state = "idle";
    const axis = this.inputMgr.getMoveAxis();
    if (axis.x * axis.x + axis.y * axis.y > 0.04) {
      this.recordFirstRunOnboardingSignal("movement");
    }
    if (this.inputMgr.justDown("dash") || this.inputMgr.isGamepadDash()) {
      this.networkPlaytestDash(time, axis);
      return;
    }
    if (this.inputMgr.justDown("qiBurst") || this.inputMgr.isGamepadQi()) {
      this.networkPlaytestQiAttack(time);
      return;
    }
    SkillInputActions.forEach((action, slot) => {
      if (this.inputMgr.justDown(action)) this.networkPlaytestSkillAttack(slot, time);
    });
    const suppressPointerAttack = this.shouldSuppressPointerAttackInput();
    if (!suppressPointerAttack && this.inputMgr.isLightAttack() && time >= this.player.nextLightAt) {
      this.networkPlaytestAttack("light", time);
    }
    if (!suppressPointerAttack && this.inputMgr.isHeavyAttack() && time >= this.player.nextHeavyAt) {
      this.networkPlaytestAttack("heavy", time);
    }
  }

  private networkPlaytestDash(time: number, axis: { x: number; y: number }) {
    if (!this.multiplayerClient) return;

    const facing = this.getInputFacing();
    const payload = this.multiplayerClient.sendInput({
      moveX: axis.x,
      moveY: axis.y,
      dash: true,
      guard: false,
      aimAngle: facing,
      sentAtMs: Date.now(),
    });
    if (!payload) {
      this.message = "等待服务器";
      this.hudDirty = true;
      return;
    }

    const direction =
      axis.x * axis.x + axis.y * axis.y > 0
        ? new Phaser.Math.Vector2(axis.x, axis.y).normalize()
        : new Phaser.Math.Vector2(Math.cos(facing), Math.sin(facing));
    this.player.state = "dash";
    this.player.isGuarding = false;
    this.player.invulnerableUntil = time + PlayerConfig.invulnerableMs;
    this.player.counterUntil = time + PlayerConfig.counterWindowMs;
    this.player.setVelocity(direction.x * PlayerConfig.dashSpeed, direction.y * PlayerConfig.dashSpeed);
    this.vfx.addAfterImage(this.player.body.x, this.player.body.y, facing);
    audio.play("dash", this.soundAt(this.player.body.x));
    this.recordFirstRunOnboardingSignal("dodge");
    this.nextMultiplayerInputAt = time + 50;
    this.hudDirty = true;
    this.time.delayedCall(PlayerConfig.dashDuration, () => {
      if (this.player.state === "dash") this.player.state = "idle";
    });
  }

  private networkPlaytestQiAttack(time: number) {
    if (!this.multiplayerClient || time < this.nextNetworkPlaytestQiRequestAt) return;
    this.nextNetworkPlaytestQiRequestAt = time + 160;

    const attackFacing = this.getNetworkPlaytestAttackFacing(QiAttack, this.player.facing);
    const payload = this.multiplayerClient.sendAttack({
      attackKind: "qi",
      facing: attackFacing,
      sentAtMs: Date.now(),
    });
    if (!payload) {
      this.message = "等待服务器";
      this.hudDirty = true;
      return;
    }

    this.player.facing = attackFacing;
    this.player.body.setRotation(attackFacing);
    this.message = "Server qi request";
    this.hudDirty = true;
  }

  private networkPlaytestSkillAttack(slot: number, time: number) {
    if (!this.multiplayerClient || time < this.nextNetworkPlaytestSkillRequestAt) return;
    this.nextNetworkPlaytestSkillRequestAt = time + 120;

    const skillId = this.player.skillBar[slot];
    if (!skillId) {
      this.message = "No server skill";
      this.hudDirty = true;
      return;
    }

    const cfg = SkillConfigs[skillId];
    const attackSpec = this.getSkillAttackSpec(skillId) ?? cfg.attack ?? QiAttack;
    const attackFacing =
      cfg.attack && cfg.attack.arc < 360
        ? this.getNetworkPlaytestAttackFacing(attackSpec, this.player.facing)
        : this.player.facing;
    const payload = this.multiplayerClient.sendAttack({
      attackKind: "skill",
      skillId,
      skillSlot: slot,
      facing: attackFacing,
      sentAtMs: Date.now(),
    });
    if (!payload) {
      this.message = "等待服务器";
      this.hudDirty = true;
      return;
    }

    this.player.facing = attackFacing;
    this.player.body.setRotation(attackFacing);
    this.message = "Server skill request";
    this.recordFirstRunOnboardingSignal("skill");
    this.hudDirty = true;
  }

  private networkPlaytestUseItem(slot: number, time: number) {
    if (!this.multiplayerClient) return;

    if (time < this.itemUseCooldownUntil) {
      this.message = "Item cooling";
      this.hudDirty = true;
      return;
    }

    const item = this.player.itemBar[slot];
    if (!item || item.count <= 0) {
      this.message = "No server item";
      this.hudDirty = true;
      return;
    }

    const payload = this.multiplayerClient.sendItemUse({
      itemId: item.id,
      sentAtMs: Date.now(),
    });
    if (!payload) {
      this.message = "等待服务器";
      this.hudDirty = true;
      return;
    }

    this.vfx.showCounterText(this.player.body.x, this.player.body.y, "USE?");
    audio.play("ui-confirm", this.soundAt(this.player.body.x, 0.28));
    this.itemUseCooldownUntil = time + ItemUseCooldownMs;
    this.hudDirty = true;
  }

  private handleHudItemClick(slotValue: unknown) {
    if (this.gameOver || this.resting) return;
    if (!Number.isInteger(slotValue)) return;

    const slot = slotValue as number;
    if (slot < 0 || slot >= this.player.itemBar.length) return;
    this.suppressPointerAttackInputForHud();
    if (this.isNetworkPlaytestMode()) {
      this.networkPlaytestUseItem(slot, this.time.now);
      return;
    }
    this.useItem(slot, this.time.now);
  }

  private handleHudSkillClick(slotValue: unknown) {
    if (this.gameOver || this.resting) return;
    if (!Number.isInteger(slotValue)) return;

    const slot = slotValue as number;
    if (slot < 0 || slot >= this.player.skillBar.length) return;
    this.suppressPointerAttackInputForHud();
    if (this.isNetworkPlaytestMode()) {
      this.networkPlaytestSkillAttack(slot, this.time.now);
      return;
    }
    this.castSkill(slot, this.time.now);
  }

  private handleHudMultiplayerRewardClaim(payload: unknown) {
    if (!this.isNetworkPlaytestMode() || !this.multiplayerClient) return;
    if (!isRecord(payload) || typeof payload.offerId !== "string" || typeof payload.optionId !== "string") return;
    const requestedReplaceSlot =
      typeof payload.replaceSlot === "number" && Number.isInteger(payload.replaceSlot)
        ? payload.replaceSlot
        : undefined;
    const offer = this.multiplayerClient.getHudState().pendingRewardOffer;
    if (!offer || offer.id !== payload.offerId) return;
    const option = offer.options.find((entry) => entry.id === payload.optionId);
    if (!option) return;

    const claimKey = `${payload.offerId}:${payload.optionId}`;
    if (this.pendingMultiplayerRewardClaims.has(claimKey)) return;
    const replaceSlot =
      option.kind === "runTreasure" && option.replacementRequired
        ? requestedReplaceSlot
        : option.kind === "newSkill"
          ? requestedReplaceSlot
          : undefined;
    const request = this.multiplayerClient.sendRewardClaim({
      offerId: payload.offerId,
      optionId: payload.optionId,
      replaceSlot,
      sentAtMs: Date.now(),
    });
    if (!request) {
      this.message = "等待服务器";
      this.hudDirty = true;
      return;
    }

    this.pendingMultiplayerRewardClaims.add(claimKey);
    this.message = "Server reward request";
    this.hudDirty = true;
  }

  private handleHudPointerConsumed() {
    this.suppressPointerAttackInputForHud();
    audio.resume();
    audio.startMusic();
  }

  private suppressPointerAttackInputForHud(durationMs = 220) {
    this.suppressPointerAttackUntilRelease = true;
    this.suppressPointerAttackUntilTime = Math.max(this.suppressPointerAttackUntilTime, this.time.now + durationMs);
  }

  private shouldSuppressPointerAttackInput(): boolean {
    const withinHudGraceWindow = this.time.now < this.suppressPointerAttackUntilTime;
    if (!this.suppressPointerAttackUntilRelease) return withinHudGraceWindow;

    const pointer = this.input.activePointer;
    if (!pointer.leftButtonDown() && !pointer.rightButtonDown()) {
      this.suppressPointerAttackUntilRelease = false;
      return withinHudGraceWindow;
    }

    return true;
  }

  private networkPlaytestAttack(kind: "light" | "heavy", time: number) {
    if (!this.multiplayerClient) return;

    const weaponCfg = WeaponConfigs[this.player.weapon];
    const attack = buildPlayerAttack(this.player, kind, time);
    const attackFacing = this.getNetworkPlaytestAttackFacing(attack.attackSpec, this.player.facing);
    const payload = this.multiplayerClient.sendAttack({
      attackKind: kind,
      facing: attackFacing,
      sentAtMs: Date.now(),
    });
    if (!payload) {
      this.message = "等待服务器";
      this.hudDirty = true;
      return;
    }

    this.player.facing = attackFacing;
    this.player.body.setRotation(attackFacing);
    this.player.state = kind === "light" ? "attack" : "heavy";
    this.player.setVelocity(0, 0);
    this.player.comboCount = attack.comboCount;
    this.player.comboWindowUntil = attack.comboWindowUntil;
    this.player.nextLightAt = attack.nextLightAt;
    this.player.nextHeavyAt = attack.nextHeavyAt;
    this.vfx.showWeaponAttackEffect(
      this.player.weapon,
      this.player.body.x,
      this.player.body.y,
      attackFacing,
      kind === "heavy" ? 1.3 : 1,
      weaponCfg.inkColor,
      kind,
    );
    const attackCue = getWeaponAttackReadabilityCue(this.player.weapon, kind);
    audio.play(attackCue.soundId, {
      ...this.soundAt(this.player.body.x, attackCue.soundVolume),
      playbackRate: attackCue.playbackRate,
    });
    this.recordFirstRunOnboardingSignal("attack");
    this.hudDirty = true;
    this.time.delayedCall(attack.attackSpec.duration, () => {
      if (this.player.state === "attack" || this.player.state === "heavy") this.player.state = "idle";
    });
  }

  private getNetworkPlaytestAttackFacing(attackSpec: AttackSpec, fallbackFacing: number): number {
    const snapshot = this.multiplayerClient?.getSnapshot();
    const origin = this.multiplayerClient?.getPredictedLocalPlayer() ?? {
      x: this.player.body.x,
      y: this.player.body.y,
    };
    if (!snapshot) return fallbackFacing;
    if (attackSpec.arc >= 360) return fallbackFacing;

    let bestFacing = fallbackFacing;
    let bestDistanceSq = Number.POSITIVE_INFINITY;
    const maxDistance = attackSpec.range + 48;
    const maxDistanceSq = maxDistance * maxDistance;
    const localPlayerId = this.multiplayerClient?.getLocalPlayerId();
    const localPlayer = localPlayerId ? snapshot.players.find((player) => player.id === localPlayerId) : null;
    for (const enemy of snapshot.enemies) {
      if (enemy.status === "dead") continue;
      const dx = enemy.x - origin.x;
      const dy = enemy.y - origin.y;
      const distanceSq = dx * dx + dy * dy;
      if (distanceSq > maxDistanceSq || distanceSq >= bestDistanceSq) continue;
      const enemyFacing = Math.atan2(dy, dx);
      if (!shouldSnapAttackFacingToTarget(attackSpec.arc, fallbackFacing, enemyFacing)) continue;
      bestDistanceSq = distanceSq;
      bestFacing = enemyFacing;
    }
    for (const player of snapshot.players) {
      if (player.id === localPlayerId || player.status !== "alive") continue;
      if (localPlayer && player.teamId === localPlayer.teamId) continue;
      const dx = player.x - origin.x;
      const dy = player.y - origin.y;
      const distanceSq = dx * dx + dy * dy;
      if (distanceSq > maxDistanceSq || distanceSq >= bestDistanceSq) continue;
      const playerFacing = Math.atan2(dy, dx);
      if (!shouldSnapAttackFacingToTarget(attackSpec.arc, fallbackFacing, playerFacing)) continue;
      bestDistanceSq = distanceSq;
      bestFacing = playerFacing;
    }
    return bestFacing;
  }

  private getInputFacing(): number {
    const aimAngle = this.inputMgr.getAimAngle();
    if (aimAngle !== null) return aimAngle;

    const pointer = this.input.activePointer;
    const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const origin = this.multiplayerClient?.getPredictedLocalPlayer() ?? {
      x: this.player.body.x,
      y: this.player.body.y,
    };
    return Phaser.Math.Angle.Between(origin.x, origin.y, world.x, world.y);
  }

  private syncNetworkPlaytestCamera() {
    if (!this.isNetworkPlaytestMode() || !this.multiplayerClient || !this.multiplayerCameraTarget) return;

    const predicted = this.multiplayerClient.getPredictedLocalPlayer();
    const snapshot = this.multiplayerClient.getSnapshot();
    const localPlayerId = this.multiplayerClient.getLocalPlayerId();
    const authoritative = localPlayerId
      ? (snapshot?.players.find((player) => player.id === localPlayerId) ?? null)
      : null;
    const target = predicted ?? authoritative;
    if (!target) return;

    this.multiplayerCameraTarget.setPosition(target.x, target.y);
    this.player.body.setPosition(target.x, target.y);
    this.player.facing = this.getInputFacing();
    if (authoritative) {
      this.player.maxHealth = authoritative.maxHealth;
      this.player.health = authoritative.health;
      this.player.maxQi = authoritative.maxQi;
      this.player.qi = authoritative.qi;
      this.player.maxPoise = authoritative.maxPoise;
      this.player.poise = authoritative.poise;
      const serverTimeMs = snapshot?.serverTimeMs ?? authoritative.joinedAtMs;
      this.player.nextLightAt = this.toLocalCooldownTime(authoritative.nextLightAttackAtMs, serverTimeMs);
      this.player.nextHeavyAt = this.toLocalCooldownTime(authoritative.nextHeavyAttackAtMs, serverTimeMs);
      this.player.nextQiAt = this.toLocalCooldownTime(authoritative.nextQiAttackAtMs, serverTimeMs);
      this.itemUseCooldownUntil = Math.max(
        this.itemUseCooldownUntil,
        this.toLocalCooldownTime(authoritative.nextItemUseAtMs, serverTimeMs),
      );
      this.player.attackBonusUntil = authoritative.buffs.attackBonusUntilMs;
      this.player.attackBonusValue = authoritative.buffs.attackDamageBonus;
      this.player.speedBonusUntil = Math.max(
        authoritative.buffs.speedBonusUntilMs,
        authoritative.skillEffects.speedBonusUntilMs,
      );
      this.player.speedBonusValue = Math.max(authoritative.buffs.speedBonus, authoritative.skillEffects.speedBonus);
      this.player.shieldReductionUntil = authoritative.buffs.damageReductionUntilMs;
      this.player.shieldReductionValue = authoritative.buffs.damageReduction;
      this.player.ironWallUntil = authoritative.skillEffects.ironWallUntilMs;
      this.player.invulnerableUntil = authoritative.skillEffects.invulnerableUntilMs;
      this.player.isGuarding = authoritative.action.isGuarding;
      this.player.parryWindowUntil = this.toLocalCooldownTime(authoritative.action.parryWindowUntilMs, serverTimeMs);
      this.player.counterUntil = this.toLocalCooldownTime(authoritative.action.counterUntilMs, serverTimeMs);
      this.player.comboCount = authoritative.comboCount ?? 0;
      this.player.comboWindowUntil = this.toLocalCooldownTime(authoritative.comboWindowUntilMs ?? 0, serverTimeMs);
      this.player.lastDamageTakenAt = this.toLocalCooldownTime(
        authoritative.lastDamageTakenAtMs ?? authoritative.joinedAtMs,
        serverTimeMs,
      );
      const authoritativeWeaponKind = authoritative.weaponKind ?? "sword";
      if (this.player.weapon !== authoritativeWeaponKind) {
        this.ensurePlayerWeaponVariantArt(authoritativeWeaponKind);
        this.player.weaponSwitching = false;
        this.player.weapon = authoritativeWeaponKind;
        this.player.blade.setFillStyle(WeaponConfigs[authoritativeWeaponKind].bladeColor);
      }
      this.player.skillBar = [...authoritative.skillBar];
      this.player.skillLevels = { ...authoritative.skillLevels };
      this.player.skillCooldowns = [...authoritative.skillCooldowns];
      this.player.skillMaxHealthBonus = authoritative.skillRewardStats?.skillMaxHealthBonus ?? 0;
      this.player.skillMaxQiBonus = authoritative.skillRewardStats?.skillMaxQiBonus ?? 0;
      this.player.skillDamageBonus = authoritative.skillRewardStats?.skillDamageBonus ?? 0;
      this.player.skillMoveSpeedBonus = authoritative.skillRewardStats?.skillMoveSpeedBonus ?? 0;
      this.player.skillWeaponDamageBonus = authoritative.skillRewardStats?.skillWeaponDamageBonus ?? 0;
      this.player.skillWeaponPoiseDamageBonus = authoritative.skillRewardStats?.skillWeaponPoiseDamageBonus ?? 0;
      this.player.skillWeaponCooldownReduction = authoritative.skillRewardStats?.skillWeaponCooldownReduction ?? 0;
      this.syncPlayerProgressionFromServer(authoritative);
      this.syncPlayerInventoryFromServer(authoritative.inventory);
      if (authoritative.status === "downed" || authoritative.status === "spectating") {
        this.player.state = "dead";
      } else if (this.player.state === "dead") {
        this.player.state = "idle";
      }
    }
  }

  private syncPlayerProgressionFromServer(authoritative: ServerPlayerState) {
    const progression = authoritative.progression;
    this.player.sectId = progression?.sectId ?? this.player.sectId;
    this.player.martialInsights = [...(progression?.martialInsights ?? [])];
    this.player.relics = [...(progression?.relics ?? [])];
    this.player.runTreasures = [...(progression?.runTreasures ?? [])];
    this.player.sectDamageBonus = progression?.sectDamageBonus ?? 0;
    this.player.sectQiRegenBonus = progression?.sectQiRegenBonus ?? 0;
    this.player.sectMoveSpeedBonus = progression?.sectMoveSpeedBonus ?? 0;
    this.player.sectMaxPoiseBonus = progression?.sectMaxPoiseBonus ?? 0;
    this.player.insightDamageBonus = progression?.insightDamageBonus ?? 0;
    this.player.insightMaxPoiseBonus = progression?.insightMaxPoiseBonus ?? 0;
    this.player.insightQiRegenBonus = progression?.insightQiRegenBonus ?? 0;
    this.player.insightMoveSpeedBonus = progression?.insightMoveSpeedBonus ?? 0;
    this.player.insightDamageReduction = progression?.insightDamageReduction ?? 0;
    this.player.insightHeavyPoiseBonus = progression?.insightHeavyPoiseBonus ?? 0;
    this.player.insightSkillCooldownReduction = progression?.insightSkillCooldownReduction ?? 0;
    this.player.insightItemHealBonus = progression?.insightItemHealBonus ?? 0;
    this.player.insightGuardCounterDamageBonus = progression?.insightGuardCounterDamageBonus ?? 0;
    this.player.relicDamageBonus = progression?.relicDamageBonus ?? 0;
    this.player.relicQiRegenBonus = progression?.relicQiRegenBonus ?? 0;
    this.player.relicMoveSpeedBonus = progression?.relicMoveSpeedBonus ?? 0;
    this.player.relicSkillCooldownReduction = progression?.relicSkillCooldownReduction ?? 0;
    this.player.relicItemHealBonus = progression?.relicItemHealBonus ?? 0;
    this.player.relicPoiseDamageBonus = progression?.relicPoiseDamageBonus ?? 0;
    this.player.relicDamageReduction = progression?.relicDamageReduction ?? 0;
    this.player.runTreasureDamageBonus = progression?.runTreasureDamageBonus ?? 0;
    this.player.runTreasureSkillDamageBonus = progression?.runTreasureSkillDamageBonus ?? 0;
    this.player.runTreasurePoiseDamageBonus = progression?.runTreasurePoiseDamageBonus ?? 0;
    this.player.runTreasureDamageReduction = progression?.runTreasureDamageReduction ?? 0;
    this.player.runTreasureMoveSpeedBonus = progression?.runTreasureMoveSpeedBonus ?? 0;
    this.player.runTreasureItemHealBonus = progression?.runTreasureItemHealBonus ?? 0;
    this.player.runTreasureLowHealthDamageBonus = progression?.runTreasureLowHealthDamageBonus ?? 0;
    this.player.runTreasureLowHealthLifeStealRatio = progression?.runTreasureLowHealthLifeStealRatio ?? 0;
    this.player.runTreasureSkillCooldownReduction = progression?.runTreasureSkillCooldownReduction ?? 0;
    this.player.runTreasureDashSkillDamageBonus = progression?.runTreasureDashSkillDamageBonus ?? 0;
    this.player.runTreasurePoiseBreakCooldownRefundMs = progression?.runTreasurePoiseBreakCooldownRefundMs ?? 0;
    this.player.runTreasureFlawlessDamageBonus = progression?.runTreasureFlawlessDamageBonus ?? 0;
    this.player.runTreasureFlawlessWindowMs = progression?.runTreasureFlawlessWindowMs ?? 0;
  }

  private toLocalCooldownTime(serverCooldownUntilMs: number, serverTimeMs: number): number {
    return this.time.now + Math.max(0, serverCooldownUntilMs - serverTimeMs);
  }

  private syncPlayerInventoryFromServer(inventory: ReadonlyArray<{ id: ItemId; count: number }>) {
    let itemBar = DefaultItemBar.map((slot) => ({ ...slot, count: 0 }));
    for (const item of inventory) {
      itemBar = pickupInventoryItem(itemBar, item.id, item.count).itemBar;
    }
    this.player.itemBar = itemBar;
  }

  private syncMultiplayerDebugVisuals(time: number) {
    const snapshot = this.multiplayerClient?.getSnapshot();
    if (!snapshot) return;

    this.clearNetworkPlaytestPassiveMessage(snapshot);
    this.drawMultiplayerSafeZone(snapshot);
    this.syncMultiplayerPlayerVisuals(snapshot, time);
    this.syncMultiplayerEnemyVisuals(snapshot, time);
    this.syncMultiplayerActiveSkillEffectVisuals(snapshot, time);
    this.syncMultiplayerLootVisuals(snapshot, time);
    this.syncMultiplayerPoiVisuals(snapshot, time);
  }

  private clearNetworkPlaytestPassiveMessage(snapshot: AuthoritativeServerSnapshot) {
    if (!this.isNetworkPlaytestMode() || !NetworkPlaytestPassiveMessages.has(this.message)) return;
    if (snapshot.status !== "running" && snapshot.tick <= 0) return;

    this.message = snapshot.status === "running" ? "" : "联机测试";
    this.hudDirty = true;
  }

  private presentMultiplayerServerEvents(events: readonly AuthoritativeMatchEvent[]) {
    if (events.length === 0) return;

    const snapshot = this.multiplayerClient?.getSnapshot() ?? null;
    const shouldRefreshLobby = events.some(
      (event) =>
        event.type === "playerJoined" ||
        event.type === "playerLeft" ||
        event.type === "playerReadyChanged" ||
        event.type === "matchStarted",
    );
    for (const event of events) {
      switch (event.type) {
        case "qiUsed":
          this.presentMultiplayerQiUse(event, snapshot);
          break;
        case "skillUsed":
          this.presentMultiplayerSkillUse(event, snapshot);
          break;
        case "skillTick":
          this.presentMultiplayerSkillTick(event, snapshot);
          break;
        case "playerMoved":
          this.presentMultiplayerPlayerMoved(event, snapshot);
          break;
        case "playerHealed":
          this.presentMultiplayerPlayerHealed(event, snapshot);
          break;
        case "enemyControlled":
          this.presentMultiplayerEnemyControlled(event, snapshot);
          break;
        case "playerControlled":
          this.presentMultiplayerPlayerControlled(event, snapshot);
          break;
        case "playerRevived":
          this.presentMultiplayerPlayerRevived(event, snapshot);
          break;
        case "playerSpectating":
          this.presentMultiplayerPlayerSpectating(event, snapshot);
          break;
        case "reviveRejected":
          this.presentMultiplayerReviveRejected(event, snapshot);
          break;
        case "attackRejected":
          this.presentMultiplayerAttackRejected(event, snapshot);
          break;
        case "enemyHit":
          this.presentMultiplayerEnemyHit(event, snapshot);
          break;
        case "playerHit":
          this.presentMultiplayerPlayerHit(event, snapshot);
          break;
        case "playerDodged":
        case "playerGuarded":
        case "playerParried":
          this.presentMultiplayerPlayerDefense(event, snapshot);
          break;
        case "playerDowned":
          this.presentMultiplayerPlayerDowned(event, snapshot);
          break;
        case "lootDropped":
          this.presentMultiplayerLootDrop(event, snapshot);
          break;
        case "lootClaimed":
          this.presentMultiplayerLootClaim(event, snapshot);
          break;
        case "itemUsed":
          this.presentMultiplayerItemUse(event, snapshot);
          break;
        case "itemUseRejected":
          this.presentMultiplayerItemUseRejected(event, snapshot);
          break;
        case "opportunityClaimed":
          this.presentMultiplayerOpportunityClaim(event, snapshot);
          break;
        case "opportunityRejected":
          this.presentMultiplayerOpportunityRejected(event, snapshot);
          break;
        case "opportunityExpired":
          this.presentMultiplayerOpportunityExpired(event, snapshot);
          break;
        case "rewardOffered":
          this.presentMultiplayerRewardOffered(event, snapshot);
          break;
        case "rewardClaimed":
          this.presentMultiplayerRewardClaimed(event, snapshot);
          break;
        case "rewardRejected":
          this.presentMultiplayerRewardRejected(event, snapshot);
          break;
        case "nightlordPhaseChanged":
          this.presentMultiplayerNightlordPhase(event, snapshot);
          break;
      }
    }
    if (shouldRefreshLobby) {
      this.multiplayerLobbyError = null;
      this.scheduleMultiplayerLobbyRefresh();
    }
    this.hudDirty = true;
  }

  private presentMultiplayerQiUse(event: AuthoritativeMatchEvent, snapshot: AuthoritativeServerSnapshot | null) {
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot);
    if (!point) return;

    const localUse = event.playerId === this.multiplayerClient?.getLocalPlayerId();
    this.vfx.addInkBurst(point.x, point.y);
    this.showMultiplayerImpactPulse(point.x, point.y, 0x53b7c9);
    this.vfx.showCounterText(point.x, point.y, `QI -${Math.round(event.qiSpent ?? PlayerConfig.qiCost)}`);
    audio.play("qi-burst", this.soundAt(point.x, localUse ? 0.5 : 0.24));
    if (localUse) {
      this.player.state = "qi";
      this.player.setVelocity(0, 0);
      this.time.delayedCall(QiAttack.duration, () => {
        if (this.player.state === "qi") this.player.state = "idle";
      });
    }
  }

  private presentMultiplayerSkillUse(event: AuthoritativeMatchEvent, snapshot: AuthoritativeServerSnapshot | null) {
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot);
    if (!point || !event.skillId) return;

    const cfg = SkillConfigs[event.skillId];
    const player = event.playerId ? snapshot?.players.find((entry) => entry.id === event.playerId) : null;
    const facing = player?.aimAngle ?? this.player.facing;
    const localUse = event.playerId === this.multiplayerClient?.getLocalPlayerId();
    if (cfg.attack) {
      this.vfx.showSkillOrSlash(event.skillId, point.x, point.y, facing, 1.08, cfg.color);
    }
    this.showMultiplayerImpactPulse(point.x, point.y, cfg.color);
    this.vfx.showCounterText(point.x, point.y, cfg.label);
    audio.play(this.getSkillSound(event.skillId), this.soundAt(point.x, localUse ? 0.46 : 0.22));
    if (localUse) {
      this.player.state = cfg.attack && cfg.attack.arc < 120 ? "heavy" : "qi";
      this.player.setVelocity(0, 0);
      this.time.delayedCall(Math.max(160, cfg.duration), () => {
        if (this.player.state === "qi" || this.player.state === "heavy") this.player.state = "idle";
      });
    }
  }

  private presentMultiplayerAttackRejected(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    if (event.playerId !== this.multiplayerClient?.getLocalPlayerId()) return;
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot) ?? {
      x: this.player.body.x,
      y: this.player.body.y,
    };
    const wait =
      event.cooldownUntilMs !== undefined && snapshot
        ? ` ${Math.max(0, Math.round((event.cooldownUntilMs - snapshot.serverTimeMs) / 100) / 10)}s`
        : "";
    this.showMultiplayerLootClaimCue(point.x, point.y, 0xd44a2e, `${event.reason ?? "attack-rejected"}${wait}`);
    audio.play("ui-confirm", this.soundAt(point.x, 0.18));
  }

  private presentMultiplayerSkillTick(event: AuthoritativeMatchEvent, snapshot: AuthoritativeServerSnapshot | null) {
    const cfg = event.skillId ? SkillConfigs[event.skillId] : null;
    const point =
      typeof event.x === "number" && typeof event.y === "number"
        ? { x: event.x, y: event.y }
        : this.getMultiplayerPlayerEventPoint(event.playerId, snapshot);
    if (!cfg || !point) return;

    this.showMultiplayerImpactPulse(point.x, point.y, cfg.color);
    if ((event.healthRestored ?? 0) > 0) {
      this.vfx.showCounterText(point.x, point.y, `气血 +${Math.round(event.healthRestored ?? 0)}`);
    } else if ((event.damage ?? 0) > 0) {
      this.vfx.showCounterText(point.x, point.y, cfg.label);
    }
  }

  private presentMultiplayerPlayerMoved(event: AuthoritativeMatchEvent, snapshot: AuthoritativeServerSnapshot | null) {
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot);
    if (!point || !event.skillId) return;

    const cfg = SkillConfigs[event.skillId];
    this.showMultiplayerImpactPulse(point.x, point.y, cfg.color);
    this.vfx.showCounterText(point.x, point.y, "位移");
  }

  private presentMultiplayerPlayerHealed(event: AuthoritativeMatchEvent, snapshot: AuthoritativeServerSnapshot | null) {
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot);
    if (!point) return;

    this.showMultiplayerLootClaimCue(point.x, point.y, 0x78b86a, `气血 +${Math.round(event.healthRestored ?? 0)}`);
    audio.play(
      "ui-confirm",
      this.soundAt(point.x, event.playerId === this.multiplayerClient?.getLocalPlayerId() ? 0.42 : 0.2),
    );
  }

  private presentMultiplayerEnemyControlled(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    const point = this.getMultiplayerEnemyEventPoint(event.enemyId, snapshot);
    if (!point) return;

    this.showMultiplayerImpactPulse(point.x, point.y, 0xc7ccd6);
    this.vfx.showCounterText(point.x, point.y, "LOCK");
  }

  private presentMultiplayerPlayerControlled(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot);
    if (!point) return;

    this.showMultiplayerImpactPulse(point.x, point.y, 0xc7ccd6);
    this.vfx.showCounterText(point.x, point.y, "LOCK");
    if (event.playerId === this.multiplayerClient?.getLocalPlayerId()) {
      audio.play("player-hurt", this.soundAt(point.x, 0.34));
    }
  }

  private presentMultiplayerPlayerRevived(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    if (event.targetPlayerId) this.pendingMultiplayerRevives.delete(event.targetPlayerId);
    const point = this.getMultiplayerPlayerEventPoint(event.targetPlayerId, snapshot);
    if (!point) return;

    this.showMultiplayerLootClaimCue(point.x, point.y, 0x78b86a, "已救援");
    audio.play("ui-confirm", this.soundAt(point.x, 0.52));
  }

  private presentMultiplayerPlayerSpectating(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    if (event.playerId) this.pendingMultiplayerRevives.delete(event.playerId);
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot);
    if (!point) return;

    this.showMultiplayerLootClaimCue(point.x, point.y, 0x8fa5aa, "SPECTATE");
    audio.play("ui-confirm", this.soundAt(point.x, 0.2));
  }

  private presentMultiplayerReviveRejected(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    if (event.targetPlayerId) this.pendingMultiplayerRevives.delete(event.targetPlayerId);
    if (event.playerId !== this.multiplayerClient?.getLocalPlayerId()) return;
    const point = this.getMultiplayerPlayerEventPoint(event.targetPlayerId, snapshot) ?? {
      x: this.player.body.x,
      y: this.player.body.y,
    };
    this.showMultiplayerLootClaimCue(point.x, point.y, 0xd44a2e, event.reason ?? "救援失败");
  }

  private presentMultiplayerEnemyHit(event: AuthoritativeMatchEvent, snapshot: AuthoritativeServerSnapshot | null) {
    const point = this.getMultiplayerEnemyEventPoint(event.enemyId, snapshot);
    if (!point) return;

    const enemy = event.enemyId ? snapshot?.enemies.find((entry) => entry.id === event.enemyId) : null;
    const killed = enemy?.status === "dead";
    this.showMultiplayerImpactPulse(point.x, point.y, killed ? 0xd7a84c : 0xd44a2e);
    if (Number.isFinite(event.damage)) {
      this.vfx.showDamageText(point.x, point.y, event.damage ?? 0, "enemy");
    } else {
      this.vfx.showCounterText(point.x, point.y, "命中");
    }
    audio.play(killed ? "enemy-death" : "impact-flesh", {
      ...this.soundAt(point.x, killed ? 0.58 : 0.42),
      ignoreThrottle: true,
    });

    if (event.playerId && event.playerId === this.multiplayerClient?.getLocalPlayerId()) {
      this.cameras.main.shake(killed ? 95 : 62, killed ? 0.002 : 0.0012);
    }
  }

  private presentMultiplayerPlayerHit(event: AuthoritativeMatchEvent, snapshot: AuthoritativeServerSnapshot | null) {
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot);
    if (!point) return;

    this.showMultiplayerImpactPulse(point.x, point.y, 0xd44a2e);
    if (Number.isFinite(event.damage)) {
      this.vfx.showDamageText(point.x, point.y, event.damage ?? 0, "player");
    } else {
      this.vfx.showCounterText(point.x, point.y, "命中");
    }
    audio.play("player-hurt", {
      ...this.soundAt(point.x, event.playerId === this.multiplayerClient?.getLocalPlayerId() ? 0.48 : 0.24),
      ignoreThrottle: true,
    });

    if (event.playerId === this.multiplayerClient?.getLocalPlayerId()) {
      this.cameras.main.shake(82, 0.002);
    }
  }

  private presentMultiplayerPlayerDefense(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot);
    if (!point) return;

    const color = event.type === "playerDodged" ? 0x8fc7d8 : event.type === "playerParried" ? 0xe6dcc2 : 0x53b7c9;
    const label = event.type === "playerDodged" ? "闪避" : event.type === "playerParried" ? "弹反" : "格挡";
    this.showMultiplayerImpactPulse(point.x, point.y, color);
    this.vfx.showCounterText(point.x, point.y, label);
    audio.play(
      event.type === "playerDodged" ? "counter" : event.type === "playerParried" ? "impact-parry" : "impact-guard",
      {
        ...this.soundAt(point.x, event.playerId === this.multiplayerClient?.getLocalPlayerId() ? 0.48 : 0.24),
        ignoreThrottle: true,
      },
    );
  }

  private presentMultiplayerPlayerDowned(event: AuthoritativeMatchEvent, snapshot: AuthoritativeServerSnapshot | null) {
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot);
    if (!point) return;

    this.showMultiplayerLootClaimCue(point.x, point.y, 0xd44a2e, "DOWNED");
    audio.play(this.getPlayerDeathCrySoundId(), {
      ...this.soundAt(point.x, event.playerId === this.multiplayerClient?.getLocalPlayerId() ? 0.56 : 0.28),
      ignoreThrottle: true,
    });
    if (event.playerId === this.multiplayerClient?.getLocalPlayerId()) {
      this.cameras.main.shake(150, 0.003);
    }
  }

  private presentMultiplayerLootDrop(event: AuthoritativeMatchEvent, snapshot: AuthoritativeServerSnapshot | null) {
    const drop = event.lootDropId ? snapshot?.lootDrops.find((entry) => entry.id === event.lootDropId) : null;
    const point =
      this.getMultiplayerLootEventPoint(event.lootDropId, snapshot) ??
      this.getMultiplayerEnemyEventPoint(event.enemyId, snapshot);
    if (!point) return;

    const label = drop ? (ItemConfigs[drop.kind]?.label ?? drop.kind) : "LOOT";
    const color = drop ? this.getMultiplayerLootColor(drop) : 0xe5dcc6;
    this.showMultiplayerLootDropCue(point.x, point.y, color, label);
    audio.play("ui-confirm", this.soundAt(point.x, 0.36));
  }

  private presentMultiplayerLootClaim(event: AuthoritativeMatchEvent, snapshot: AuthoritativeServerSnapshot | null) {
    if (event.lootDropId) this.pendingMultiplayerLootClaims.delete(event.lootDropId);

    const drop = event.lootDropId ? snapshot?.lootDrops.find((entry) => entry.id === event.lootDropId) : null;
    const point = this.getMultiplayerLootEventPoint(event.lootDropId, snapshot);
    if (!point) return;

    const localClaim = event.playerId === this.multiplayerClient?.getLocalPlayerId();
    const label = drop ? (ItemConfigs[drop.kind]?.label ?? drop.kind) : "LOOT";
    this.showMultiplayerLootClaimCue(
      point.x,
      point.y,
      localClaim ? 0x53b7c9 : 0xd7a84c,
      localClaim ? `+${label}` : "CLAIMED",
    );
    audio.play("ui-confirm", this.soundAt(point.x, localClaim ? 0.62 : 0.34));
  }

  private presentMultiplayerItemUse(event: AuthoritativeMatchEvent, snapshot: AuthoritativeServerSnapshot | null) {
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot);
    if (!point) return;

    const localUse = event.playerId === this.multiplayerClient?.getLocalPlayerId();
    const label = this.getMultiplayerItemUseLabel(event);
    this.vfx.showCounterText(point.x, point.y - 18, label);
    audio.play("ui-confirm", this.soundAt(point.x, localUse ? 0.58 : 0.28));
  }

  private presentMultiplayerItemUseRejected(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    if (event.playerId !== this.multiplayerClient?.getLocalPlayerId()) return;
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot) ?? {
      x: this.player.body.x,
      y: this.player.body.y,
    };
    this.showMultiplayerLootClaimCue(point.x, point.y, 0xd44a2e, event.reason ?? "REJECTED");
    audio.play("ui-confirm", this.soundAt(point.x, 0.22));
  }

  private presentMultiplayerOpportunityClaim(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    if (event.opportunityId) this.pendingMultiplayerPoiInteractions.delete(event.opportunityId);
    const point = this.getMultiplayerOpportunityEventPoint(event.opportunityId, snapshot);
    if (!point) return;

    const localClaim = event.playerId === this.multiplayerClient?.getLocalPlayerId();
    this.showMultiplayerLootClaimCue(point.x, point.y, localClaim ? 0x53b7c9 : 0xd8bd83, localClaim ? "POI +" : "POI");
    audio.play("ui-confirm", this.soundAt(point.x, localClaim ? 0.58 : 0.28));
  }

  private presentMultiplayerOpportunityRejected(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    if (event.opportunityId) this.pendingMultiplayerPoiInteractions.delete(event.opportunityId);
    if (event.playerId !== this.multiplayerClient?.getLocalPlayerId()) return;
    const point = this.getMultiplayerOpportunityEventPoint(event.opportunityId, snapshot) ??
      this.getMultiplayerPlayerEventPoint(event.playerId, snapshot) ?? {
        x: this.player.body.x,
        y: this.player.body.y,
      };
    this.showMultiplayerLootClaimCue(point.x, point.y, 0xd44a2e, event.reason ?? "POI REJECTED");
    audio.play("ui-confirm", this.soundAt(point.x, 0.22));
  }

  private presentMultiplayerOpportunityExpired(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    if (event.opportunityId) this.pendingMultiplayerPoiInteractions.delete(event.opportunityId);
    const point = this.getMultiplayerOpportunityEventPoint(event.opportunityId, snapshot);
    if (!point) return;
    this.showMultiplayerLootClaimCue(point.x, point.y, 0x807664, "MISSED");
  }

  private presentMultiplayerRewardOffered(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    if (event.playerId !== this.multiplayerClient?.getLocalPlayerId()) return;
    const point = this.getMultiplayerOpportunityEventPoint(event.opportunityId, snapshot) ??
      this.getMultiplayerPlayerEventPoint(event.playerId, snapshot) ?? {
        x: this.player.body.x,
        y: this.player.body.y,
      };
    this.showMultiplayerLootClaimCue(point.x, point.y, 0xf1d08a, "CHOOSE");
    this.message = "Choose server reward";
    audio.play("ui-confirm", this.soundAt(point.x, 0.34));
  }

  private presentMultiplayerRewardClaimed(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    if (event.playerId !== this.multiplayerClient?.getLocalPlayerId()) return;
    if (event.offerId && event.optionId)
      this.pendingMultiplayerRewardClaims.delete(`${event.offerId}:${event.optionId}`);
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot) ?? {
      x: this.player.body.x,
      y: this.player.body.y,
    };
    this.showMultiplayerLootClaimCue(point.x, point.y, 0xf1d08a, event.skillId ? "SKILL +" : "REWARD +");
    this.message = "";
    audio.play("ui-confirm", this.soundAt(point.x, 0.42));
  }

  private presentMultiplayerRewardRejected(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    if (event.playerId !== this.multiplayerClient?.getLocalPlayerId()) return;
    if (event.offerId && event.optionId)
      this.pendingMultiplayerRewardClaims.delete(`${event.offerId}:${event.optionId}`);
    const point = this.getMultiplayerPlayerEventPoint(event.playerId, snapshot) ?? {
      x: this.player.body.x,
      y: this.player.body.y,
    };
    this.showMultiplayerLootClaimCue(point.x, point.y, 0xd44a2e, event.reason ?? "REWARD REJECTED");
    audio.play("ui-confirm", this.soundAt(point.x, 0.22));
  }

  private presentMultiplayerNightlordPhase(
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot | null,
  ) {
    const point = this.getMultiplayerEnemyEventPoint(event.enemyId, snapshot);
    if (!point) return;
    this.showMultiplayerImpactPulse(point.x, point.y, 0xb94a3d);
    this.vfx.showCounterText(point.x, point.y - 28, `P${event.bossPhase ?? "?"}`);
    audio.play("enemy-windup", this.soundAt(point.x, 0.46));
  }

  private getMultiplayerItemUseLabel(event: AuthoritativeMatchEvent): string {
    switch (event.itemId) {
      case "healthPotion":
        return `气血 +${Math.round(event.healthRestored ?? ItemEffects.healthPotion.healHealth)}`;
      case "qiPotion":
        return `内力 +${Math.round(event.qiRestored ?? ItemEffects.qiPotion.healQi)}`;
      case "poisePotion":
        return `架势 +${Math.round(event.poiseRestored ?? ItemEffects.poisePotion.healPoise)}`;
      case "attackScroll":
        return "攻势强化";
      case "speedScroll":
        return "身法强化";
      case "shieldScroll":
        return "护身";
      case "poisonDart":
        return "DART";
      case "thunderPellet":
        return "BLAST";
      case "smokeBomb":
        return "SMOKE";
      case "caltrops":
        return "TRAP";
      default:
        return "ITEM";
    }
  }

  private getMultiplayerPlayerEventPoint(
    playerId: string | undefined,
    snapshot: AuthoritativeServerSnapshot | null,
  ): { x: number; y: number } | null {
    if (!playerId) return null;

    const player = snapshot?.players.find((entry) => entry.id === playerId);
    if (player) return { x: player.x, y: player.y };

    const visual = this.multiplayerPlayerVisuals.get(playerId);
    return visual ? { x: visual.lastX, y: visual.lastY } : null;
  }

  private getMultiplayerEnemyEventPoint(
    enemyId: string | undefined,
    snapshot: AuthoritativeServerSnapshot | null,
  ): { x: number; y: number } | null {
    if (!enemyId) return null;

    const visual = this.multiplayerEnemyVisuals.get(enemyId);
    if (visual) return { x: visual.body.x, y: visual.body.y };

    const enemy = snapshot?.enemies.find((entry) => entry.id === enemyId);
    return enemy ? { x: enemy.x, y: enemy.y } : null;
  }

  private getMultiplayerLootEventPoint(
    lootDropId: string | undefined,
    snapshot: AuthoritativeServerSnapshot | null,
  ): { x: number; y: number } | null {
    if (!lootDropId) return null;

    const drop = snapshot?.lootDrops.find((entry) => entry.id === lootDropId);
    if (drop) return { x: drop.x, y: drop.y };

    const visual = this.multiplayerLootVisuals.get(lootDropId);
    return visual ? { x: visual.body.x, y: visual.body.y } : null;
  }

  private getMultiplayerOpportunityEventPoint(
    opportunityId: string | undefined,
    snapshot: AuthoritativeServerSnapshot | null,
  ): { x: number; y: number } | null {
    if (!opportunityId) return null;
    const opportunity = snapshot?.opportunityStates.find((entry) => entry.id === opportunityId);
    if (opportunity) return { x: opportunity.x, y: opportunity.y };
    return null;
  }

  private showMultiplayerImpactPulse(x: number, y: number, color: number) {
    const ring = this.add
      .circle(x, y, 14, color, 0.12)
      .setStrokeStyle(3, color, 0.68)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(34);
    const core = this.add.circle(x, y, 5, color, 0.42).setBlendMode(Phaser.BlendModes.ADD).setDepth(35);
    this.tweens.add({ targets: ring, scale: 2.35, alpha: 0, duration: 220, onComplete: () => ring.destroy() });
    this.tweens.add({ targets: core, scale: 2.1, alpha: 0, duration: 180, onComplete: () => core.destroy() });
  }

  private showMultiplayerLootDropCue(x: number, y: number, color: number, label: string) {
    const ring = this.add
      .circle(x, y, 18, color, 0.08)
      .setStrokeStyle(2, color, 0.72)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(31);
    const text = this.add
      .text(x, y - 32, `DROP ${label}`, {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#f2e8d2",
        backgroundColor: "rgba(22, 18, 14, 0.6)",
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(36);
    this.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 520, onComplete: () => ring.destroy() });
    this.tweens.add({ targets: text, y: y - 54, alpha: 0, duration: 860, onComplete: () => text.destroy() });
  }

  private showMultiplayerLootClaimCue(x: number, y: number, color: number, label: string) {
    const ring = this.add
      .circle(x, y, 20, color, 0.1)
      .setStrokeStyle(3, color, 0.76)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(33);
    const text = this.add
      .text(x, y - 28, label, {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "13px",
        color: "#f2e8d2",
        backgroundColor: "rgba(14, 22, 24, 0.64)",
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(36);
    this.tweens.add({ targets: ring, scale: 2.8, alpha: 0, duration: 420, onComplete: () => ring.destroy() });
    this.tweens.add({ targets: text, y: y - 56, alpha: 0, duration: 820, onComplete: () => text.destroy() });
  }

  private drawMultiplayerSafeZone(snapshot: AuthoritativeServerSnapshot) {
    if (!this.multiplayerSafeZoneGraphics) return;

    const safeZone = snapshot.safeZone;
    const pulse = 0.42 + Math.sin(this.time.now * 0.006) * 0.08;
    this.multiplayerSafeZoneGraphics.clear();
    this.multiplayerSafeZoneGraphics.fillStyle(0x53b7c9, 0.025);
    this.multiplayerSafeZoneGraphics.fillCircle(safeZone.center.x, safeZone.center.y, safeZone.radius);
    this.multiplayerSafeZoneGraphics.lineStyle(5, 0x53b7c9, pulse);
    this.multiplayerSafeZoneGraphics.strokeCircle(safeZone.center.x, safeZone.center.y, safeZone.radius);
    this.multiplayerSafeZoneGraphics.lineStyle(2, 0xf2e8d2, 0.34);
    this.multiplayerSafeZoneGraphics.strokeCircle(safeZone.center.x, safeZone.center.y, safeZone.targetRadius);
  }

  private syncMultiplayerPlayerVisuals(snapshot: AuthoritativeServerSnapshot, time: number) {
    const activeIds = new Set(snapshot.players.map((player) => player.id));
    for (const [id, visual] of this.multiplayerPlayerVisuals.entries()) {
      if (activeIds.has(id)) continue;
      this.destroyMultiplayerPlayerVisual(visual);
      this.multiplayerPlayerVisuals.delete(id);
    }

    const localPlayerId = this.multiplayerClient?.getLocalPlayerId() ?? null;
    const predictedLocalPlayer = this.multiplayerClient?.getPredictedLocalPlayer();
    const interpolatedRemotePlayers = new Map(
      (this.multiplayerClient?.getInterpolatedRemotePlayers(Date.now()) ?? []).map((player) => [
        player.playerId,
        player,
      ]),
    );
    for (const player of snapshot.players) {
      let visual = this.multiplayerPlayerVisuals.get(player.id);
      if (!visual) {
        visual = this.createMultiplayerPlayerVisual(player);
        this.multiplayerPlayerVisuals.set(player.id, visual);
      }

      const color = this.getMultiplayerPlayerColor(player, localPlayerId);
      const alive = player.status === "alive";
      const predicted = player.id === localPlayerId ? predictedLocalPlayer : null;
      const interpolated = player.id === localPlayerId ? null : interpolatedRemotePlayers.get(player.id);
      const x = predicted?.x ?? interpolated?.x ?? player.x;
      const y = predicted?.y ?? interpolated?.y ?? player.y;
      const pulse = alive ? 1 + Math.sin(time * 0.006 + player.joinedAtMs * 0.001) * 0.08 : 0.9;
      const healthRatio = Phaser.Math.Clamp(player.health / Math.max(1, player.maxHealth), 0, 1);
      const controlLabel = this.getMultiplayerPlayerControlLabel(player, snapshot.serverTimeMs);
      const interpolationLabel = interpolated
        ? ` ~${formatInterpolationModeShortLabel(interpolated.mode)}${interpolated.bufferedSampleCount}`
        : "";
      const localWeapon = player.id === localPlayerId ? this.player?.weapon : undefined;
      const animation = this.getMultiplayerPlayerAnimation(player, visual, x, y, snapshot.serverTimeMs, localWeapon);
      const spriteAlpha = player.status === "alive" ? 1 : player.status === "downed" ? 0.62 : 0.36;
      visual.ring
        .setPosition(x, y + MultiplayerPlayerFootRingYOffset)
        .setScale(pulse)
        .setAlpha(alive ? 0.86 : 0.3)
        .setStrokeStyle(player.id === localPlayerId ? 4 : 2, color, alive ? 0.86 : 0.42);
      visual.body
        .setPosition(x, y + MultiplayerPlayerFootRingYOffset)
        .setFillStyle(0x0b1112, alive ? 0.16 : 0.1)
        .setAlpha(alive ? 0.52 : 0.24);
      visual.sprite
        .setPosition(x, y + MultiplayerPlayerSpriteYOffset)
        .setAlpha(spriteAlpha)
        .setDepth(player.id === localPlayerId ? 14 : 13);
      if (player.id === localPlayerId) {
        visual.sprite.setTint(0xffffff);
      } else {
        visual.sprite.clearTint();
      }
      if (visual.lastAnimationKey !== animation.key) {
        if (this.anims.exists(animation.key)) {
          visual.sprite.play(animation.key, true);
        } else {
          visual.sprite.stop();
          visual.sprite.setTexture(getPlayerFallbackFrameKey(animation.action, animation.direction, 0));
        }
        visual.lastAnimationKey = animation.key;
      }
      visual.label
        .setPosition(x, y - 34)
        .setText(
          `${player.id} ${this.getMultiplayerPlayerStatusLabel(player.status)}${controlLabel}${interpolationLabel} #${player.lastProcessedInputSequence}${
            predicted ? `>${predicted.lastPredictedInputSequence}` : ""
          }`,
        )
        .setAlpha(alive ? 0.96 : 0.42);
      visual.healthBack.setPosition(x, y + 25).setAlpha(alive ? 0.74 : 0.32);
      visual.healthFill.setPosition(x - 17, y + 25).setFillStyle(color, alive ? 0.82 : 0.34);
      visual.healthFill.width = Math.max(1, 34 * healthRatio);
      visual.healthFill.height = 4;
      visual.lastX = x;
      visual.lastY = y;
      visual.lastFacing = animation.facing;
    }
  }

  private getMultiplayerPlayerAnimation(
    player: ServerPlayerState,
    visual: MultiplayerPlayerVisual,
    x: number,
    y: number,
    serverTimeMs: number,
    localWeapon?: string,
  ): { action: PlayerAction; direction: PlayerDirection; key: string; facing: number } {
    if (visual.lastProcessedAttackSequence !== player.lastProcessedAttackSequence) {
      visual.lastProcessedAttackSequence = player.lastProcessedAttackSequence;
      visual.attackActionUntilMs = serverTimeMs + MultiplayerPlayerAttackVisualMs;
    }

    const dx = x - visual.lastX;
    const dy = y - visual.lastY;
    const movedByPosition = dx * dx + dy * dy > MultiplayerPlayerMovementEpsilonSq;
    const movedByInput = player.moveX * player.moveX + player.moveY * player.moveY > 0.01;
    let facing = visual.lastFacing;
    if (movedByPosition) {
      facing = Math.atan2(dy, dx);
    } else if (movedByInput) {
      facing = Math.atan2(player.moveY, player.moveX);
    }

    const resolveKey = (action: PlayerAction, direction: PlayerDirection): string => {
      const assetDirection = getPlayerVisualAssetDirection(action, direction);
      if (localWeapon) {
        const variantKey = this.getWeaponVariantKey(player.playerVariantId, localWeapon, action, assetDirection);
        if (variantKey && this.anims.exists(variantKey)) return variantKey;
      }
      return getPlayerAnimationKey(action, assetDirection);
    };

    if (player.status === "spectating") {
      const direction = getPlayerDirectionFromAngle(facing);
      return { action: "death", direction, key: resolveKey("death", direction), facing };
    }
    if (player.status === "downed") {
      const direction = getPlayerDirectionFromAngle(facing);
      return { action: "hurt", direction, key: resolveKey("hurt", direction), facing };
    }
    if (serverTimeMs < player.action.dashUntilMs) {
      const direction = getPlayerDirectionFromAngle(facing);
      return { action: "run", direction, key: resolveKey("run", direction), facing };
    }
    if (serverTimeMs < visual.attackActionUntilMs) {
      facing = Number.isFinite(player.aimAngle) ? player.aimAngle : facing;
      const direction = getPlayerDirectionFromAngle(facing);
      return { action: "lightAttack", direction, key: resolveKey("lightAttack", direction), facing };
    }

    const action: PlayerAction = movedByPosition || movedByInput ? "run" : "idle";
    const direction = getPlayerDirectionFromAngle(facing);
    return { action, direction, key: resolveKey(action, direction), facing };
  }

  private ensurePlayerWeaponVariantArt(weapon: WeaponKind) {
    const entries = this.getIntegratedPlayerWeaponVariantEntries(weapon).filter((entry) =>
      shouldLoadPlayerWeaponVariantArt(entry),
    );
    if (entries.length === 0) return;

    this.syncIntegratedPlayerWeaponVariantAnimations();

    let queued = 0;
    for (const entry of entries) {
      if (typeof entry.url !== "string") continue;
      const textureKey = getPlayerWeaponVariantTextureKey(entry.character, entry.weapon, entry.action, entry.direction);
      if (this.textures.exists(textureKey) || this.pendingPlayerWeaponVariantTextureKeys.has(textureKey)) continue;
      this.pendingPlayerWeaponVariantTextureKeys.add(textureKey);
      this.pendingPlayerWeaponVariantEntries.set(textureKey, entry);
      queued++;
    }

    if (queued > 0) {
      recordQueuedPlayerWeaponVariantArtLoads(queued);
      this.startPlayerWeaponVariantArtLoad();
    } else {
      this.createPlayerWeaponVariantAnimations(entries);
      this.syncIntegratedPlayerWeaponVariantAnimations();
    }
  }

  private startPlayerWeaponVariantArtLoad() {
    if (this.loadingPlayerWeaponVariantArt) return;
    if (isSceneLoaderBusy(this)) {
      this.schedulePlayerWeaponVariantArtRetry();
      return;
    }
    const entries = [...this.pendingPlayerWeaponVariantEntries.values()].filter(
      (entry) =>
        typeof entry.url === "string" &&
        !this.textures.exists(
          getPlayerWeaponVariantTextureKey(entry.character, entry.weapon, entry.action, entry.direction),
        ),
    );
    if (entries.length === 0) {
      this.createPlayerWeaponVariantAnimations(this.getIntegratedPlayerWeaponVariantEntries());
      this.syncIntegratedPlayerWeaponVariantAnimations();
      return;
    }
    this.loadingPlayerWeaponVariantArt = true;
    for (const entry of entries) {
      if (typeof entry.url !== "string") continue;
      this.load.spritesheet(
        getPlayerWeaponVariantTextureKey(entry.character, entry.weapon, entry.action, entry.direction),
        resolvePlayerWeaponVariantEntryUrl(entry),
        {
          frameWidth: PlayerFrameSize,
          frameHeight: PlayerFrameSize,
        },
      );
    }
    this.load.once("complete", () => {
      for (const key of [...this.pendingPlayerWeaponVariantTextureKeys]) {
        if (this.textures.exists(key)) {
          this.pendingPlayerWeaponVariantTextureKeys.delete(key);
          this.pendingPlayerWeaponVariantEntries.delete(key);
        }
      }
      this.createPlayerWeaponVariantAnimations(this.getIntegratedPlayerWeaponVariantEntries());
      this.syncIntegratedPlayerWeaponVariantAnimations();
      this.loadingPlayerWeaponVariantArt = false;
      this.hudDirty = true;
      if ([...this.pendingPlayerWeaponVariantTextureKeys].some((key) => !this.textures.exists(key))) {
        this.startPlayerWeaponVariantArtLoad();
      }
    });
    this.load.start();
  }

  private schedulePlayerWeaponVariantArtRetry() {
    if (this.playerWeaponVariantArtRetryScheduled) return;
    this.playerWeaponVariantArtRetryScheduled = true;
    this.time.delayedCall(140, () => {
      this.playerWeaponVariantArtRetryScheduled = false;
      this.startPlayerWeaponVariantArtLoad();
    });
  }

  private getIntegratedPlayerWeaponVariantEntries(weapon?: WeaponKind): PlayerWeaponVariantManifestEntry[] {
    const manifest = this.cache.json.get(PlayerWeaponVariantManifestKey) as PlayerWeaponVariantManifest | undefined;
    if (!manifest || !Array.isArray(manifest.entries) || !isPlayerArtVariantId(this.playerArtVariantId)) return [];
    const character = getPlayerWeaponVariantCharacterId(this.playerArtVariantId);

    return manifest.entries.filter(
      (entry): entry is PlayerWeaponVariantManifestEntry =>
        isRecord(entry) &&
        entry.character === character &&
        (weapon === undefined || entry.weapon === weapon) &&
        typeof entry.weapon === "string" &&
        typeof entry.action === "string" &&
        typeof entry.direction === "string" &&
        typeof entry.url === "string" &&
        isPlayerAction(entry.action) &&
        isPlayerDirection(entry.direction) &&
        isIntegratedPlayerWeaponVariantEntry(entry as PlayerWeaponVariantManifestEntry),
    );
  }

  private createPlayerWeaponVariantAnimations(entries: readonly PlayerWeaponVariantManifestEntry[]) {
    let created = 0;
    for (const entry of entries) {
      const key = getPlayerWeaponVariantAnimationKey(entry.character, entry.weapon, entry.action, entry.direction);
      const textureKey = getPlayerWeaponVariantTextureKey(entry.character, entry.weapon, entry.action, entry.direction);
      if (this.anims.exists(key) || !this.textures.exists(textureKey)) continue;
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(textureKey, {
          start: 0,
          end: PlayerActionFrameCounts[entry.action] - 1,
        }),
        frameRate: getPlayerWeaponVariantFrameRate(entry.character, entry.weapon, entry.action, entry.direction),
        repeat: getPlayerAnimationRepeat(entry.action),
      });
      created++;
    }
    recordCreatedPlayerWeaponVariantAnimations(created);
  }

  private syncIntegratedPlayerWeaponVariantAnimations() {
    const keys = this.getIntegratedPlayerWeaponVariantEntries()
      .filter((entry) => shouldLoadPlayerWeaponVariantArt(entry))
      .map((entry) => getPlayerWeaponVariantAnimationKey(entry.character, entry.weapon, entry.action, entry.direction));
    setIntegratedPlayerWeaponVariantAnimationKeys(keys);
  }

  private getWeaponVariantKey(
    variantId: PlayerArtVariantId,
    weapon: string,
    action: PlayerAction,
    direction: PlayerDirection,
  ): string | null {
    const weaponVariant = getPlayerWeaponVariantForWeapon(weapon);
    if (!weaponVariant) return null;
    return getPlayerWeaponVariantAnimationKey(
      getPlayerWeaponVariantCharacterId(variantId),
      weaponVariant,
      action,
      direction,
    );
  }

  private createMultiplayerPlayerVisual(player: ServerPlayerState): MultiplayerPlayerVisual {
    const color = this.getMultiplayerPlayerColor(player, this.multiplayerClient?.getLocalPlayerId() ?? null);
    const ring = this.add
      .ellipse(player.x, player.y + MultiplayerPlayerFootRingYOffset, 38, 14, color, 0.025)
      .setStrokeStyle(2, color, 0.86)
      .setDepth(12);
    const body = this.add
      .circle(player.x, player.y + MultiplayerPlayerFootRingYOffset, 9, 0x0b1112, 0.16)
      .setStrokeStyle(1, color, 0.18)
      .setDepth(11);
    const sprite = this.add
      .sprite(player.x, player.y + MultiplayerPlayerSpriteYOffset, getPlayerFallbackFrameKey("idle", "down", 0))
      .setOrigin(0.5, 0.6)
      .setScale(PlayerSpriteScale)
      .setDepth(13);
    const label = this.add
      .text(player.x, player.y - 34, "", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "11px",
        color: "#d8edf0",
        backgroundColor: "rgba(14, 22, 24, 0.58)",
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(15);
    const healthBack = this.add.rectangle(player.x, player.y + 25, 36, 5, 0x101719, 0.74).setDepth(15);
    const healthFill = this.add
      .rectangle(player.x - 17, player.y + 25, 34, 4, color, 0.82)
      .setOrigin(0, 0.5)
      .setDepth(16);
    return {
      ring,
      body,
      sprite,
      label,
      healthBack,
      healthFill,
      lastX: player.x,
      lastY: player.y,
      lastFacing: Number.isFinite(player.aimAngle) ? player.aimAngle : Math.PI / 2,
      lastAnimationKey: "",
      lastProcessedAttackSequence: player.lastProcessedAttackSequence,
      attackActionUntilMs: 0,
    };
  }

  private syncMultiplayerEnemyVisuals(snapshot: AuthoritativeServerSnapshot, time: number) {
    const activeIds = new Set(snapshot.enemies.map((enemy) => enemy.id));
    for (const [id, visual] of this.multiplayerEnemyVisuals.entries()) {
      if (activeIds.has(id)) continue;
      this.destroyMultiplayerEnemyVisual(visual);
      this.multiplayerEnemyVisuals.delete(id);
    }

    const interpolatedEnemies = new Map(
      (this.multiplayerClient?.getInterpolatedRemoteEnemies(Date.now()) ?? []).map((enemy) => [enemy.enemyId, enemy]),
    );
    for (const enemy of snapshot.enemies) {
      let visual = this.multiplayerEnemyVisuals.get(enemy.id);
      if (!visual) {
        visual = this.createMultiplayerEnemyVisual(enemy);
        this.multiplayerEnemyVisuals.set(enemy.id, visual);
      }

      const alive = enemy.status !== "dead";
      const color = this.getMultiplayerEnemyColor(enemy);
      const healthRatio = Phaser.Math.Clamp(enemy.health / Math.max(1, enemy.maxHealth), 0, 1);
      const pulse = alive && enemy.status === "chase" ? 1 + Math.sin(time * 0.012 + enemy.x * 0.01) * 0.08 : 1;
      const interpolated = interpolatedEnemies.get(enemy.id);
      const x = interpolated?.x ?? enemy.x;
      const y = interpolated?.y ?? enemy.y;
      const interpolationLabel = interpolated
        ? ` ~${formatInterpolationModeShortLabel(interpolated.mode)}${interpolated.bufferedSampleCount}`
        : "";

      visual.ring
        .setPosition(x, y)
        .setScale(pulse)
        .setAlpha(alive ? 0.78 : 0.18)
        .setStrokeStyle(enemy.targetPlayerId ? 3 : 2, color, alive ? 0.8 : 0.28);
      visual.body
        .setPosition(x, y)
        .setFillStyle(color, alive ? 0.86 : 0.22)
        .setAlpha(alive ? 0.92 : 0.24);
      visual.label
        .setPosition(x, y - 32)
        .setText(
          `${getEnemyKindDisplayLabel(enemy.kind)} ${this.getMultiplayerEnemyStatusLabel(enemy.status)}${interpolationLabel}`,
        )
        .setAlpha(alive ? 0.88 : 0.28);
      visual.healthBack.setPosition(x, y + 24).setAlpha(alive ? 0.66 : 0.18);
      visual.healthFill.setPosition(x - 18, y + 24).setFillStyle(color, alive ? 0.84 : 0.22);
      visual.healthFill.width = Math.max(1, 36 * healthRatio);
      visual.healthFill.height = 4;
      visual.lastHealth = enemy.health;
      visual.lastStatus = enemy.status;
    }
  }

  private createMultiplayerEnemyVisual(enemy: ServerEnemyState): MultiplayerEnemyVisual {
    const color = this.getMultiplayerEnemyColor(enemy);
    const ring = this.add.circle(enemy.x, enemy.y, 20, color, 0.04).setStrokeStyle(2, color, 0.74).setDepth(10);
    const body = this.add.circle(enemy.x, enemy.y, 8, color, 0.86).setStrokeStyle(1, 0x171211, 0.68).setDepth(11);
    const label = this.add
      .text(enemy.x, enemy.y - 32, "", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "10px",
        color: "#f1d6c0",
        backgroundColor: "rgba(24, 14, 12, 0.52)",
        padding: { x: 4, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(12);
    const healthBack = this.add.rectangle(enemy.x, enemy.y + 24, 38, 5, 0x120c0b, 0.66).setDepth(11);
    const healthFill = this.add
      .rectangle(enemy.x - 18, enemy.y + 24, 36, 4, color, 0.84)
      .setOrigin(0, 0.5)
      .setDepth(12);
    return { ring, body, label, healthBack, healthFill, lastHealth: enemy.health, lastStatus: enemy.status };
  }

  private syncMultiplayerActiveSkillEffectVisuals(snapshot: AuthoritativeServerSnapshot, time: number) {
    const activeIds = new Set(snapshot.activeSkillEffects.map((effect) => effect.id));
    for (const [id, visual] of this.multiplayerSkillEffectVisuals.entries()) {
      if (activeIds.has(id)) continue;
      this.destroyMultiplayerSkillEffectVisual(visual);
      this.multiplayerSkillEffectVisuals.delete(id);
    }

    const interpolatedEffects = new Map(
      (this.multiplayerClient?.getInterpolatedRemoteSkillEffects(Date.now()) ?? []).map((effect) => [
        effect.effectId,
        effect,
      ]),
    );
    for (const effect of snapshot.activeSkillEffects) {
      let visual = this.multiplayerSkillEffectVisuals.get(effect.id);
      if (!visual) {
        visual = this.createMultiplayerSkillEffectVisual(effect);
        this.multiplayerSkillEffectVisuals.set(effect.id, visual);
      }

      const interpolated = interpolatedEffects.get(effect.id);
      const x = interpolated?.x ?? effect.x;
      const y = interpolated?.y ?? effect.y;
      const color = SkillConfigs[effect.skillId]?.color ?? 0xd8edf0;
      const remainingRatio = Phaser.Math.Clamp(
        (effect.expiresAtMs - snapshot.serverTimeMs) / Math.max(1, effect.expiresAtMs - effect.startedAtMs),
        0,
        1,
      );
      const radius = effect.kind === "healOverTime" ? 30 : 46;
      const pulse = 1 + Math.sin(time * 0.014 + effect.startedAtMs * 0.001) * 0.06;
      const interpolationLabel = interpolated
        ? ` ~${formatInterpolationModeShortLabel(interpolated.mode)}${interpolated.bufferedSampleCount}`
        : "";

      visual.ring
        .setPosition(x, y)
        .setScale(pulse)
        .setAlpha(0.16 + remainingRatio * 0.28)
        .setStrokeStyle(2, color, 0.42 + remainingRatio * 0.34);
      visual.core
        .setPosition(x, y)
        .setFillStyle(color, effect.kind === "healOverTime" ? 0.18 : 0.12)
        .setAlpha(0.32 + remainingRatio * 0.34);
      visual.label
        .setPosition(x, y - radius - 12)
        .setText(
          `${SkillConfigs[effect.skillId]?.label ?? "招式"} ${this.getActiveSkillEffectKindLabel(effect.kind)}${interpolationLabel}`,
        )
        .setAlpha(0.72 + remainingRatio * 0.2);
    }
  }

  private createMultiplayerSkillEffectVisual(effect: ServerActiveSkillEffectState): MultiplayerSkillEffectVisual {
    const color = SkillConfigs[effect.skillId]?.color ?? 0xd8edf0;
    const radius = effect.kind === "healOverTime" ? 30 : 46;
    const ring = this.add.circle(effect.x, effect.y, radius, color, 0.14).setStrokeStyle(2, color, 0.58).setDepth(9);
    const core = this.add.circle(effect.x, effect.y, 7, color, 0.32).setStrokeStyle(1, 0xf2e8d2, 0.36).setDepth(10);
    const label = this.add
      .text(effect.x, effect.y - radius - 12, "", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "10px",
        color: "#d8edf0",
        backgroundColor: "rgba(14, 22, 24, 0.52)",
        padding: { x: 4, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(11);
    return { ring, core, label };
  }

  private syncMultiplayerLootVisuals(snapshot: AuthoritativeServerSnapshot, time: number) {
    const drops = snapshot.lootDrops.filter((drop) => drop.status === "available");
    const activeIds = new Set(drops.map((drop) => drop.id));
    for (const [id, visual] of this.multiplayerLootVisuals.entries()) {
      if (activeIds.has(id)) continue;
      this.destroyMultiplayerLootVisual(visual);
      this.multiplayerLootVisuals.delete(id);
    }

    for (const drop of drops) {
      let visual = this.multiplayerLootVisuals.get(drop.id);
      if (!visual) {
        visual = this.createMultiplayerLootVisual(drop);
        this.multiplayerLootVisuals.set(drop.id, visual);
      }

      const color = this.getMultiplayerLootColor(drop);
      const pulse = 1 + Math.sin(time * 0.008 + drop.createdAtMs * 0.01) * 0.1;
      visual.ring.setPosition(drop.x, drop.y).setScale(pulse).setStrokeStyle(2, color, 0.76).setAlpha(0.78);
      visual.body.setPosition(drop.x, drop.y).setScale(pulse).setFillStyle(color, 0.86);
      visual.label
        .setPosition(drop.x, drop.y + 24)
        .setText(this.getMultiplayerLootLabel(drop))
        .setAlpha(0.88);
    }
  }

  private createMultiplayerLootVisual(drop: ServerLootDropState): MultiplayerLootVisual {
    const color = this.getMultiplayerLootColor(drop);
    const ring = this.add.circle(drop.x, drop.y, 15, color, 0.04).setStrokeStyle(2, color, 0.76).setDepth(14);
    const body = this.add.circle(drop.x, drop.y, 6, color, 0.86).setStrokeStyle(1, 0xf2e8d2, 0.68).setDepth(15);
    const label = this.add
      .text(drop.x, drop.y + 24, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "10px",
        color: "#f2e8d2",
        backgroundColor: "rgba(22, 18, 14, 0.5)",
        padding: { x: 4, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(15);
    return { ring, body, label };
  }

  private getMultiplayerLootLabel(drop: ServerLootDropState): string {
    const label = ItemConfigs[drop.kind]?.label ?? drop.kind;
    const localPlayerId = this.multiplayerClient?.getLocalPlayerId() ?? null;
    if (drop.ownerPlayerId && drop.ownerPlayerId !== localPlayerId) return `${label} 已锁定`;
    return label;
  }

  private syncMultiplayerPoiVisuals(snapshot: AuthoritativeServerSnapshot, time: number) {
    const activeIds = new Set(snapshot.poiStates.map((poi) => poi.id));
    for (const [id, visual] of this.multiplayerPoiVisuals.entries()) {
      if (activeIds.has(id)) continue;
      visual.ring.destroy();
      visual.label.destroy();
      this.multiplayerPoiVisuals.delete(id);
    }

    for (const poi of snapshot.poiStates) {
      let visual = this.multiplayerPoiVisuals.get(poi.id);
      if (!visual) {
        visual = this.createMultiplayerPoiVisual(poi);
        this.multiplayerPoiVisuals.set(poi.id, visual);
      }

      const color = this.getMultiplayerPoiColor(poi);
      const pulse = poi.status === "contested" ? 1 + Math.sin(time * 0.01) * 0.12 : 1;
      visual.ring
        .setPosition(poi.x, poi.y)
        .setScale(pulse)
        .setAlpha(poi.status === "open" ? 0.24 : 0.74)
        .setStrokeStyle(poi.status === "open" ? 1 : 3, color, poi.status === "open" ? 0.34 : 0.78);
      visual.label
        .setPosition(poi.x, poi.y + 44)
        .setText(`${this.getMultiplayerPoiStatusLabel(poi.status)} ${poi.label}`)
        .setAlpha(poi.status === "open" ? 0.44 : 0.86);
    }
  }

  private createMultiplayerPoiVisual(poi: ServerPoiState): MultiplayerPoiVisual {
    const color = this.getMultiplayerPoiColor(poi);
    const ring = this.add.circle(poi.x, poi.y, 48, color, 0.025).setStrokeStyle(1, color, 0.34).setDepth(7);
    const label = this.add
      .text(poi.x, poi.y + 44, "", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "11px",
        color: "#d8edf0",
        backgroundColor: "rgba(14, 22, 24, 0.42)",
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(12);
    return { ring, label };
  }

  private destroyMultiplayerDebugVisuals() {
    this.multiplayerCameraTarget?.destroy();
    this.multiplayerCameraTarget = null;
    this.multiplayerSafeZoneGraphics?.destroy();
    this.multiplayerSafeZoneGraphics = null;
    for (const visual of this.multiplayerPlayerVisuals.values()) {
      this.destroyMultiplayerPlayerVisual(visual);
    }
    this.multiplayerPlayerVisuals.clear();
    for (const visual of this.multiplayerPoiVisuals.values()) {
      visual.ring.destroy();
      visual.label.destroy();
    }
    this.multiplayerPoiVisuals.clear();
    for (const visual of this.multiplayerEnemyVisuals.values()) {
      this.destroyMultiplayerEnemyVisual(visual);
    }
    this.multiplayerEnemyVisuals.clear();
    for (const visual of this.multiplayerLootVisuals.values()) {
      this.destroyMultiplayerLootVisual(visual);
    }
    this.multiplayerLootVisuals.clear();
    for (const visual of this.multiplayerSkillEffectVisuals.values()) {
      this.destroyMultiplayerSkillEffectVisual(visual);
    }
    this.multiplayerSkillEffectVisuals.clear();
    this.pendingMultiplayerLootClaims.clear();
    this.pendingMultiplayerPoiInteractions.clear();
    this.pendingMultiplayerRevives.clear();
  }

  private destroyMultiplayerPlayerVisual(visual: MultiplayerPlayerVisual) {
    visual.ring.destroy();
    visual.body.destroy();
    visual.sprite.destroy();
    visual.label.destroy();
    visual.healthBack.destroy();
    visual.healthFill.destroy();
  }

  private destroyMultiplayerEnemyVisual(visual: MultiplayerEnemyVisual) {
    visual.ring.destroy();
    visual.body.destroy();
    visual.label.destroy();
    visual.healthBack.destroy();
    visual.healthFill.destroy();
  }

  private destroyMultiplayerSkillEffectVisual(visual: MultiplayerSkillEffectVisual) {
    visual.ring.destroy();
    visual.core.destroy();
    visual.label.destroy();
  }

  private destroyMultiplayerLootVisual(visual: MultiplayerLootVisual) {
    visual.ring.destroy();
    visual.body.destroy();
    visual.label.destroy();
  }

  private getMultiplayerPlayerControlLabel(player: ServerPlayerState, serverTimeMs: number): string {
    if (serverTimeMs < player.action.dashUntilMs) return " DASH";
    if (player.action.isGuarding) return serverTimeMs < player.action.parryWindowUntilMs ? " 弹反" : " 格挡";
    if (serverTimeMs < player.control.immobilizedUntilMs) return " 定身";
    if (serverTimeMs < player.control.attackDisabledUntilMs) return " 封招";
    if (serverTimeMs < player.control.moveSpeedMultiplierUntilMs) return " 减速";
    return "";
  }

  private getMultiplayerPlayerColor(player: ServerPlayerState, localPlayerId: string | null): number {
    if (player.status === "spectating") return 0x6e7b82;
    if (player.id === localPlayerId) return 0x53b7c9;
    if (this.multiplayerDebugConfig?.teamId && player.teamId === this.multiplayerDebugConfig.teamId) return 0x5aa897;
    return 0xd7a84c;
  }

  private getMultiplayerEnemyColor(enemy: ServerEnemyState): number {
    if (enemy.status === "dead") return 0x5f554a;
    if (enemy.kind === "brute" || enemy.kind === "boss") return 0xd76b4c;
    if (enemy.kind === "archer") return 0xd7a84c;
    if (enemy.kind === "assassin") return 0xa55ac4;
    return enemy.targetPlayerId ? 0xd44a2e : 0xbd6a54;
  }

  private getMultiplayerLootColor(drop: ServerLootDropState): number {
    return ItemConfigs[drop.kind]?.color ?? 0xe5dcc6;
  }

  private getMultiplayerPoiColor(poi: ServerPoiState): number {
    switch (poi.status) {
      case "claimed":
        return 0x5aa897;
      case "contested":
        return 0xd7a84c;
      default:
        return 0x8fa5aa;
    }
  }

  private getPoiControlColor(state: LocalMultiplayerPoiState): number {
    switch (state.status) {
      case "allyArrived":
        return 0x5aa897;
      case "rivalLooted":
        return 0xd44a2e;
      case "contested":
        return 0xd7a84c;
      default:
        return 0xe5dcc6;
    }
  }

  private getPoiControlLabel(state: LocalMultiplayerPoiState): string {
    switch (state.status) {
      case "allyArrived":
        return "盟友";
      case "rivalLooted":
        return "对手";
      case "contested":
        return "争夺";
      default:
        return "开放";
    }
  }

  private getSimulatedTargetKindLabel(kind: SimulatedPlayerTargetKind): string {
    switch (kind) {
      case "safeZone":
        return "安全区";
      case "poi":
        return "据点";
      case "boss":
        return "首领";
      case "route":
        return "路线";
      case "reward":
        return "奖励";
    }
  }

  private getMultiplayerPlayerStatusLabel(status: ServerPlayerStatus): string {
    switch (status) {
      case "alive":
        return "存活";
      case "downed":
        return "倒地";
      case "spectating":
        return "观战";
    }
  }

  private getMultiplayerEnemyStatusLabel(status: ServerEnemyStatus): string {
    switch (status) {
      case "idle":
        return "待机";
      case "chase":
        return "追击";
      case "recover":
        return "硬直";
      case "dead":
        return "已倒";
    }
  }

  private getMultiplayerPoiStatusLabel(status: ServerPoiStatus): string {
    switch (status) {
      case "open":
        return "开放";
      case "claimed":
        return "占领";
      case "contested":
        return "争夺";
    }
  }

  private getActiveSkillEffectKindLabel(kind: ServerActiveSkillEffectKind): string {
    switch (kind) {
      case "attackArea":
        return "攻击区";
      case "healOverTime":
        return "持续恢复";
    }
  }

  private updateTimeOfDay(time: number) {
    if (TimeOfDaySequence.length <= 1) return;

    while (time >= this.nextTimeOfDayAt) {
      this.timeOfDayIndex = (this.timeOfDayIndex + 1) % TimeOfDaySequence.length;
      this.currentTimeOfDay = TimeOfDaySequence[this.timeOfDayIndex];
      this.nextTimeOfDayAt += TimeOfDayStageDurationMs;
      this.arenaObj.setTimeOfDay(this.currentTimeOfDay, TimeOfDayFadeMs);
      this.hudDirty = true;
    }
  }

  private updatePlayer(time: number, delta: number) {
    const pointer = this.input.activePointer;
    const aimAngle = this.inputMgr.getAimAngle();
    if (import.meta.env.DEV && time < this.testAimOverrideUntil) {
      this.player.facing = this.testAimOverrideAngle;
    } else if (aimAngle !== null) {
      this.player.facing = aimAngle;
    } else {
      const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.player.facing = Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, world.x, world.y);
    }
    this.player.body.setRotation(this.player.facing);
    if (this.player.state === "dead") return;

    const battlefield = this.getActiveNightlordBattlefieldRuntime();
    const regenerated = applyPlayerRegeneration(
      {
        ...this.player,
        qiRegenMultiplier: this.player.qiRegenMultiplier * (battlefield?.playerQiRegenMultiplier ?? 1),
      },
      delta,
    );
    this.player.qi = regenerated.qi;
    this.player.poise = regenerated.poise;

    const inCombat = this.waveMgr?.getAliveEnemyCount?.() > 0;
    const oocRegen = applyOutOfCombatRegen(
      { health: this.player.health, maxHealth: this.player.maxHealth },
      delta,
      inCombat,
    );
    if (oocRegen.health !== this.player.health) {
      this.player.health = oocRegen.health;
    }

    const locked = ["attack", "heavy", "dash", "qi", "hurt", "stagger"].includes(this.player.state);
    const isGuarding = (this.inputMgr.isDown("guard") || this.inputMgr.isGamepadGuard()) && !locked;
    this.player.isGuarding = isGuarding;
    if (this.player.isGuarding) {
      this.player.state = "guard";
      this.player.setVelocity(0, 0);
      if (time < this.player.parryWindowUntil) {
        this.vfx.addParryGuardHint(this.player.body.x, this.player.body.y, this.player.facing);
      } else {
        this.vfx.addGuardInk(this.player.body.x, this.player.body.y, this.player.facing);
      }
      return;
    }

    if (!locked) {
      this.player.state = "idle";
      const axis = this.inputMgr.getMoveAxis();
      if (axis.x * axis.x + axis.y * axis.y > 0.04) {
        this.recordFirstRunOnboardingSignal("movement");
      }
      const clutchBonuses = getClutchBonuses(this.clutchState);
      const hybridMoveBonus = this.activeHybridEffects.moveSpeedBonus ?? 0;
      const moveSpeed = getActiveMoveSpeed(this.player, time) * (1 + clutchBonuses.moveSpeedBonus + hybridMoveBonus);
      this.arenaObj.applyPlayerMovement(this.player, axis, moveSpeed);

      if (this.inputMgr.justDown("guard")) {
        this.player.parryWindowUntil = Math.max(this.player.parryWindowUntil, time + this.getIntegratedParryWindowMs());
      }

      if (this.inputMgr.justDown("dash") || this.inputMgr.isGamepadDash())
        this.dash(time, new Phaser.Math.Vector2(axis.x, axis.y));
      // 技能快捷键 1-6（按住预览，松开释放）
      SkillInputActions.forEach((action, slot) => {
        const down = this.inputMgr.isDown(action);
        if (down && !this.previewSkillWasDown && this.previewSkillSlot === null) {
          this.previewSkillSlot = slot;
          this.previewSkillWasDown = true;
          this.showSkillPreviewOverlay(slot, time);
        }
        if (down && this.previewSkillSlot === slot) {
          this.updateSkillPreviewPosition(time);
        }
        if (!down && this.previewSkillWasDown && this.previewSkillSlot === slot) {
          this.previewSkillWasDown = false;
          this.hideSkillPreviewOverlay();
          this.previewSkillSlot = null;
          this.castSkill(slot, time);
        } else if (!down && this.previewSkillSlot === slot) {
          this.previewSkillWasDown = false;
          this.hideSkillPreviewOverlay();
          this.previewSkillSlot = null;
        }
      });
      if (this.inputMgr.justDown("ultimate")) {
        this.tryCastUltimate(time);
      }
      const suppressPointerAttack = this.shouldSuppressPointerAttackInput();
      if (!suppressPointerAttack && this.inputMgr.isLightAttack() && time >= this.player.nextLightAt) {
        this.playerAttack("light", time);
      }
      if (!suppressPointerAttack && this.inputMgr.isHeavyAttack() && time >= this.player.nextHeavyAt) {
        this.playerAttack("heavy", time);
      }
    }
  }

  private dash(time: number, axis: Phaser.Math.Vector2) {
    const direction =
      axis.lengthSq() > 0
        ? axis.clone().normalize()
        : new Phaser.Math.Vector2(Math.cos(this.player.facing), Math.sin(this.player.facing));
    const origin = { x: this.player.body.x, y: this.player.body.y };
    this.player.state = "dash";
    this.player.invulnerableUntil = time + PlayerConfig.invulnerableMs;
    this.player.counterUntil = time + PlayerConfig.counterWindowMs;
    this.player.setVelocity(direction.x * PlayerConfig.dashSpeed, direction.y * PlayerConfig.dashSpeed);
    this.runCombatStats.dodgeAttempts += 1;
    this.applyDodgeWindowTriggers(time);
    if (this.activeHybridEffects.hybridSpecial === "dodgeAttackRangeDouble") {
      this.dodgeLightRangeDoubleUntil = time + 1200;
    }
    this.tryChargeUltimateByEnemyCross(origin, direction, PlayerConfig.dashSpeed * (PlayerConfig.dashDuration / 1000));
    this.vfx.addAfterImage(this.player.body.x, this.player.body.y, this.player.facing);
    const synergyRuntime = getSkillSynergyRuntime(this.player.skillBar);
    if (
      time >= this.nextMobilitySynergyDashAt &&
      (synergyRuntime.mobilityDashCooldownRefundMs > 0 || synergyRuntime.mobilityDashAttackBonus > 0)
    ) {
      this.nextMobilitySynergyDashAt = time + 650;
      const didRefundCooldown = this.refundSkillCooldowns(synergyRuntime.mobilityDashCooldownRefundMs);
      if (synergyRuntime.mobilityDashAttackBonus > 0) {
        this.player.attackBonusUntil = Math.max(this.player.attackBonusUntil, time + 900);
        this.player.attackBonusValue = Math.max(this.player.attackBonusValue, synergyRuntime.mobilityDashAttackBonus);
        this.hudDirty = true;
      }
      if (didRefundCooldown || synergyRuntime.mobilityDashAttackBonus > 0) {
        this.showSkillSynergyTrigger(
          synergyRuntime.mobilityDashAttackBonus > 0 ? "\u8eab\u6cd5\u7834\u7efd" : "\u8eab\u6cd5\u56de\u606f",
          0x8fc7d8,
        );
      }
    }
    if (this.player.runTreasureDashSkillDamageBonus > 0) {
      this.player.runTreasureDashSkillDamageUntil = time + 1600;
      this.showSkillSynergyTrigger("\u5b9d\u7269\u84c4\u52bf", 0xd8bd83);
    }
    audio.play("dash", this.soundAt(this.player.body.x));
    this.recordFirstRunOnboardingSignal("dodge");
    this.hudDirty = true;
    this.time.delayedCall(PlayerConfig.dashDuration, () => {
      if (this.player.state === "dash") this.player.state = "idle";
    });
  }

  private playerAttack(kind: "light" | "heavy", time: number) {
    const weaponCfg = WeaponConfigs[this.player.weapon];
    const attack = buildPlayerAttack(this.player, kind, time);
    const attackSpec = this.applyAttackIntegrations(attack.attackSpec, kind, time);
    const attackFacing = this.getAttackFacing(attackSpec, this.player.facing);

    this.player.facing = attackFacing;
    this.player.state = kind === "light" ? "attack" : "heavy";
    this.player.setVelocity(0, 0);
    this.player.comboCount = attack.comboCount;
    this.player.comboWindowUntil = attack.comboWindowUntil;
    this.player.nextLightAt = attack.nextLightAt;
    this.player.nextHeavyAt = attack.nextHeavyAt;
    if (kind === "heavy" && time < this.dodgeHeavyBuffUntil) {
      const trigger = this.getTrigger("onDodgeWindow");
      if (trigger) {
        const params = resolveTriggerInsightParams(trigger);
        this.player.nextHeavyAt =
          time + Math.max(120, Math.round((this.player.nextHeavyAt - time) * params.dodgeHeavySpeedMultiplier));
      }
    }
    if (kind === "heavy" && this.nextHeavyFreeFromChain) {
      this.nextHeavyFreeFromChain = false;
      this.vfx.showCounterText(this.player.body.x, this.player.body.y, "无隙重击");
    }

    this.vfx.showWeaponAttackEffect(
      this.player.weapon,
      this.player.body.x,
      this.player.body.y,
      attackFacing,
      kind === "heavy" ? 1.3 : 1,
      weaponCfg.inkColor,
      kind,
    );
    this.vfx.showAttackArc(
      this.player.body.x,
      this.player.body.y,
      attackFacing,
      attackSpec.range,
      attackSpec.arc,
      getAttackArcColor(kind === "heavy").color,
      getAttackArcColor(kind === "heavy").alpha,
    );
    const attackCue = getWeaponAttackReadabilityCue(this.player.weapon, kind);
    audio.play(attackCue.soundId, {
      ...this.soundAt(this.player.body.x, attackCue.soundVolume),
      playbackRate: attackCue.playbackRate,
    });
    this.recordFirstRunOnboardingSignal("attack");
    this.hudDirty = true;
    const hitCount = this.combat.resolvePlayerHit(attackSpec, "weapon");
    if (kind === "light" && attack.comboCount >= 3 && hitCount >= 0) {
      this.triggerBladeWave(attackSpec, attackFacing);
    }
    this.time.delayedCall(attackSpec.duration, () => {
      if (this.player.state === "attack" || this.player.state === "heavy") this.player.state = "idle";
    });
  }

  private getSkillAttackSpec(skillId: SkillId): AttackSpec | null {
    const base = SkillConfigs[skillId].attack;
    if (!base) return null;
    const level = getSkillUpgradeLevel(this.player.skillLevels, skillId);
    const upgrade = getSkillUpgradeRuntime(skillId, level);
    const damageBonus = getActiveDamageMultiplier(this.player, this.time.now) * upgrade.attackDamageMultiplier;
    return {
      ...base,
      range: Math.round(base.range * upgrade.attackRangeMultiplier),
      damage: Math.round(base.damage * damageBonus),
      poiseDamage: Math.round(base.poiseDamage * damageBonus * upgrade.attackPoiseMultiplier),
    };
  }

  private getSkillScalar(value: SkillScalar | undefined, enemy: Enemy, fallback = 1): number {
    if (typeof value === "function") return value(enemy);
    return value ?? fallback;
  }

  private resolvePlayerSkillHit(attackSpec: AttackSpec, facing: number, options: SkillHitOptions = {}) {
    this.resolveSkillHitFromPoint(attackSpec, { x: this.player.body.x, y: this.player.body.y }, facing, options);
  }

  private resolveSkillHitFromPoint(
    attackSpec: AttackSpec,
    origin: { x: number; y: number },
    facing: number,
    options: SkillHitOptions = {},
  ) {
    const synergyRuntime = getSkillSynergyRuntime(this.player.skillBar);
    const treasureDashSkillMultiplier = this.getRunTreasureDashSkillDamageMultiplier();
    let restoredControlQi = false;
    for (const enemy of [...this.enemies]) {
      if (enemy.health <= 0) continue;
      const distance = Phaser.Math.Distance.Between(origin.x, origin.y, enemy.body.x, enemy.body.y);
      const angle = Phaser.Math.Angle.Between(origin.x, origin.y, enemy.body.x, enemy.body.y);
      const inArc =
        attackSpec.arc >= 360 ||
        Math.abs(Phaser.Math.Angle.Wrap(angle - facing)) <= Phaser.Math.DegToRad(attackSpec.arc / 2);
      if (distance > attackSpec.range || !inArc) continue;

      const staggerMs = this.getSkillScalar(options.staggerMs, enemy, 0);
      const attackDelayMs = this.getSkillScalar(options.attackDelayMs, enemy, 0);
      const pullStrength = this.getSkillScalar(options.pullStrength, enemy, 0);
      const controlPressure =
        enemy.state === "stagger" || staggerMs > 0 || attackDelayMs > 0 || pullStrength > 0 || enemy.poise <= 0;
      const synergyDamageMultiplier = controlPressure ? 1 + synergyRuntime.controlDamageBonus : 1;
      const damage = Math.round(
        attackSpec.damage *
          this.getSkillScalar(options.damageMultiplier, enemy) *
          synergyDamageMultiplier *
          (1 + this.player.runTreasureSkillDamageBonus) *
          treasureDashSkillMultiplier,
      );
      const poiseDamage = Math.round(
        attackSpec.poiseDamage *
          this.getSkillScalar(options.poiseMultiplier, enemy) *
          (1 + this.player.relicPoiseDamageBonus) *
          (1 + this.player.runTreasurePoiseDamageBonus),
      );
      const knockback = attackSpec.knockback * this.getSkillScalar(options.knockbackMultiplier, enemy);
      const previousHealth = Math.max(0, enemy.health);
      this.combat.damageEnemy(enemy, damage, poiseDamage, knockback, angle, "skill");
      this.runCombatStats.skillHits += 1;
      if (previousHealth > 0 && enemy.health <= 0) {
        this.triggerAttackSynergyKillRefund(synergyRuntime.attackKillCooldownRefundMs);
        continue;
      }

      options.onHit?.(enemy);
      this.applyBackstabPoison(enemy, facing);
      if (controlPressure && synergyRuntime.controlQiRestore > 0 && !restoredControlQi) {
        restoredControlQi = true;
        this.player.qi = Math.min(this.player.maxQi, this.player.qi + synergyRuntime.controlQiRestore);
        this.vfx.showCounterText(this.player.body.x, this.player.body.y, `内力 +${synergyRuntime.controlQiRestore}`);
        this.hudDirty = true;
      }

      if (damage > 0 && synergyRuntime.specialEchoDamageRatio > 0) {
        const echoDamage = Math.max(1, Math.round(damage * synergyRuntime.specialEchoDamageRatio));
        const echoPoiseDamage = Math.max(1, Math.round(echoDamage * 0.8));
        const healthBeforeEcho = Math.max(0, enemy.health);
        this.showSkillPulse(enemy.body.x, enemy.body.y, 0xd8a4d6, 36, 220);
        this.vfx.showStatusText(enemy.body.x, enemy.body.y, "余响", "#d8a4d6");
        this.combat.damageEnemy(enemy, echoDamage, echoPoiseDamage, 0, angle, "skill");
        if (healthBeforeEcho > 0 && enemy.health <= 0) {
          this.triggerAttackSynergyKillRefund(synergyRuntime.attackKillCooldownRefundMs);
          continue;
        }
      }

      if (staggerMs > 0) {
        enemy.state = "stagger";
        enemy.stateUntil = Math.max(enemy.stateUntil, this.time.now + staggerMs);
        enemy.warning.setVisible(false);
      }

      if (attackDelayMs > 0) {
        enemy.nextAttackAt = Math.max(enemy.nextAttackAt, this.time.now + attackDelayMs);
      }

      if (pullStrength > 0) {
        enemy.setVelocity(-Math.cos(angle) * pullStrength, -Math.sin(angle) * pullStrength);
      }
    }
  }

  private clampArenaPoint(x: number, y: number, padding = 24) {
    return {
      x: Phaser.Math.Clamp(x, this.arena.left + padding, this.arena.right - padding),
      y: Phaser.Math.Clamp(y, this.arena.top + padding, this.arena.bottom - padding),
    };
  }

  private findNearestEnemy(
    maxDistance: number,
    origin = { x: this.player.body.x, y: this.player.body.y },
    facing?: number,
    arc = Math.PI * 2,
  ): Enemy | null {
    let best: Enemy | null = null;
    let bestDistanceSq = maxDistance * maxDistance;
    for (const enemy of this.enemies) {
      if (enemy.state === "dead") continue;
      const dx = enemy.body.x - origin.x;
      const dy = enemy.body.y - origin.y;
      const distanceSq = dx * dx + dy * dy;
      if (distanceSq > bestDistanceSq) continue;
      if (facing !== undefined && arc < Math.PI * 2) {
        const angle = Math.atan2(dy, dx);
        if (Math.abs(Phaser.Math.Angle.Wrap(angle - facing)) > arc / 2) continue;
      }
      best = enemy;
      bestDistanceSq = distanceSq;
    }
    return best;
  }

  private findNearestEnemyExcept(
    excluded: Enemy,
    maxDistance: number,
    origin = { x: this.player.body.x, y: this.player.body.y },
  ): Enemy | null {
    let best: Enemy | null = null;
    let bestDistanceSq = maxDistance * maxDistance;
    for (const enemy of this.enemies) {
      if (enemy === excluded || enemy.state === "dead") continue;
      const dx = enemy.body.x - origin.x;
      const dy = enemy.body.y - origin.y;
      const distanceSq = dx * dx + dy * dy;
      if (distanceSq > bestDistanceSq) continue;
      best = enemy;
      bestDistanceSq = distanceSq;
    }
    return best;
  }

  private showSkillPulse(x: number, y: number, color: number, radius: number, duration = 320) {
    const ring = this.add.circle(x, y, Math.max(12, radius * 0.2), color, 0.08).setStrokeStyle(3, color, 0.5);
    ring.setBlendMode(Phaser.BlendModes.ADD).setDepth(34);
    this.tweens.add({
      targets: ring,
      radius,
      alpha: 0,
      duration,
      onComplete: () => ring.destroy(),
    });
  }

  private showCombatJuice(
    kind: Parameters<typeof createCombatJuiceCue>[0]["kind"],
    x: number,
    y: number,
    options: Omit<Parameters<typeof createCombatJuiceCue>[0], "kind"> = {},
  ) {
    const cue = createCombatJuiceCue({ kind, ...options });
    this.showSkillPulse(x, y, cue.color, cue.pulseRadius, cue.pulseDurationMs);
    this.vfx.showStatusText(x, y - 38, cue.label, cue.textColor);
    if (cue.detail) this.vfx.showStatusText(x, y - 68, cue.detail, cue.textColor);
    if (cue.shakeDurationMs > 0 && cue.shakeIntensity > 0) {
      this.cameras.main.shake(cue.shakeDurationMs, cue.shakeIntensity);
    }
    if (cue.screenWashAlpha > 0) {
      this.showScreenJuiceWash(cue.color, cue.screenWashAlpha, cue.screenWashDurationMs);
    }
    if (cue.hitStopMs > 0) {
      this.vfx.hitStop(cue.hitStopMs, cue.hitStopScale);
    }
  }

  private showScreenJuiceWash(color: number, alpha: number, durationMs: number) {
    const camera = this.cameras.main;
    const wash = this.add
      .rectangle(0, 0, camera.width, camera.height, color, 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(190)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({
      targets: wash,
      alpha: Math.min(0.16, Math.max(0, alpha)),
      duration: Math.max(70, Math.round(durationMs * 0.36)),
      yoyo: true,
      hold: Math.max(0, Math.round(durationMs * 0.18)),
      onComplete: () => wash.destroy(),
    });
  }

  private applyKillChainReward(event?: DefeatedEnemyEvent) {
    if (!event || event.isBoss) return;

    const now = this.time.now;
    this.killChainCount = now - this.lastKillAtMs <= 3800 ? this.killChainCount + 1 : 1;
    this.lastKillAtMs = now;
    if (this.killChainCount < 3) return;

    const tier = this.killChainCount >= 7 ? "diamond" : this.killChainCount >= 5 ? "steel" : "iron";
    const qiRestore = tier === "diamond" ? 14 : tier === "steel" ? 10 : 6;
    const cooldownRefundMs = tier === "diamond" ? 900 : tier === "steel" ? 620 : 360;
    this.player.qi = Math.min(this.player.maxQi, this.player.qi + qiRestore);
    const refunded = this.refundSkillCooldowns(cooldownRefundMs);
    if (tier !== "iron") this.addUltimateCharge("连斩蓄势");

    this.showCombatJuice("chainTier", this.player.body.x, this.player.body.y, {
      label: `${this.killChainCount}连斩`,
      detail: `内力+${qiRestore}${refunded ? ` · 技能回转${Math.round(cooldownRefundMs / 100) / 10}s` : ""}`,
      chainCount: this.killChainCount,
      chainTier: tier,
    });
    this.addHighlight("killChain", `${this.killChainCount}连斩`, `连续击杀滚起收益，内力+${qiRestore}。`);
    this.hudDirty = true;
  }

  private applyEliteDeathClear(event?: DefeatedEnemyEvent) {
    if (!event?.wasElite || event.isBoss) return;
    if (event.source === "status" && this.time.now - this.lastEliteClearAtMs < 220) return;

    this.lastEliteClearAtMs = this.time.now;
    const variant = getEnemyEliteVariantConfig(event.kind);
    const radius = variant?.deathBurstRadius ?? 270;
    const damage = variant?.deathBurstDamage ?? 22;
    const poiseDamage = variant?.deathBurstPoiseDamage ?? 34;
    const targets = this.enemies
      .filter((enemy) => enemy.state !== "dead" && !enemy.isBoss)
      .filter((enemy) => Phaser.Math.Distance.Between(event.x, event.y, enemy.body.x, enemy.body.y) <= radius)
      .slice(0, variant ? 6 : 5);

    for (const target of targets) {
      const angle = Phaser.Math.Angle.Between(event.x, event.y, target.body.x, target.body.y);
      this.combat.damageEnemy(target, damage, poiseDamage, 92, angle, "status");
    }

    this.showElitePayoffPulse(
      event.x,
      event.y,
      radius,
      variant?.tint ?? 0xe8874b,
      variant?.payoffLabel ?? "Elite break",
    );
    this.showCombatJuice("stagger", event.x, event.y, {
      label: "精英破阵",
      detail: targets.length > 0 ? `余威清场 ${targets.length}` : "击破精英小队核心",
    });
    this.addHighlight(
      "eliteClear",
      "精英破阵",
      targets.length > 0 ? `精英死亡余威命中 ${targets.length} 名敌人。` : "击破精英目标。",
    );
  }

  private showElitePayoffPulse(x: number, y: number, radius: number, color: number, label: string) {
    const ring = this.add
      .circle(x, y, Math.max(42, radius * 0.22), color, 0.14)
      .setStrokeStyle(4, color, 0.72)
      .setDepth(54)
      .setBlendMode(Phaser.BlendModes.ADD);
    const inner = this.add
      .circle(x, y, 18, 0xf7ead8, 0.16)
      .setStrokeStyle(2, 0xf7ead8, 0.42)
      .setDepth(55)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.vfx.showStatusText(x, y - 60, label, "#f7ead8");
    this.tweens.add({
      targets: ring,
      radius,
      alpha: 0,
      duration: 420,
      onComplete: () => ring.destroy(),
    });
    this.tweens.add({
      targets: inner,
      radius: Math.max(52, radius * 0.38),
      alpha: 0,
      duration: 300,
      onComplete: () => inner.destroy(),
    });
  }

  private refundSkillCooldowns(refundMs: number): boolean {
    if (refundMs <= 0) return false;
    const now = this.time.now;
    let changed = false;
    this.player.skillCooldowns = this.player.skillCooldowns.map((cooldownUntil) => {
      if (cooldownUntil <= now) return cooldownUntil;
      changed = true;
      return Math.max(now, cooldownUntil - refundMs);
    });
    if (changed) this.hudDirty = true;
    return changed;
  }

  private triggerAttackSynergyKillRefund(refundMs: number) {
    if (!this.refundSkillCooldowns(refundMs)) return;
    this.showSkillSynergyTrigger("\u653b\u52bf\u56de\u606f", 0xf0a66a);
  }

  private getRunTreasureDashSkillDamageMultiplier(): number {
    if (this.time.now >= this.player.runTreasureDashSkillDamageUntil) return 1;
    return 1 + this.player.runTreasureDashSkillDamageBonus;
  }

  private showSkillSynergyTrigger(label: string, color: number) {
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, label);
    this.showSkillPulse(this.player.body.x, this.player.body.y, color, 52, 260);
  }

  private showSkillSynergyActivation(previous: SkillSynergyState, next: SkillSynergyState) {
    const change = getSkillSynergyActivationChange(previous, next);
    if (!change) return;
    this.message = `${change.name}: ${change.effect}`;
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, change.name);
    this.showSkillPulse(this.player.body.x, this.player.body.y, 0xd8bd83, 64, 320);
    this.hudDirty = true;
  }

  private markEnemyWithGu(enemy: Enemy, durationMs = 5200) {
    if (enemy.state === "dead") return;
    const expiresAt = Math.max(this.guMarks.get(enemy) ?? 0, this.time.now + durationMs);
    this.guMarks.set(enemy, expiresAt);
    this.showSkillPulse(enemy.body.x, enemy.body.y, SkillConfigs.guBell.color, 28, 240);
  }

  private cleanupGuMarks() {
    const now = this.time.now;
    for (const [enemy, expiresAt] of this.guMarks) {
      if (enemy.state === "dead" || enemy.health <= 0 || expiresAt <= now) {
        this.guMarks.delete(enemy);
      }
    }
  }

  private getActiveGuMarkedEnemies(maxDistance = Number.POSITIVE_INFINITY): Enemy[] {
    this.cleanupGuMarks();
    return [...this.guMarks.keys()].filter((enemy) => {
      if (enemy.state === "dead" || enemy.health <= 0) return false;
      if (!Number.isFinite(maxDistance)) return true;
      return (
        Phaser.Math.Distance.Between(this.player.body.x, this.player.body.y, enemy.body.x, enemy.body.y) <= maxDistance
      );
    });
  }

  private healPlayer(amount: number, label?: string) {
    const healMultiplier = 1 + getSkillSynergyRuntime(this.player.skillBar).healMultiplier;
    const finalAmount = Math.round(amount * healMultiplier);
    const previousHealth = this.player.health;
    this.player.health = Math.min(this.player.maxHealth, this.player.health + finalAmount);
    const healed = Math.round(this.player.health - previousHealth);
    if (healed <= 0) return;
    this.hudDirty = true;
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, label ?? `+${healed}`);
  }

  private castForwardDashSkill(skillId: SkillId, facing: number) {
    const cfg = SkillConfigs[skillId];
    const distance = skillId === "flowerStep" ? 150 : skillId === "vajraStep" ? 112 : 132;
    const origin = { x: this.player.body.x, y: this.player.body.y };
    const target = getShadowStepTarget(origin.x, origin.y, facing, this.arena, distance);
    this.player.state = "dash";
    this.player.facing = facing;
    this.vfx.addAfterImage(origin.x, origin.y, facing);
    this.player.body.setPosition(target.x, target.y);
    this.vfx.addAfterImage(target.x, target.y, facing);
    this.createShadowTrail(origin, target);
    this.tryChargeUltimateByEnemyCross(
      origin,
      new Phaser.Math.Vector2(target.x - origin.x, target.y - origin.y).normalize(),
      Phaser.Math.Distance.Between(origin.x, origin.y, target.x, target.y),
    );
    this.vfx.showSkillOrSlash(skillId, target.x, target.y, facing, skillId === "vajraStep" ? 1.15 : 1.0, cfg.color);
    audio.play(this.getSkillSound(skillId), this.soundAt(target.x));
    const attack = this.getSkillAttackSpec(skillId);
    if (attack) this.resolvePlayerSkillHit(attack, facing);
    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "dash") this.player.state = "idle";
    });
  }

  private castLotusStep(facing: number) {
    const cfg = SkillConfigs.lotusStep;
    const origin = { x: this.player.body.x, y: this.player.body.y };
    const target = getShadowStepTarget(origin.x, origin.y, facing + Math.PI, this.arena, 118);
    this.player.state = "dash";
    this.vfx.addAfterImage(origin.x, origin.y, facing);
    this.player.body.setPosition(target.x, target.y);
    this.vfx.addAfterImage(target.x, target.y, facing + Math.PI);
    this.createShadowTrail(origin, target);
    this.player.health = Math.min(this.player.maxHealth, this.player.health + 10);
    this.player.poise = Math.min(this.player.maxPoise, this.player.poise + 12);
    this.player.shieldReductionUntil = Math.max(this.player.shieldReductionUntil, this.time.now + 1100);
    this.player.shieldReductionValue = Math.max(this.player.shieldReductionValue, 0.32);
    if (!this.vfx.showSkillEffect("lotusStep", target.x, target.y, facing + Math.PI, 0.95)) {
      this.showSkillPulse(target.x, target.y, cfg.color, 62, 260);
    }
    this.vfx.showCounterText(target.x, target.y, "净莲");
    audio.play(this.getSkillSound("lotusStep"), this.soundAt(target.x));
    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "dash") this.player.state = "idle";
    });
  }

  private castSwordDash(facing: number) {
    const now = this.time.now;
    this.player.attackBonusUntil = Math.max(this.player.attackBonusUntil, now + 3600);
    this.player.attackBonusValue = Math.max(this.player.attackBonusValue, 0.22);
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, "剑心");
    this.castForwardDashSkill("swordDash", facing);
  }

  private castSwordBreak(facing: number) {
    const cfg = SkillConfigs.swordBreak;
    const attack = this.getSkillAttackSpec("swordBreak");
    this.player.state = "heavy";
    this.player.setVelocity(0, 0);
    this.vfx.showSkillOrSlash("swordBreak", this.player.body.x, this.player.body.y, facing, 1.42, cfg.color);
    audio.play(this.getSkillSound("swordBreak"), this.soundAt(this.player.body.x));
    if (attack) {
      this.resolvePlayerSkillHit(attack, facing, {
        damageMultiplier: (enemy) => (enemy.state === "stagger" || enemy.poise <= enemy.maxPoise * 0.45 ? 1.7 : 1),
        poiseMultiplier: (enemy) => (enemy.state === "windup" || enemy.poise <= enemy.maxPoise * 0.55 ? 1.35 : 1),
        knockbackMultiplier: (enemy) => (enemy.state === "stagger" ? 1.25 : 1),
        staggerMs: (enemy) => (enemy.state === "windup" || enemy.poise <= enemy.maxPoise * 0.4 ? 520 : 0),
        attackDelayMs: 460,
      });
    }
    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "heavy") this.player.state = "idle";
    });
  }

  private castSwordRain(facing: number) {
    const cfg = SkillConfigs.swordRain;
    const attack = this.getSkillAttackSpec("swordRain");
    const hits = 6;
    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    audio.play(this.getSkillSound("swordRain"), this.soundAt(this.player.body.x));
    for (let i = 0; i < hits; i++) {
      this.time.delayedCall(i * 120, () => {
        const rotFacing = facing + (i * Math.PI * 2) / hits;
        this.vfx.showSkillOrSlash("swordRain", this.player.body.x, this.player.body.y, rotFacing, 1.18, cfg.color);
        if (i === hits - 1) this.vfx.addInkBurst(this.player.body.x, this.player.body.y);
        if (attack) {
          this.resolvePlayerSkillHit(attack, rotFacing, {
            poiseMultiplier: i === hits - 1 ? 1.25 : 1,
            attackDelayMs: 180,
          });
        }
      });
    }
    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });
  }

  private castFlowerStep(facing: number) {
    const cfg = SkillConfigs.flowerStep;
    const origin = { x: this.player.body.x, y: this.player.body.y };
    const enemy = this.findNearestEnemy(280, origin, facing, Math.PI * 1.25) ?? this.findNearestEnemy(220, origin);
    let target = getShadowStepTarget(origin.x, origin.y, facing, this.arena, 142);
    let attackFacing = facing;

    if (enemy) {
      const behindAngle = Phaser.Math.Angle.Between(enemy.body.x, enemy.body.y, origin.x, origin.y) + Math.PI;
      target = this.clampArenaPoint(
        enemy.body.x + Math.cos(behindAngle) * 42,
        enemy.body.y + Math.sin(behindAngle) * 42,
      );
      attackFacing = Phaser.Math.Angle.Between(target.x, target.y, enemy.body.x, enemy.body.y);
    }

    this.player.state = "dash";
    this.player.facing = attackFacing;
    this.player.speedBonusUntil = Math.max(this.player.speedBonusUntil, this.time.now + 2400);
    this.player.speedBonusValue = Math.max(this.player.speedBonusValue, 0.2);
    this.player.comboCount = Math.max(this.player.comboCount, 2);
    this.player.comboWindowUntil = Math.max(this.player.comboWindowUntil, this.time.now + 1300);
    this.vfx.addAfterImage(origin.x, origin.y, facing);
    this.player.body.setPosition(target.x, target.y);
    this.vfx.addAfterImage(target.x, target.y, attackFacing);
    this.createShadowTrail(origin, target);
    this.tryChargeUltimateByEnemyCross(
      origin,
      new Phaser.Math.Vector2(target.x - origin.x, target.y - origin.y).normalize(),
      Phaser.Math.Distance.Between(origin.x, origin.y, target.x, target.y),
    );
    this.vfx.showSkillOrSlash("flowerStep", target.x, target.y, attackFacing, 0.92, cfg.color);
    this.vfx.showCounterText(target.x, target.y, "连击");
    audio.play(this.getSkillSound("flowerStep"), this.soundAt(target.x));
    const attack = this.getSkillAttackSpec("flowerStep");
    if (attack) this.resolvePlayerSkillHit(attack, attackFacing, { damageMultiplier: enemy ? 1.12 : 1 });
    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "dash") this.player.state = "idle";
    });
  }

  private castWindPierce(facing: number) {
    const cfg = SkillConfigs.windPierce;
    const attack = this.getSkillAttackSpec("windPierce");
    const firstTarget =
      this.findNearestEnemy(330, { x: this.player.body.x, y: this.player.body.y }, facing, Math.PI * 1.15) ??
      this.findNearestEnemy(260);
    this.player.state = "dash";
    this.player.setVelocity(0, 0);
    audio.play(this.getSkillSound("windPierce"), this.soundAt(this.player.body.x));

    for (let i = 0; i < 3; i++) {
      this.time.delayedCall(i * 115, () => {
        const enemy = firstTarget?.state !== "dead" ? firstTarget : this.findNearestEnemy(290);
        let strikeFacing = facing;
        if (enemy) {
          const orbitAngle = Phaser.Math.Angle.Between(
            enemy.body.x,
            enemy.body.y,
            this.player.body.x,
            this.player.body.y,
          );
          const sideOffset = (i - 1) * 0.42;
          const point = this.clampArenaPoint(
            enemy.body.x + Math.cos(orbitAngle + sideOffset) * 58,
            enemy.body.y + Math.sin(orbitAngle + sideOffset) * 58,
          );
          this.vfx.addAfterImage(this.player.body.x, this.player.body.y, strikeFacing);
          this.player.body.setPosition(point.x, point.y);
          strikeFacing = Phaser.Math.Angle.Between(point.x, point.y, enemy.body.x, enemy.body.y);
          this.player.facing = strikeFacing;
        }
        this.vfx.showSkillOrSlash(
          "windPierce",
          this.player.body.x,
          this.player.body.y,
          strikeFacing,
          0.82 + i * 0.08,
          cfg.color,
        );
        audio.play(this.getSkillSound("windPierce"), this.soundAt(this.player.body.x, 0.38));
        if (attack) {
          this.resolvePlayerSkillHit(attack, strikeFacing, {
            damageMultiplier: i === 2 ? 1.25 : 1,
            poiseMultiplier: i === 2 ? 1.2 : 1,
            attackDelayMs: 160,
          });
        }
      });
    }
    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "dash") this.player.state = "idle";
    });
  }

  private castPetalFlurry(facing: number) {
    const cfg = SkillConfigs.petalFlurry;
    const attack = this.getSkillAttackSpec("petalFlurry");
    const hits = 7;
    this.player.state = "dash";
    this.player.setVelocity(0, 0);
    this.player.invulnerableUntil = Math.max(this.player.invulnerableUntil, this.time.now + cfg.duration);
    audio.play(this.getSkillSound("petalFlurry"), this.soundAt(this.player.body.x));

    for (let i = 0; i < hits; i++) {
      this.time.delayedCall(i * 130, () => {
        const enemy = this.findNearestEnemy(330);
        let strikeFacing = facing + (i * Math.PI * 2) / hits;
        if (enemy) {
          const orbitAngle = Phaser.Math.Angle.Between(
            enemy.body.x,
            enemy.body.y,
            this.player.body.x,
            this.player.body.y,
          );
          const sideOffset = i % 2 === 0 ? 0.9 : -0.9;
          const point = this.clampArenaPoint(
            enemy.body.x + Math.cos(orbitAngle + sideOffset) * 52,
            enemy.body.y + Math.sin(orbitAngle + sideOffset) * 52,
          );
          this.vfx.addAfterImage(this.player.body.x, this.player.body.y, strikeFacing);
          this.player.body.setPosition(point.x, point.y);
          strikeFacing = Phaser.Math.Angle.Between(point.x, point.y, enemy.body.x, enemy.body.y);
          this.player.facing = strikeFacing;
        }
        this.vfx.showSkillOrSlash("petalFlurry", this.player.body.x, this.player.body.y, strikeFacing, 0.86, cfg.color);
        audio.play(this.getSkillSound("petalFlurry"), this.soundAt(this.player.body.x, 0.32));
        if (attack) {
          this.resolvePlayerSkillHit(attack, strikeFacing, {
            damageMultiplier: i === hits - 1 ? 1.35 : 1,
            attackDelayMs: 140,
          });
        }
      });
    }
    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "dash") this.player.state = "idle";
    });
  }

  private castVajraStep(facing: number) {
    const cfg = SkillConfigs.vajraStep;
    const origin = { x: this.player.body.x, y: this.player.body.y };
    const target = getShadowStepTarget(origin.x, origin.y, facing, this.arena, 116);
    this.player.state = "dash";
    this.player.facing = facing;
    this.player.ironWallUntil = Math.max(this.player.ironWallUntil, this.time.now + cfg.duration + 180);
    this.vfx.addAfterImage(origin.x, origin.y, facing);
    this.player.body.setPosition(target.x, target.y);
    this.vfx.addAfterImage(target.x, target.y, facing);
    this.createShadowTrail(origin, target);
    this.tryChargeUltimateByEnemyCross(
      origin,
      new Phaser.Math.Vector2(target.x - origin.x, target.y - origin.y).normalize(),
      Phaser.Math.Distance.Between(origin.x, origin.y, target.x, target.y),
    );
    this.vfx.showSkillOrSlash("vajraStep", target.x, target.y, facing, 1.18, cfg.color);
    this.cameras.main.shake(90, 0.0025);
    audio.play(this.getSkillSound("vajraStep"), this.soundAt(target.x));
    const attack = this.getSkillAttackSpec("vajraStep");
    if (attack) {
      this.resolvePlayerSkillHit(attack, facing, {
        poiseMultiplier: 1.35,
        knockbackMultiplier: 1.45,
        staggerMs: 260,
        attackDelayMs: 360,
      });
    }
    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "dash") this.player.state = "idle";
    });
  }

  private castArhatQuake(facing: number) {
    const cfg = SkillConfigs.arhatQuake;
    const attack = this.getSkillAttackSpec("arhatQuake");
    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    this.cameras.main.shake(160, 0.004);
    if (!this.vfx.showSkillEffect("arhatQuake", this.player.body.x, this.player.body.y, facing, 1.05)) {
      this.vfx.addInkBurst(this.player.body.x, this.player.body.y);
    }
    audio.play(this.getSkillSound("arhatQuake"), this.soundAt(this.player.body.x));
    if (attack) {
      this.resolvePlayerSkillHit(attack, facing, {
        knockbackMultiplier: 0.28,
        poiseMultiplier: 1.2,
        staggerMs: 680,
        attackDelayMs: 700,
        pullStrength: 240,
      });
    }
    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });
  }

  private castDemonSubdue(facing: number) {
    const cfg = SkillConfigs.demonSubdue;
    const attack = this.getSkillAttackSpec("demonSubdue");
    const pulses = 5;
    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    this.player.ironWallUntil = Math.max(this.player.ironWallUntil, this.time.now + cfg.duration);
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, cfg.label);
    audio.play(this.getSkillSound("demonSubdue"), this.soundAt(this.player.body.x));
    this.time.delayedCall(180, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });

    for (let i = 0; i < pulses; i++) {
      this.time.delayedCall(i * 560, () => {
        const rotFacing = facing + (i * Math.PI * 2) / pulses;
        this.cameras.main.shake(80, 0.002);
        if (!this.vfx.showSkillEffect("demonSubdue", this.player.body.x, this.player.body.y, rotFacing, 1.04)) {
          this.vfx.addInkBurst(this.player.body.x, this.player.body.y);
        }
        audio.play(this.getSkillSound("demonSubdue"), this.soundAt(this.player.body.x, 0.34));
        if (attack) {
          this.resolvePlayerSkillHit(attack, rotFacing, {
            poiseMultiplier: 1.35,
            knockbackMultiplier: 0.65,
            staggerMs: 240,
            attackDelayMs: 320,
          });
        }
      });
    }
  }

  private castMeridianSeal(facing: number) {
    const cfg = SkillConfigs.meridianSeal;
    const attack = this.getSkillAttackSpec("meridianSeal");
    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    this.vfx.showSkillOrSlash("meridianSeal", this.player.body.x, this.player.body.y, facing, 1.12, cfg.color);
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, "封脉");
    audio.play(this.getSkillSound("meridianSeal"), this.soundAt(this.player.body.x));
    if (attack) {
      this.resolvePlayerSkillHit(attack, facing, {
        knockbackMultiplier: 0.2,
        poiseMultiplier: 1.25,
        staggerMs: 540,
        attackDelayMs: 1200,
      });
    }
    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });
  }

  private castLotusSanctuary(facing: number) {
    const cfg = SkillConfigs.lotusSanctuary;
    const attack = this.getSkillAttackSpec("lotusSanctuary");
    const pulses = 5;
    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    this.player.shieldReductionUntil = Math.max(this.player.shieldReductionUntil, this.time.now + cfg.duration);
    this.player.shieldReductionValue = Math.max(this.player.shieldReductionValue, cfg.damageReduction ?? 0.3);
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, cfg.label);
    audio.play(this.getSkillSound("lotusSanctuary"), this.soundAt(this.player.body.x));
    this.time.delayedCall(180, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });

    for (let i = 0; i < pulses; i++) {
      this.time.delayedCall(i * 640, () => {
        this.player.health = Math.min(this.player.maxHealth, this.player.health + (i === 0 ? 12 : 6));
        this.hudDirty = true;
        if (!this.vfx.showSkillEffect("lotusSanctuary", this.player.body.x, this.player.body.y, facing, 1.0)) {
          this.vfx.addInkBurst(this.player.body.x, this.player.body.y);
        }
        audio.play(this.getSkillSound("lotusSanctuary"), this.soundAt(this.player.body.x, 0.3));
        if (attack) {
          this.resolvePlayerSkillHit(attack, facing, {
            damageMultiplier: 0.8,
            knockbackMultiplier: 0.18,
            staggerMs: 160,
            attackDelayMs: 360,
          });
        }
      });
    }
  }

  private castBoltVolley(facing: number) {
    const cfg = SkillConfigs.boltVolley;
    const attack = this.getSkillAttackSpec("boltVolley");
    const firstTarget =
      this.findNearestEnemy(380, { x: this.player.body.x, y: this.player.body.y }, facing, Math.PI * 0.9) ??
      this.findNearestEnemy(300);
    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    audio.play(this.getSkillSound("boltVolley"), this.soundAt(this.player.body.x));

    for (let i = 0; i < 4; i++) {
      this.time.delayedCall(i * 95, () => {
        const target = firstTarget?.state !== "dead" ? firstTarget : this.findNearestEnemy(320);
        const shotFacing = target
          ? Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, target.body.x, target.body.y)
          : facing;
        this.vfx.showSkillOrSlash(
          "boltVolley",
          this.player.body.x,
          this.player.body.y,
          shotFacing,
          0.68 + i * 0.04,
          cfg.color,
        );
        audio.play(this.getSkillSound("boltVolley"), this.soundAt(this.player.body.x, 0.34));
        if (attack) {
          this.resolvePlayerSkillHit(attack, shotFacing, {
            damageMultiplier: i === 3 ? 1.2 : 1,
            attackDelayMs: 120,
          });
        }
      });
    }

    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });
  }

  private castSmokeTrap(facing: number) {
    const cfg = SkillConfigs.smokeTrap;
    const attack = this.getSkillAttackSpec("smokeTrap");
    const target = this.clampArenaPoint(
      this.player.body.x + Math.cos(facing) * 76,
      this.player.body.y + Math.sin(facing) * 76,
    );
    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    this.vfx.showCounterText(target.x, target.y, "钉阵");
    audio.play(this.getSkillSound("smokeTrap"), this.soundAt(target.x));

    for (let i = 0; i < 4; i++) {
      this.time.delayedCall(i * 360, () => {
        if (!this.vfx.showSkillEffect("smokeTrap", target.x, target.y, facing, 1.0)) {
          this.showSkillPulse(target.x, target.y, cfg.color, 112, 300);
        }
        audio.play(this.getSkillSound("smokeTrap"), this.soundAt(target.x, 0.3));
        if (attack) {
          this.resolveSkillHitFromPoint(attack, target, facing, {
            damageMultiplier: i === 0 ? 0.85 : 1,
            knockbackMultiplier: 0.2,
            staggerMs: 180,
            attackDelayMs: 420,
          });
        }
      });
    }

    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });
  }

  private castPearBlossom(facing: number) {
    const cfg = SkillConfigs.pearBlossom;
    const attack = this.getSkillAttackSpec("pearBlossom");
    const shots = 9;
    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, cfg.label);
    audio.play(this.getSkillSound("pearBlossom"), this.soundAt(this.player.body.x));

    for (let i = 0; i < shots; i++) {
      this.time.delayedCall(i * 74, () => {
        const sweep = -0.34 + 0.68 * (shots <= 1 ? 0.5 : i / (shots - 1));
        const shotFacing = facing + sweep;
        this.vfx.showSkillOrSlash("pearBlossom", this.player.body.x, this.player.body.y, shotFacing, 0.74, cfg.color);
        audio.play(this.getSkillSound("pearBlossom"), this.soundAt(this.player.body.x, 0.26));
        if (attack) {
          this.resolvePlayerSkillHit(attack, shotFacing, {
            damageMultiplier: i >= shots - 2 ? 1.25 : 1,
            poiseMultiplier: i >= shots - 2 ? 1.18 : 1,
            attackDelayMs: 90,
          });
        }
      });
    }

    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });
  }

  private castGuBell(facing: number) {
    const cfg = SkillConfigs.guBell;
    const attack = this.getSkillAttackSpec("guBell");
    const target =
      this.findNearestEnemy(330, { x: this.player.body.x, y: this.player.body.y }, facing, Math.PI * 1.1) ??
      this.findNearestEnemy(260);
    const bellFacing = target
      ? Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, target.body.x, target.body.y)
      : facing;

    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, "蛊铃");
    this.vfx.showSkillOrSlash("guBell", this.player.body.x, this.player.body.y, bellFacing, 0.9, cfg.color);
    audio.play(this.getSkillSound("guBell"), this.soundAt(this.player.body.x));
    if (target) this.markEnemyWithGu(target, 5600);

    if (attack) {
      this.resolvePlayerSkillHit(attack, bellFacing, {
        knockbackMultiplier: 0.25,
        attackDelayMs: 380,
        pullStrength: 120,
        onHit: (enemy) => this.markEnemyWithGu(enemy, 5200),
      });
    }

    for (let i = 1; i <= 4; i++) {
      this.time.delayedCall(i * 620, () => {
        if (
          !target ||
          target.state === "dead" ||
          target.health <= 0 ||
          (this.guMarks.get(target) ?? 0) <= this.time.now
        ) {
          return;
        }
        this.showSkillPulse(target.body.x, target.body.y, cfg.color, 42, 260);
        const dotDamage = Math.max(3, Math.round((attack?.damage ?? 12) * 0.42));
        this.combat.damageEnemy(
          target,
          dotDamage,
          Math.round((attack?.poiseDamage ?? 18) * 0.28),
          18,
          target.facing,
          "status",
        );
        for (const enemy of this.enemies) {
          if (enemy === target || enemy.state === "dead") continue;
          const distance = Phaser.Math.Distance.Between(target.body.x, target.body.y, enemy.body.x, enemy.body.y);
          if (distance <= 128) {
            const angle = Phaser.Math.Angle.Between(enemy.body.x, enemy.body.y, target.body.x, target.body.y);
            enemy.setVelocity(Math.cos(angle) * 100, Math.sin(angle) * 100);
            enemy.nextAttackAt = Math.max(enemy.nextAttackAt, this.time.now + 220);
          }
        }
      });
    }

    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });
  }

  private castPoisonMistStep(facing: number) {
    const cfg = SkillConfigs.poisonMistStep;
    const attack = this.getSkillAttackSpec("poisonMistStep");
    const origin = { x: this.player.body.x, y: this.player.body.y };
    const target = getShadowStepTarget(origin.x, origin.y, facing + Math.PI, this.arena, 124);
    this.player.state = "dash";
    this.player.facing = facing;
    this.vfx.addAfterImage(origin.x, origin.y, facing);
    this.player.body.setPosition(target.x, target.y);
    this.vfx.addAfterImage(target.x, target.y, facing + Math.PI);
    this.createShadowTrail(origin, target);
    if (!this.vfx.showSkillEffect("poisonMistStep", origin.x, origin.y, facing, 1.0)) {
      this.showSkillPulse(origin.x, origin.y, cfg.color, 108, 310);
    }
    audio.play(this.getSkillSound("poisonMistStep"), this.soundAt(target.x));

    for (let i = 0; i < 4; i++) {
      this.time.delayedCall(i * 330, () => {
        if (!this.vfx.showSkillEffect("poisonMistStep", origin.x, origin.y, facing, 1.0)) {
          this.showSkillPulse(origin.x, origin.y, cfg.color, 108, 310);
        }
        if (attack) {
          this.resolveSkillHitFromPoint(attack, origin, facing, {
            damageMultiplier: 0.85,
            knockbackMultiplier: 0.15,
            staggerMs: 120,
            attackDelayMs: 260,
            onHit: (enemy) => this.markEnemyWithGu(enemy, 4200),
          });
        }
      });
    }

    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "dash") this.player.state = "idle";
    });
  }

  private castGuSwarm(facing: number) {
    const cfg = SkillConfigs.guSwarm;
    const attack = this.getSkillAttackSpec("guSwarm");
    const markedEnemies = this.getActiveGuMarkedEnemies(560);
    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, cfg.label);
    audio.play(this.getSkillSound("guSwarm"), this.soundAt(this.player.body.x));

    if (attack && markedEnemies.length > 0) {
      for (const enemy of markedEnemies) {
        const angle = Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, enemy.body.x, enemy.body.y);
        if (!this.vfx.showSkillEffect("guSwarm", enemy.body.x, enemy.body.y, angle, 0.92)) {
          this.showSkillPulse(enemy.body.x, enemy.body.y, cfg.color, 54, 280);
        }
        this.combat.damageEnemy(
          enemy,
          Math.round(attack.damage * 1.75),
          Math.round(attack.poiseDamage * 1.4),
          attack.knockback * 1.1,
          angle,
          "skill",
        );
        this.guMarks.delete(enemy);
      }
    } else if (attack) {
      if (!this.vfx.showSkillEffect("guSwarm", this.player.body.x, this.player.body.y, facing, 1.0)) {
        this.showSkillPulse(this.player.body.x, this.player.body.y, cfg.color, attack.range, 360);
      }
      this.resolvePlayerSkillHit(attack, facing, {
        damageMultiplier: 0.85,
        staggerMs: 220,
        attackDelayMs: 320,
        onHit: (enemy) => this.markEnemyWithGu(enemy, 3600),
      });
    }

    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });
  }

  private castRejuvenation(_facing: number) {
    const cfg = SkillConfigs.rejuvenation;
    const level = getSkillUpgradeLevel(this.player.skillLevels, "rejuvenation");
    const ticks = 6 + (level >= 1 ? 1 : 0);
    const healBase = 5 + level;
    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    if (level >= 2) {
      this.player.shieldReductionUntil = Math.max(this.player.shieldReductionUntil, this.time.now + cfg.duration + 400);
      this.player.shieldReductionValue = Math.max(this.player.shieldReductionValue, 0.18 + level * 0.04);
    }
    if (level >= 3 && this.player.health <= this.player.maxHealth * 0.42) {
      this.healPlayer(16, "\u6025\u6551");
      this.player.poise = Math.min(this.player.maxPoise, this.player.poise + 16);
    }
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, cfg.label);
    audio.play(this.getSkillSound("rejuvenation"), this.soundAt(this.player.body.x));

    for (let i = 0; i < ticks; i++) {
      this.time.delayedCall(i * 520, () => {
        this.healPlayer(i === 0 ? 8 + level * 2 : healBase);
        this.player.poise = Math.min(this.player.maxPoise, this.player.poise + 5 + level);
        if (!this.vfx.showSkillEffect("rejuvenation", this.player.body.x, this.player.body.y, _facing, 0.95)) {
          this.showSkillPulse(this.player.body.x, this.player.body.y, cfg.color, 58 + i * 4, 300);
        }
        audio.play(this.getSkillSound("rejuvenation"), this.soundAt(this.player.body.x, 0.24));
      });
    }

    this.time.delayedCall(180, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });
  }

  private castSoulDart(facing: number) {
    const cfg = SkillConfigs.soulDart;
    const attack = this.getSkillAttackSpec("soulDart");
    const level = getSkillUpgradeLevel(this.player.skillLevels, "soulDart");
    const shots = 5 + (level >= 1 ? 2 : 0);
    const seekRange = 360 + level * 24;
    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    audio.play(this.getSkillSound("soulDart"), this.soundAt(this.player.body.x));

    for (let i = 0; i < shots; i++) {
      this.time.delayedCall(i * 100, () => {
        const target =
          this.findNearestEnemy(seekRange, { x: this.player.body.x, y: this.player.body.y }, facing, Math.PI * 1.2) ??
          this.findNearestEnemy(300);
        const shotFacing = target
          ? Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, target.body.x, target.body.y)
          : facing;
        this.vfx.showSkillOrSlash("soulDart", this.player.body.x, this.player.body.y, shotFacing, 0.72, cfg.color);
        audio.play(this.getSkillSound("soulDart"), this.soundAt(this.player.body.x, 0.28));
        if (attack) {
          this.resolvePlayerSkillHit(attack, shotFacing, {
            damageMultiplier: target && target.health < target.maxHealth * 0.35 ? (level >= 2 ? 1.55 : 1.28) : 1,
            attackDelayMs: 110,
          });
          if (level >= 3 && target) {
            const ricochetTarget = this.findNearestEnemyExcept(target, 150, { x: target.body.x, y: target.body.y });
            if (ricochetTarget) {
              const ricochetFacing = Phaser.Math.Angle.Between(
                target.body.x,
                target.body.y,
                ricochetTarget.body.x,
                ricochetTarget.body.y,
              );
              this.vfx.showSkillOrSlash("soulDart", target.body.x, target.body.y, ricochetFacing, 0.55, cfg.color);
              this.resolveSkillHitFromPoint(
                {
                  ...attack,
                  range: 92,
                  arc: 42,
                  damage: Math.round(attack.damage * 0.55),
                  poiseDamage: Math.round(attack.poiseDamage * 0.55),
                },
                { x: target.body.x, y: target.body.y },
                ricochetFacing,
                { attackDelayMs: 80 },
              );
            }
          }
        }
      });
    }

    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });
  }

  private castSilkBind(facing: number) {
    const cfg = SkillConfigs.silkBind;
    const attack = this.getSkillAttackSpec("silkBind");
    const level = getSkillUpgradeLevel(this.player.skillLevels, "silkBind");
    const targetEnemy = this.findNearestEnemy(
      260 + level * 30,
      { x: this.player.body.x, y: this.player.body.y },
      facing,
      Math.PI,
    );
    const origin = targetEnemy
      ? { x: targetEnemy.body.x, y: targetEnemy.body.y }
      : this.clampArenaPoint(this.player.body.x + Math.cos(facing) * 72, this.player.body.y + Math.sin(facing) * 72);

    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    if (!this.vfx.showSkillEffect("silkBind", origin.x, origin.y, facing, 1.0)) {
      this.showSkillPulse(origin.x, origin.y, cfg.color, attack?.range ?? 132, 360);
    }
    this.vfx.showCounterText(origin.x, origin.y, cfg.label);
    audio.play(this.getSkillSound("silkBind"), this.soundAt(origin.x));

    if (attack) {
      this.resolveSkillHitFromPoint(attack, origin, facing, {
        knockbackMultiplier: 0.12,
        staggerMs: 420 + level * 100,
        attackDelayMs: 650 + level * 120,
        pullStrength: 185 + level * 45,
      });
      if (level >= 3) {
        this.time.delayedCall(380, () => {
          if (!this.vfx.showSkillEffect("silkBind", origin.x, origin.y, facing, 1.08)) {
            this.showSkillPulse(origin.x, origin.y, cfg.color, attack.range, 360);
          }
          this.resolveSkillHitFromPoint(attack, origin, facing, {
            damageMultiplier: 0.75,
            knockbackMultiplier: 0.08,
            staggerMs: 520,
            attackDelayMs: 820,
            pullStrength: 285,
          });
        });
      }
    }

    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });
  }

  private castBloodBlade(facing: number) {
    const cfg = SkillConfigs.bloodBlade;
    const attack = this.getSkillAttackSpec("bloodBlade");
    const level = getSkillUpgradeLevel(this.player.skillLevels, "bloodBlade");
    const selfCost = Math.min(
      Math.max(6, Math.round(this.player.maxHealth * 0.07 * (level >= 1 ? 0.72 : 1))),
      Math.max(0, this.player.health - 1),
    );
    this.player.health = Math.max(1, this.player.health - selfCost);
    this.hudDirty = true;
    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    this.player.attackBonusUntil = Math.max(this.player.attackBonusUntil, this.time.now + 1800 + level * 180);
    this.player.attackBonusValue = Math.max(this.player.attackBonusValue, 0.18 + level * 0.03);
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, cfg.label);
    audio.play(this.getSkillSound("bloodBlade"), this.soundAt(this.player.body.x));

    const hits = 4 + (level >= 3 ? 1 : 0);
    for (let i = 0; i < hits; i++) {
      this.time.delayedCall(i * 140, () => {
        const strikeFacing = facing + (i - (hits - 1) / 2) * 0.28;
        this.vfx.showSkillOrSlash("bloodBlade", this.player.body.x, this.player.body.y, strikeFacing, 1.02, cfg.color);
        audio.play(this.getSkillSound("bloodBlade"), this.soundAt(this.player.body.x, 0.36));
        if (attack) {
          this.resolvePlayerSkillHit(attack, strikeFacing, {
            damageMultiplier: i === hits - 1 ? (level >= 3 ? 1.5 : 1.3) : 1,
            onHit: () => {
              const lowHealthBonus = level >= 2 && this.player.health <= this.player.maxHealth * 0.45 ? 3 : 0;
              this.healPlayer(4 + level * 2 + lowHealthBonus);
            },
          });
        }
      });
    }

    if (level >= 3 && attack) {
      this.time.delayedCall(hits * 140 + 80, () => {
        this.showSkillPulse(this.player.body.x, this.player.body.y, cfg.color, attack.range + 34, 320);
        this.resolvePlayerSkillHit({ ...attack, range: attack.range + 34, arc: 170 }, facing, {
          damageMultiplier: 0.85,
          onHit: () => this.healPlayer(5),
        });
      });
    }

    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });
  }

  private castWindStep(facing: number, slot: number) {
    const cfg = SkillConfigs.windStep;
    const now = this.time.now;
    const level = getSkillUpgradeLevel(this.player.skillLevels, "windStep");
    this.player.state = "dash";
    this.player.facing = facing;
    this.player.speedBonusUntil = Math.max(this.player.speedBonusUntil, now + cfg.duration + level * 400);
    this.player.speedBonusValue = Math.max(this.player.speedBonusValue, 0.34 + level * 0.06);
    if (level >= 2) this.player.invulnerableUntil = Math.max(this.player.invulnerableUntil, now + 240);
    if (level >= 3) {
      this.player.attackBonusUntil = Math.max(this.player.attackBonusUntil, now + 1600);
      this.player.attackBonusValue = Math.max(this.player.attackBonusValue, 0.16);
    }
    this.vfx.addAfterImage(this.player.body.x, this.player.body.y, facing);
    if (!this.vfx.showSkillEffect("windStep", this.player.body.x, this.player.body.y, facing, 0.95)) {
      this.showSkillPulse(this.player.body.x, this.player.body.y, cfg.color, 58, 240);
    }
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, cfg.label);
    audio.play(this.getSkillSound("windStep"), this.soundAt(this.player.body.x));

    this.player.skillCooldowns = this.player.skillCooldowns.map((cooldownUntil, index) => {
      if (index === slot || cooldownUntil <= now) return cooldownUntil;
      return Math.max(now, cooldownUntil - (900 + level * 350));
    });
    this.hudDirty = true;

    this.time.delayedCall(180, () => {
      if (this.player.state === "dash") this.player.state = "idle";
    });
  }

  private castShockPalm(facing: number) {
    const cfg = SkillConfigs.shockPalm;
    const attack = this.getSkillAttackSpec("shockPalm");
    const level = getSkillUpgradeLevel(this.player.skillLevels, "shockPalm");
    let refundedQi = false;
    this.player.state = "heavy";
    this.player.setVelocity(0, 0);
    this.cameras.main.shake(95, 0.0025);
    this.vfx.showSkillOrSlash("shockPalm", this.player.body.x, this.player.body.y, facing, 1.18, cfg.color);
    audio.play(this.getSkillSound("shockPalm"), this.soundAt(this.player.body.x));

    if (attack) {
      this.resolvePlayerSkillHit(attack, facing, {
        poiseMultiplier: (enemy) =>
          enemy.state === "windup" || enemy.state === "strike" ? 1.55 + level * 0.18 : 1.15 + level * 0.08,
        staggerMs: (enemy) =>
          enemy.state === "windup" || enemy.state === "strike" ? 760 + level * 100 : 380 + level * 80,
        attackDelayMs: 900 + level * 120,
        onHit: () => {
          if (level >= 3 && !refundedQi) {
            refundedQi = true;
            this.player.qi = Math.min(this.player.maxQi, this.player.qi + 8);
            this.hudDirty = true;
            this.vfx.showCounterText(this.player.body.x, this.player.body.y, "+8");
          }
        },
      });
      if (level >= 2) {
        this.time.delayedCall(180, () => {
          this.showSkillPulse(this.player.body.x, this.player.body.y, cfg.color, attack.range + 28, 300);
          this.resolvePlayerSkillHit(
            { ...attack, range: attack.range + 28, damage: Math.round(attack.damage * 0.55) },
            facing,
            {
              poiseMultiplier: 1.25,
              staggerMs: 320,
              attackDelayMs: 480,
            },
          );
        });
      }
    }

    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "heavy") this.player.state = "idle";
    });
  }

  private castRepeatingSkill(skillId: SkillId, facing: number, hits: number, intervalMs: number, scale: number) {
    const cfg = SkillConfigs[skillId];
    const attack = this.getSkillAttackSpec(skillId);
    this.player.state = "qi";
    this.player.setVelocity(0, 0);
    for (let i = 0; i < hits; i++) {
      this.time.delayedCall(i * intervalMs, () => {
        const rotFacing = attack && attack.arc >= 360 ? facing + (i * Math.PI * 2) / hits : facing;
        const shown = this.vfx.showSkillEffect(skillId, this.player.body.x, this.player.body.y, rotFacing, scale);
        if (!shown) {
          if (attack && attack.arc >= 360) {
            this.vfx.addInkBurst(this.player.body.x, this.player.body.y);
          } else {
            this.vfx.showSlash(this.player.body.x, this.player.body.y, rotFacing, scale, cfg.color);
          }
        }
        audio.play(this.getSkillSound(skillId), this.soundAt(this.player.body.x, 0.45));
        if (attack) this.resolvePlayerSkillHit(attack, rotFacing);
      });
    }
    this.time.delayedCall(cfg.duration, () => {
      if (this.player.state === "qi") this.player.state = "idle";
    });
  }

  private staggerEnemiesInSkillArc(attackSpec: AttackSpec | null, facing: number, durationMs: number) {
    if (!attackSpec) return;
    for (const enemy of this.enemies) {
      if (enemy.state === "dead") continue;
      const distance = Phaser.Math.Distance.Between(this.player.body.x, this.player.body.y, enemy.body.x, enemy.body.y);
      const angle = Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, enemy.body.x, enemy.body.y);
      const inArc =
        attackSpec.arc >= 360 ||
        Math.abs(Phaser.Math.Angle.Wrap(angle - facing)) <= Phaser.Math.DegToRad(attackSpec.arc / 2);
      if (distance <= attackSpec.range && inArc) {
        enemy.state = "stagger";
        enemy.stateUntil = Math.max(enemy.stateUntil, this.time.now + durationMs);
      }
    }
  }

  private getSkillSound(skillId: SkillId): SoundId {
    switch (skillId) {
      case "swordDash":
      case "swordBreak":
      case "swordRain":
        return "skill-blade-storm";
      case "flowerStep":
      case "lotusStep":
        return "skill-shadow-step";
      case "windPierce":
      case "petalFlurry":
      case "meridianSeal":
      case "boltVolley":
      case "pearBlossom":
      case "soulDart":
        return "skill-phantom-blade";
      case "bloodBlade":
        return "skill-blade-storm";
      case "windStep":
        return "skill-shadow-step";
      case "vajraStep":
      case "arhatQuake":
      case "demonSubdue":
      case "lotusSanctuary":
      case "smokeTrap":
      case "guBell":
      case "poisonMistStep":
      case "guSwarm":
      case "rejuvenation":
      case "silkBind":
      case "shockPalm":
        return "skill-iron-wall";
      default:
        return `skill-${skillId.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}` as SoundId;
    }
  }

  private getAttackFacing(attackSpec: AttackSpec, fallbackFacing: number): number {
    if (attackSpec.arc >= 360) return fallbackFacing;

    let bestFacing = fallbackFacing;
    let bestDistanceSq = Number.POSITIVE_INFINITY;
    const maxDistance = attackSpec.range + 48;
    const maxDistanceSq = maxDistance * maxDistance;

    for (const enemy of this.enemies) {
      if (enemy.state === "dead") continue;
      const dx = enemy.body.x - this.player.body.x;
      const dy = enemy.body.y - this.player.body.y;
      const distanceSq = dx * dx + dy * dy;
      if (distanceSq > maxDistanceSq || distanceSq >= bestDistanceSq) continue;

      const enemyFacing = Math.atan2(dy, dx);
      if (!shouldSnapAttackFacingToTarget(attackSpec.arc, fallbackFacing, enemyFacing)) continue;

      bestDistanceSq = distanceSq;
      bestFacing = enemyFacing;
    }

    return bestFacing;
  }

  private castQi(time: number) {
    // 内力技改为使用技能栏第1格（墨爆）
    this.castSkill(0, time);
  }

  /** 释放技能栏指定格的技能 */
  private castSkill(slot: number, time: number) {
    if (this.sealedSkillSlots.has(slot)) {
      this.message = "此技能被封脉，完美弹反/闪避可破封";
      this.vfx.showCounterText(this.player.body.x, this.player.body.y, "封脉");
      this.hudDirty = true;
      return;
    }
    const result = castSkillState(this.player, slot, time);
    if (!result.casted || !result.skillId) return;

    const skillId = result.skillId;
    const cfg = SkillConfigs[skillId];
    const castFacing =
      cfg.attack && cfg.attack.arc < 360 ? this.getAttackFacing(cfg.attack, this.player.facing) : this.player.facing;
    const skillAttack = this.getSkillAttackSpec(skillId);

    this.player.qi = result.qi;
    this.player.skillCooldowns = result.skillCooldowns;
    this.player.ironWallUntil = result.ironWallUntil;
    this.player.invulnerableUntil = result.invulnerableUntil;
    this.runCombatStats.skillUses += 1;
    this.recordFirstRunOnboardingSignal("skill");
    this.handleSkillCast(skillId);
    this.hudDirty = true;

    switch (skillId) {
      case "swordDash":
        this.castSwordDash(castFacing);
        break;

      case "flowerStep":
        this.castFlowerStep(castFacing);
        break;

      case "vajraStep":
        this.castVajraStep(castFacing);
        break;

      case "swordBreak":
        this.castSwordBreak(castFacing);
        break;

      case "swordRain":
        this.castSwordRain(castFacing);
        break;

      case "windPierce":
        this.castWindPierce(castFacing);
        break;

      case "petalFlurry":
        this.castPetalFlurry(castFacing);
        break;

      case "arhatQuake":
        this.castArhatQuake(castFacing);
        break;

      case "demonSubdue":
        this.castDemonSubdue(castFacing);
        break;

      case "lotusStep":
        this.castLotusStep(castFacing);
        break;

      case "meridianSeal":
        this.castMeridianSeal(castFacing);
        break;

      case "lotusSanctuary":
        this.castLotusSanctuary(castFacing);
        break;

      case "boltVolley":
        this.castBoltVolley(castFacing);
        break;

      case "smokeTrap":
        this.castSmokeTrap(castFacing);
        break;

      case "pearBlossom":
        this.castPearBlossom(castFacing);
        break;

      case "guBell":
        this.castGuBell(castFacing);
        break;

      case "poisonMistStep":
        this.castPoisonMistStep(castFacing);
        break;

      case "guSwarm":
        this.castGuSwarm(castFacing);
        break;

      case "rejuvenation":
        this.castRejuvenation(castFacing);
        break;

      case "soulDart":
        this.castSoulDart(castFacing);
        break;

      case "silkBind":
        this.castSilkBind(castFacing);
        break;

      case "bloodBlade":
        this.castBloodBlade(castFacing);
        break;

      case "windStep":
        this.castWindStep(castFacing, slot);
        break;

      case "shockPalm":
        this.castShockPalm(castFacing);
        break;

      case "inkBurst":
        this.player.state = "qi";
        this.player.setVelocity(0, 0);
        this.cameras.main.shake(120, 0.003);
        if (!this.vfx.showSkillEffect("inkBurst", this.player.body.x, this.player.body.y, castFacing, 1.12)) {
          this.vfx.addInkBurst(this.player.body.x, this.player.body.y);
        }
        audio.play("skill-ink-burst", this.soundAt(this.player.body.x));
        if (skillAttack) {
          const level = getSkillUpgradeLevel(this.player.skillLevels, "inkBurst");
          this.resolvePlayerSkillHit(skillAttack, castFacing);
          if (level >= 2) {
            this.time.delayedCall(260, () => {
              const range = Math.round(skillAttack.range * 0.82);
              this.showSkillPulse(this.player.body.x, this.player.body.y, cfg.color, range, 280);
              this.resolvePlayerSkillHit(
                {
                  ...skillAttack,
                  range,
                  damage: Math.round(skillAttack.damage * 0.7),
                  poiseDamage: Math.round(skillAttack.poiseDamage * 0.8),
                },
                castFacing,
                { attackDelayMs: 180 },
              );
            });
          }
          if (level >= 3) {
            this.time.delayedCall(520, () => {
              const range = Math.round(skillAttack.range * 0.62);
              this.showSkillPulse(this.player.body.x, this.player.body.y, cfg.color, range, 260);
              this.resolvePlayerSkillHit(
                {
                  ...skillAttack,
                  range,
                  damage: Math.round(skillAttack.damage * 0.92),
                  poiseDamage: Math.round(skillAttack.poiseDamage * 0.9),
                },
                castFacing,
                { staggerMs: 220 },
              );
            });
          }
        }
        this.time.delayedCall(cfg.duration, () => {
          if (this.player.state === "qi") this.player.state = "idle";
        });
        break;

      case "shadowStep": {
        const level = getSkillUpgradeLevel(this.player.skillLevels, "shadowStep");
        const origin = { x: this.player.body.x, y: this.player.body.y };
        const target = getShadowStepTarget(
          this.player.body.x,
          this.player.body.y,
          castFacing,
          this.arena,
          150 + level * 25,
        );
        if (!this.vfx.showSkillEffect("shadowStep", origin.x, origin.y, castFacing, 0.9)) {
          this.vfx.addAfterImage(origin.x, origin.y, castFacing);
        }
        this.player.body.setPosition(target.x, target.y);
        this.createShadowTrail(origin, target);
        this.tryChargeUltimateByEnemyCross(
          origin,
          new Phaser.Math.Vector2(target.x - origin.x, target.y - origin.y).normalize(),
          Phaser.Math.Distance.Between(origin.x, origin.y, target.x, target.y),
        );
        if (!this.vfx.showSkillEffect("shadowStep", target.x, target.y, castFacing, 0.95)) {
          this.vfx.addAfterImage(target.x, target.y, castFacing);
        }
        if (level >= 2) {
          const shadowStrike: AttackSpec = {
            range: 88 + level * 12,
            arc: 360,
            damage: 12 + level * 4,
            poiseDamage: 18 + level * 6,
            knockback: 95,
            duration: 120,
          };
          this.showSkillPulse(target.x, target.y, cfg.color, shadowStrike.range, 240);
          this.resolveSkillHitFromPoint(shadowStrike, target, castFacing, { staggerMs: level >= 3 ? 180 : 0 });
        }
        if (level >= 3) {
          this.player.skillCooldowns = this.player.skillCooldowns.map((cooldownUntil, index) => {
            if (index === slot || cooldownUntil <= time) return cooldownUntil;
            return Math.max(time, cooldownUntil - 500);
          });
        }
        audio.play("skill-shadow-step", this.soundAt(target.x));
        break;
      }

      case "inkRain": {
        const level = getSkillUpgradeLevel(this.player.skillLevels, "inkRain");
        const hits = 3 + (level >= 1 ? 1 : 0);
        const rainAttack = skillAttack
          ? { ...skillAttack, arc: level >= 2 ? Math.min(180, skillAttack.arc + 34) : skillAttack.arc }
          : null;
        this.player.state = "qi";
        this.player.setVelocity(0, 0);
        audio.play("skill-ink-rain", this.soundAt(this.player.body.x));
        // 多段伤害：3次，间隔200ms
        if (rainAttack) {
          for (let i = 0; i < hits; i++) {
            this.time.delayedCall(i * 200, () => {
              if (!this.vfx.showSkillEffect("inkRain", this.player.body.x, this.player.body.y, castFacing, 1.08)) {
                this.vfx.showSlash(this.player.body.x, this.player.body.y, castFacing, 1.2, cfg.color);
              }
              audio.play("skill-ink-rain", this.soundAt(this.player.body.x, 0.42));
              this.resolvePlayerSkillHit(rainAttack, castFacing, {
                pullStrength: level >= 3 && i === hits - 1 ? 190 : 0,
                staggerMs: level >= 3 && i === hits - 1 ? 260 : 0,
              });
            });
          }
        }
        this.time.delayedCall(cfg.duration, () => {
          if (this.player.state === "qi") this.player.state = "idle";
        });
        break;
      }

      case "ironWall": {
        const level = getSkillUpgradeLevel(this.player.skillLevels, "ironWall");
        if (level >= 1) {
          this.player.shieldReductionUntil = Math.max(
            this.player.shieldReductionUntil,
            this.time.now + cfg.duration + level * 400,
          );
          this.player.shieldReductionValue = Math.max(this.player.shieldReductionValue, 0.4 + level * 0.04);
        }
        this.vfx.showSkillEffect("ironWall", this.player.body.x, this.player.body.y, castFacing, 1.05);
        this.vfx.showCounterText(this.player.body.x, this.player.body.y, "铁壁");
        audio.play("skill-iron-wall", this.soundAt(this.player.body.x));
        if (level >= 2) {
          const quake: AttackSpec = {
            range: 96 + level * 22,
            arc: 360,
            damage: 10 + level * 4,
            poiseDamage: 30 + level * 10,
            knockback: 210,
            duration: 180,
          };
          this.showSkillPulse(this.player.body.x, this.player.body.y, cfg.color, quake.range, 260);
          this.resolvePlayerSkillHit(quake, castFacing, { staggerMs: 180, attackDelayMs: 260 });
          if (level >= 3) {
            this.time.delayedCall(900, () => {
              this.showSkillPulse(this.player.body.x, this.player.body.y, cfg.color, quake.range + 26, 260);
              this.resolvePlayerSkillHit(
                { ...quake, range: quake.range + 26, damage: Math.round(quake.damage * 0.75) },
                castFacing,
                {
                  staggerMs: 160,
                  attackDelayMs: 260,
                },
              );
            });
          }
        }
        break;
      }

      case "bladeStorm": {
        const level = getSkillUpgradeLevel(this.player.skillLevels, "bladeStorm");
        const hits = 5 + level;
        this.player.state = "qi";
        audio.play("skill-blade-storm", this.soundAt(this.player.body.x));
        const bladeStormEffectShown = this.vfx.showSkillEffect(
          "bladeStorm",
          this.player.body.x,
          this.player.body.y,
          castFacing,
          1.06,
        );
        // 旋转多段：5次，间隔160ms，每次旋转72度
        if (skillAttack) {
          for (let i = 0; i < hits; i++) {
            this.time.delayedCall(i * 160, () => {
              const rotFacing = castFacing + (i * Math.PI * 2) / hits;
              if (!bladeStormEffectShown) {
                this.vfx.showSlash(this.player.body.x, this.player.body.y, rotFacing, 1.0, cfg.color);
              }
              audio.play("skill-blade-storm", this.soundAt(this.player.body.x, 0.45));
              this.resolvePlayerSkillHit(skillAttack, rotFacing, {
                damageMultiplier: level >= 3 && i === hits - 1 ? 1.55 : 1,
                pullStrength: level >= 2 ? 100 + level * 30 : 0,
              });
            });
          }
        }
        this.time.delayedCall(cfg.duration, () => {
          if (this.player.state === "qi") this.player.state = "idle";
        });
        break;
      }

      case "phantomBlade":
        // 召唤墨影分身：3秒内每500ms自动攻击一次
        this.vfx.showCounterText(this.player.body.x, this.player.body.y, "幽刃");
        audio.play("skill-phantom-blade", this.soundAt(this.player.body.x));
        if (skillAttack) {
          const level = getSkillUpgradeLevel(this.player.skillLevels, "phantomBlade");
          const hits = 6 + level * 2;
          for (let i = 0; i < hits; i++) {
            this.time.delayedCall(i * 500, () => {
              const target = level >= 2 ? this.findNearestEnemy(340) : null;
              const aimFacing = target
                ? Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, target.body.x, target.body.y)
                : castFacing;
              const offsetAngle = aimFacing + (i % 2 === 0 ? 0.4 : -0.4);
              const ox = this.player.body.x + Math.cos(offsetAngle) * 40;
              const oy = this.player.body.y + Math.sin(offsetAngle) * 40;
              if (!this.vfx.showSkillEffect("phantomBlade", ox, oy, aimFacing, 0.82)) {
                this.vfx.showSlash(ox, oy, aimFacing, 0.8, cfg.color);
              }
              audio.play("skill-phantom-blade", this.soundAt(ox, 0.38));
              this.resolveSkillHitFromPoint(skillAttack, { x: ox, y: oy }, aimFacing, {
                damageMultiplier: level >= 3 && i >= hits - 2 ? 1.35 : 1,
              });
              if (level >= 3 && i === hits - 1) {
                this.vfx.showSlash(ox, oy, aimFacing + 0.5, 0.72, cfg.color);
                this.resolveSkillHitFromPoint(skillAttack, { x: ox, y: oy }, aimFacing + 0.5, {
                  damageMultiplier: 0.72,
                });
              }
            });
          }
        }
        break;
    }
  }

  /** 使用物品栏指定格的物品 */
  private useItem(slot: number, time: number) {
    if (time < this.itemUseCooldownUntil) {
      this.message = "道具冷却中";
      this.hudDirty = true;
      return;
    }
    const beforeUseItem = this.player.itemBar[slot];
    if (!beforeUseItem || beforeUseItem.count <= 0) return;
    if (!this.canUseTacticalItem(beforeUseItem.id)) {
      this.hudDirty = true;
      return;
    }
    if (!this.player.useItem(slot, time)) return;
    const item = this.player.itemBar[slot];
    const id = item.id; // 注意：count已减1，但id还在
    const nextState = applyItemEffectState(this.player, id, time);

    this.player.health = nextState.health;
    this.player.qi = nextState.qi;
    this.player.poise = nextState.poise;
    this.player.attackBonusUntil = nextState.attackBonusUntil;
    this.player.attackBonusValue = nextState.attackBonusValue;
    this.player.speedBonusUntil = nextState.speedBonusUntil;
    this.player.speedBonusValue = nextState.speedBonusValue;
    this.player.shieldReductionUntil = nextState.shieldReductionUntil;
    this.player.shieldReductionValue = nextState.shieldReductionValue;
    this.player.invulnerableUntil = nextState.invulnerableUntil ?? this.player.invulnerableUntil;
    this.itemUseCooldownUntil = time + ItemUseCooldownMs;
    this.runCombatStats.itemsUsed += 1;
    this.handleItemUsed(id, time);
    if (!ItemConfigs[id].instant) {
      this.itemEffectUntilById[id] = time + ItemConfigs[id].durationMs;
    }

    switch (id) {
      case "healthPotion":
        this.vfx.showCounterText(
          this.player.body.x,
          this.player.body.y,
          `+${Math.round(ItemEffects.healthPotion.healHealth * (1 + this.player.insightItemHealBonus))}`,
        );
        audio.play("ui-confirm", this.soundAt(this.player.body.x));
        break;
      case "qiPotion":
        this.vfx.showCounterText(this.player.body.x, this.player.body.y, `内力+${ItemEffects.qiPotion.healQi}`);
        audio.play("ui-confirm", this.soundAt(this.player.body.x));
        break;
      case "poisePotion":
        this.vfx.showCounterText(this.player.body.x, this.player.body.y, `架势+${ItemEffects.poisePotion.healPoise}`);
        audio.play("ui-confirm", this.soundAt(this.player.body.x));
        break;
      case "attackScroll":
        this.vfx.showCounterText(this.player.body.x, this.player.body.y, "破军");
        audio.play("ui-confirm", this.soundAt(this.player.body.x));
        break;
      case "speedScroll":
        this.vfx.showCounterText(this.player.body.x, this.player.body.y, "疾风");
        audio.play("ui-confirm", this.soundAt(this.player.body.x));
        break;
      case "shieldScroll":
        this.vfx.showCounterText(this.player.body.x, this.player.body.y, "护身");
        audio.play("ui-confirm", this.soundAt(this.player.body.x));
        break;
      case "poisonDart":
        this.applyPoisonDartItem(time);
        audio.play("ui-confirm", this.soundAt(this.player.body.x));
        break;
      case "thunderPellet":
        this.applyThunderPelletItem();
        audio.play("ui-confirm", this.soundAt(this.player.body.x));
        break;
      case "smokeBomb":
        this.applySmokeBombItem();
        audio.play("ui-confirm", this.soundAt(this.player.body.x));
        break;
      case "caltrops":
        this.applyCaltropsItem();
        audio.play("ui-confirm", this.soundAt(this.player.body.x));
        break;
    }
    this.hudDirty = true;
  }

  private canUseTacticalItem(id: ItemId): boolean {
    if (
      (id === "poisonDart" || id === "thunderPellet" || id === "caltrops") &&
      this.enemies.every((enemy) => enemy.state === "dead")
    ) {
      this.message = "附近没有目标";
      return false;
    }
    return true;
  }

  private applyPoisonDartItem(time: number) {
    const origin = { x: this.player.body.x, y: this.player.body.y };
    const target =
      this.findNearestEnemy(430, origin, this.player.facing, Math.PI * 1.35) ?? this.findNearestEnemy(330, origin);
    if (!target) return;

    const angle = Phaser.Math.Angle.Between(origin.x, origin.y, target.body.x, target.body.y);
    this.vfx.showSlash(origin.x, origin.y, angle, 0.72, ItemConfigs.poisonDart.color);
    this.showSkillPulse(target.body.x, target.body.y, ItemConfigs.poisonDart.color, 34, 240);
    this.combat.damageEnemy(
      target,
      ItemEffects.poisonDart.damage,
      ItemEffects.poisonDart.poiseDamage,
      36,
      angle,
      "item",
    );
    if (target.state !== "dead") {
      this.markEnemyWithGu(target, 3600);
      this.addUltimateChargeForSect("fiveVenom", "毒镖施毒");
      target.nextAttackAt = Math.max(target.nextAttackAt, time + ItemEffects.poisonDart.attackDelayMs);
      this.vfx.showStatusText(target.body.x, target.body.y, "毒镖", "#a8d36f");
    }
  }

  private applyThunderPelletItem() {
    const origin = { x: this.player.body.x, y: this.player.body.y };
    const target =
      this.findNearestEnemy(360, origin, this.player.facing, Math.PI * 1.2) ?? this.findNearestEnemy(260, origin);
    const blastOrigin = target
      ? { x: target.body.x, y: target.body.y }
      : {
          x: origin.x + Math.cos(this.player.facing) * 88,
          y: origin.y + Math.sin(this.player.facing) * 88,
        };
    const attack = {
      range: ItemEffects.thunderPellet.range,
      arc: 360,
      damage: ItemEffects.thunderPellet.damage,
      poiseDamage: ItemEffects.thunderPellet.poiseDamage,
      knockback: 92,
      duration: 120,
    };

    this.showSkillPulse(blastOrigin.x, blastOrigin.y, ItemConfigs.thunderPellet.color, attack.range, 260);
    this.vfx.showCounterText(blastOrigin.x, blastOrigin.y, "雷火");
    this.resolveSkillHitFromPoint(attack, blastOrigin, 0, { staggerMs: 160, attackDelayMs: 240 });
  }

  private applySmokeBombItem() {
    this.showSkillPulse(this.player.body.x, this.player.body.y, ItemConfigs.smokeBomb.color, 72, 320);
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, "烟遁");
  }

  private applyCaltropsItem() {
    const attack = {
      range: ItemEffects.caltrops.range,
      arc: 360,
      damage: ItemEffects.caltrops.damage,
      poiseDamage: ItemEffects.caltrops.poiseDamage,
      knockback: 44,
      duration: 120,
    };

    this.showSkillPulse(this.player.body.x, this.player.body.y, ItemConfigs.caltrops.color, attack.range, 320);
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, "蒺藜");
    this.resolveSkillHitFromPoint(attack, { x: this.player.body.x, y: this.player.body.y }, 0, {
      staggerMs: ItemEffects.caltrops.staggerMs,
      attackDelayMs: ItemEffects.caltrops.attackDelayMs,
      knockbackMultiplier: 0.65,
    });
  }

  private getItemActiveRemainingMs(id: ItemId, time: number): number {
    return Math.max(0, (this.itemEffectUntilById[id] ?? 0) - time);
  }

  private refreshProgressionIntegrations() {
    if (!this.player) return;

    this.activeTriggers = this.player.martialInsights
      .filter(isTriggerInsightBase)
      .map((id) => getTriggerInsightForBase(id))
      .filter((config): config is TriggerInsightConfig => Boolean(config));
    this.triggerByType = {};
    for (const trigger of this.activeTriggers) {
      this.triggerByType[trigger.triggerType] = trigger;
    }

    this.activeHybrids = detectActiveHybrids(this.player.martialInsights);
    this.activeHybridEffects = getActiveHybridEffects(this.player.martialInsights);
    for (const hybrid of this.activeHybrids) {
      if (!hybrid.active || this.announcedHybridLabels.has(hybrid.config.label)) continue;
      this.announcedHybridLabels.add(hybrid.config.label);
      this.vfx.showCounterText(this.player.body.x, this.player.body.y, hybrid.config.label);
      this.addHighlight("buildSync", hybrid.config.label, hybrid.config.description);
      audio.play("hybrid-activate", this.soundAt(this.player.body.x, 0.72));
    }
    this.syncUltimateForSect();
    this.hudDirty = true;
  }

  private syncUltimateForSect() {
    const nextConfig = getUltimateForSect(this.player.sectId);
    if (!nextConfig) {
      this.ultimateConfig = null;
      this.ultimateState = createUltimateState(1);
      return;
    }

    if (!this.ultimateConfig || this.ultimateConfig.id !== nextConfig.id) {
      this.ultimateConfig = nextConfig;
      this.ultimateState = createUltimateState(nextConfig.maxCharge);
      this.ultimateDamageTakenBank = 0;
      this.nextPassiveUltimateChargeAt = this.time.now + 4000;
      return;
    }

    if (this.ultimateState.maxCharge !== nextConfig.maxCharge) {
      this.ultimateState = {
        ...this.ultimateState,
        maxCharge: nextConfig.maxCharge,
        currentCharge: Math.min(this.ultimateState.currentCharge, nextConfig.maxCharge),
        isReady: this.ultimateState.currentCharge >= nextConfig.maxCharge,
      };
    }
  }

  private getTrigger(type: TriggerType): TriggerInsightConfig | null {
    return this.triggerByType[type] ?? null;
  }

  private getActiveTriggerIds(): TriggerInsightId[] {
    return this.activeTriggers.map((trigger) => trigger.id);
  }

  private getActiveHybridLabels(): string[] {
    return this.activeHybrids.filter((hybrid) => hybrid.active).map((hybrid) => hybrid.config.label);
  }

  private updateIntegratedSystems(time: number, _delta: number) {
    this.refreshProgressionIntegrations();
    this.chainState = decayChains(this.chainState, time);
    this.cleanupGuMarks();
    this.updateClutchIntegration(time);
    this.updateHighlightTracking(time);
    this.updateRunDistanceAndNearDeath();
    this.updatePassiveUltimateCharge(time);
    this.updateNightlordMechanicRuntime(time);
    this.updateCombatClarity(time);
  }

  private showSkillPreviewOverlay(slot: number, _time: number) {
    const skillId = this.player.skillBar[slot];
    if (!skillId) return;
    const cfg = SkillConfigs[skillId];
    const attackSpec = cfg.attack;
    if (!attackSpec) return;

    const { color, alpha } = getSkillPreviewColor(true);
    this.skillPreviewGraphics = this.vfx.showSkillPreviewArc(
      this.player.body.x,
      this.player.body.y,
      this.player.facing,
      attackSpec.range,
      attackSpec.arc,
      color,
      alpha,
    );
  }

  private updateSkillPreviewPosition(_time: number) {
    if (!this.skillPreviewGraphics || this.previewSkillSlot === null) return;
    this.skillPreviewGraphics.setPosition(this.player.body.x, this.player.body.y);
    this.skillPreviewGraphics.setRotation(this.player.facing);
  }

  private hideSkillPreviewOverlay() {
    this.skillPreviewGraphics?.destroy();
    this.skillPreviewGraphics = null;
  }

  private updateCombatClarity(_time: number) {
    if (!this.player || !this.clarityState.rangedEnemyGlow) return;
    const weaponCfg = this.getActivePlayerWeaponConfig();
    const weaponRange = weaponCfg?.light.range ?? 90;
    for (const enemy of this.enemies) {
      if (enemy.state === "dead") {
        const bodyData = enemy.body as unknown as Record<string, unknown>;
        const ring = bodyData.rangeRing as Phaser.GameObjects.GameObject | undefined;
        ring?.destroy();
        bodyData.rangeRing = null;
        continue;
      }
      const inRange = isEnemyInWeaponRange(
        this.player.body.x,
        this.player.body.y,
        enemy.body.x,
        enemy.body.y,
        weaponRange,
      );
      const withinArc =
        inRange &&
        isEnemyInAttackArc(
          this.player.body.x,
          this.player.body.y,
          this.player.facing,
          enemy.body.x,
          enemy.body.y,
          weaponRange,
          360,
        );
      this.vfx.showEnemyRangeGlow(enemy, inRange, withinArc);
    }
  }

  private getActivePlayerWeaponConfig() {
    return WeaponConfigs[this.player.weapon] ?? null;
  }

  private showAttackArcFlash(isHeavy: boolean) {
    if (!this.clarityState.showAttackArc) return;
    const weaponCfg = this.getActivePlayerWeaponConfig();
    if (!weaponCfg) return;
    const attack = isHeavy ? weaponCfg.heavy : weaponCfg.light;
    const range = attack.range;
    const arc = attack.arc;
    const { color, alpha } = getAttackArcColor(isHeavy);
    this.vfx.showAttackArc(this.player.body.x, this.player.body.y, this.player.facing, range, arc, color, alpha);
  }

  private updateClutchIntegration(time: number) {
    const wasActive = this.clutchState.isActive;
    const healthRatio = this.player.maxHealth > 0 ? this.player.health / this.player.maxHealth : 0;
    this.clutchState = updateClutchState(this.clutchState, healthRatio, time);
    if (this.clutchState.isActive && !wasActive) {
      this.addHighlight("clutchSurvive", "绝境回流", "低血量触发残血反馈，获得移速、伤害和弹反窗口加成。");
      this.recordHighlight("clutchSurvive", time);

      // 播放残血激活屏幕特效
      showScreenEffect(this, "vignette", {
        color: 0xff0000,
        intensity: 0.3,
      });

      this.vfx.showCounterText(this.player.body.x, this.player.body.y, "心火");
      this.showCombatJuice("clutch", this.player.body.x, this.player.body.y, {
        label: "绝境回流",
        detail: "残血收益开启，下一轮反打更狠",
      });
    }
    if (this.clutchState.isActive && time - this.lastHeartbeatAt >= 480) {
      this.lastHeartbeatAt = time;
      audio.play(
        "clutch-heartbeat",
        this.soundAt(this.player.body.x, 0.3 + this.clutchState.healthPulseIntensity * 0.2),
      );
    }
  }

  private updateHighlightTracking(time: number) {
    this.highlightState = updateHighlightTracking(this.highlightState, time);
  }

  private recordHighlight(type: HighlightType, time: number, value?: number) {
    this.highlightState = recordHighlightMoment(
      this.highlightState,
      type,
      time,
      value !== undefined ? { value } : undefined,
    );
  }

  private updateRunDistanceAndNearDeath() {
    const dx = this.player.body.x - this.lastPlayerPosition.x;
    const dy = this.player.body.y - this.lastPlayerPosition.y;
    const moved = Math.hypot(dx, dy);
    if (Number.isFinite(moved)) this.runDistanceMoved += moved;
    this.lastPlayerPosition = { x: this.player.body.x, y: this.player.body.y };

    const healthRatio = this.player.maxHealth > 0 ? this.player.health / this.player.maxHealth : 0;
    if (healthRatio <= 0.25 && healthRatio > 0 && this.nearDeathArmed) {
      this.nearDeathArmed = false;
      this.runCombatStats.nearDeathCount += 1;
      this.addHighlight("nearDeath", "命悬一线", "气血跌入危险线后仍继续作战。");
    } else if (healthRatio > 0.38) {
      this.nearDeathArmed = true;
    }
  }

  private updatePassiveUltimateCharge(time: number) {
    if (!this.ultimateConfig || this.ultimateConfig.sectId !== "tangMechanism") return;
    if (isUltimateOnCooldown(this.ultimateState, time)) return;
    if (time < this.nextPassiveUltimateChargeAt) return;

    if (time - this.player.lastDamageTakenAt >= 4000) {
      this.addUltimateCharge("机关蓄势");
      this.nextPassiveUltimateChargeAt = time + 4000;
    } else {
      this.nextPassiveUltimateChargeAt = this.player.lastDamageTakenAt + 4000;
    }
  }

  private updateNightlordMechanicRuntime(time: number) {
    if (this.nightlordMechanicState.mechanicId === "bloodSacrifice" && this.nightlordMechanicState.active) {
      for (const add of [...this.bloodSacrificeAdds]) {
        if (add.state === "dead" || add.health <= 0) this.bloodSacrificeAdds.delete(add);
      }
      const boss = this.getActiveBoss();
      if (boss && this.bloodSacrificeAdds.size > 0 && time >= this.nextBloodShieldFlashAt) {
        this.nextBloodShieldFlashAt = time + 620;
        this.vfx.showBloodShieldFlicker(boss);
      }
      if (boss && this.bloodSacrificeAdds.size === 0) {
        this.nightlordMechanicState = {
          ...this.nightlordMechanicState,
          active: false,
          sacrificesKilled: Math.max(this.nightlordMechanicState.sacrificesKilled, 1),
        };
        boss.bossPunishUntil = Math.max(boss.bossPunishUntil, time + 10000);
        boss.bossPunishDamageMultiplier = Math.max(boss.bossPunishDamageMultiplier, 1.5);
        boss.bossPunishPoiseMultiplier = Math.max(boss.bossPunishPoiseMultiplier, 1.5);
        this.vfx.showCounterText(boss.body.x, boss.body.y, "血旗已破");
        this.showSkillPulse(boss.body.x, boss.body.y, 0xb94a3d, 180, 420);
      }
    }

    if (this.shadowCloneEnemy && (this.shadowCloneEnemy.state === "dead" || this.shadowCloneEnemy.health <= 0)) {
      this.nightlordMechanicState = { ...this.nightlordMechanicState, active: false, cloneAlive: false };
      this.shadowCloneEnemy = null;
      this.shadowCloneLink?.destroy();
      this.shadowCloneLink = null;
    } else if (this.shadowCloneEnemy && this.shadowCloneBoss && this.shadowCloneLink) {
      this.shadowCloneLink.clear();
      this.shadowCloneLink.lineStyle(2, 0x6f5fd6, 0.24 + Math.sin(time * 0.01) * 0.08);
      this.shadowCloneLink.lineBetween(
        this.shadowCloneBoss.body.x,
        this.shadowCloneBoss.body.y,
        this.shadowCloneEnemy.body.x,
        this.shadowCloneEnemy.body.y,
      );
    }
  }

  private applyDodgeWindowTriggers(time: number) {
    const trigger = this.getTrigger("onDodgeWindow");
    if (trigger) {
      const params = resolveTriggerInsightParams(trigger);
      this.dodgeHeavyBuffUntil = Math.max(this.dodgeHeavyBuffUntil, time + params.dodgeHeavyWindowMs);
      this.vfx.showCounterText(this.player.body.x, this.player.body.y, trigger.label);
    }
  }

  private createShadowTrail(origin: { x: number; y: number }, target: { x: number; y: number }, durationMs?: number) {
    const trigger = this.getTrigger("onShadowStepTrail");
    if (!trigger) return;
    const params = resolveTriggerInsightParams(trigger);
    const expiresAt = this.time.now + (durationMs ?? params.trailDurationMs);
    const ticks = Math.max(2, Math.floor((expiresAt - this.time.now) / 360));
    this.showSkillPulse((origin.x + target.x) / 2, (origin.y + target.y) / 2, 0x11100e, 92, 520);
    this.vfx.showCounterText(target.x, target.y, trigger.label);
    for (let i = 1; i <= ticks; i++) {
      this.time.delayedCall(i * 360, () => {
        if (this.gameOver || this.time.now > expiresAt) return;
        const t = i / Math.max(1, ticks);
        const point = { x: origin.x + (target.x - origin.x) * t, y: origin.y + (target.y - origin.y) * t };
        const trailSpec: AttackSpec = {
          range: 72,
          arc: 360,
          damage: params.trailDamage,
          poiseDamage: Math.max(1, Math.round(params.trailDamage * 0.7)),
          knockback: 12,
          duration: 80,
        };
        this.resolveSkillHitFromPoint(trailSpec, point, 0, { knockbackMultiplier: 0.1 });
      });
    }
  }

  private applyAttackIntegrations(baseSpec: AttackSpec, kind: "light" | "heavy", time: number): AttackSpec {
    const spec: AttackSpec = { ...baseSpec };
    if (kind === "light" && this.returningWindReady) {
      const trigger = this.getTrigger("onPerfectParry");
      if (trigger) {
        const params = resolveTriggerInsightParams(trigger);
        spec.arc = Math.max(spec.arc, params.parrySweepArc);
        spec.range = Math.max(spec.range, params.parrySweepRange);
        this.returningWindReady = false;
        this.vfx.showCounterText(this.player.body.x, this.player.body.y, trigger.label);
      }
    }

    if (kind === "light" && time < this.dodgeLightRangeDoubleUntil) {
      spec.range *= 2;
      this.dodgeLightRangeDoubleUntil = 0;
      this.vfx.showCounterText(this.player.body.x, this.player.body.y, "游龙点水");
    }

    if (
      kind === "light" &&
      this.activeHybridEffects.hybridSpecial === "poiseRegenRangeBonus" &&
      this.player.poise < this.player.maxPoise
    ) {
      spec.range = Math.round(spec.range * 1.4);
    }

    if (kind === "heavy") {
      if (time < this.dodgeHeavyBuffUntil) {
        const trigger = this.getTrigger("onDodgeWindow");
        if (trigger) {
          const params = resolveTriggerInsightParams(trigger);
          spec.duration = Math.max(90, Math.round(spec.duration * params.dodgeHeavySpeedMultiplier));
        }
      }
      if (this.activeHybridEffects.hybridSpecial === "heavyQiDrainBonus" && this.player.qi > 0) {
        const drainedQi = Math.min(18, Math.round(this.player.qi));
        this.player.qi = Math.max(0, this.player.qi - drainedQi);
        spec.damage += drainedQi;
        this.vfx.showCounterText(this.player.body.x, this.player.body.y, `气贯+${drainedQi}`);
      }
    }

    return spec;
  }

  private triggerBladeWave(attackSpec: AttackSpec, facing: number) {
    const trigger = this.getTrigger("onLightCombo3");
    if (!trigger) return;
    const params = resolveTriggerInsightParams(trigger);
    const origin = {
      x: this.player.body.x + Math.cos(facing) * 64,
      y: this.player.body.y + Math.sin(facing) * 64,
    };
    const waveSpec: AttackSpec = {
      ...attackSpec,
      range: params.bladeWaveRange,
      arc: Math.min(42, attackSpec.arc),
      damage: Math.max(1, Math.round(attackSpec.damage * params.bladeWaveDamageMultiplier)),
      poiseDamage: Math.max(1, Math.round(attackSpec.poiseDamage * params.bladeWaveDamageMultiplier)),
      knockback: Math.round(attackSpec.knockback * 0.45),
      duration: 120,
    };
    this.vfx.showSlash(origin.x, origin.y, facing, 1.0, WeaponConfigs[this.player.weapon].inkColor);
    this.vfx.showStatusText(origin.x, origin.y, trigger.label, "#f3dfab");
    this.resolveSkillHitFromPoint(waveSpec, origin, facing, { knockbackMultiplier: 0.35 });
  }

  private applyBackstabPoison(enemy: Enemy, _facing: number) {
    if (this.activeHybridEffects.hybridSpecial !== "backstabPoison") return;
    const fromEnemyToPlayer = Phaser.Math.Angle.Between(
      enemy.body.x,
      enemy.body.y,
      this.player.body.x,
      this.player.body.y,
    );
    const attackingBack = Math.abs(Phaser.Math.Angle.Wrap(enemy.facing - fromEnemyToPlayer)) > Math.PI * 0.62;
    if (!attackingBack || enemy.state === "dead") return;
    this.markEnemyWithGu(enemy, 3800);
    this.addUltimateChargeForSect("fiveVenom", "背刺施毒");
    this.vfx.showStatusText(enemy.body.x, enemy.body.y - 26, "毒牙", "#a8d36f");
  }

  private handleSkillCast(skillId: SkillId) {
    const trigger = this.getTrigger("onSkillCast");
    if (trigger) {
      this.inkEchoUntil = Math.max(this.inkEchoUntil, this.time.now + 1200);
      this.vfx.showCounterText(this.player.body.x, this.player.body.y, trigger.label);
    }
    if (skillId === "guBell" || skillId === "poisonMistStep" || skillId === "guSwarm") {
      this.addUltimateChargeForSect("fiveVenom", "施蛊");
    }
  }

  private handleItemUsed(id: ItemId, time: number) {
    this.addUltimateChargeForSect("lotusHealer", "补给疗愈");
    if (this.activeHybridEffects.hybridSpecial === "healSlowField" && isCoreSupplyItem(id)) {
      this.showSkillPulse(this.player.body.x, this.player.body.y, 0xb8ded6, 155, 480);
      for (const enemy of this.enemies) {
        if (enemy.state === "dead") continue;
        const distance = Phaser.Math.Distance.Between(
          this.player.body.x,
          this.player.body.y,
          enemy.body.x,
          enemy.body.y,
        );
        if (distance <= 155) {
          enemy.nextAttackAt = Math.max(enemy.nextAttackAt, time + 900);
          enemy.setVelocity(0, 0);
        }
      }
    }
  }

  private handlePlayerDamaged(enemy: Enemy, appliedDamage: number) {
    try {
      if (appliedDamage <= 0) return;
      this.runCombatStats.damageTaken += appliedDamage;
      if (this.ultimateConfig?.sectId === "ironTemple") {
        this.ultimateDamageTakenBank += appliedDamage;
        const threshold = this.player.maxHealth * 0.6;
        while (this.ultimateDamageTakenBank >= threshold && threshold > 0) {
          this.ultimateDamageTakenBank -= threshold;
          this.addUltimateCharge("受创蓄势");
        }
      }

      const trigger = this.getTrigger("onGuardCounter");
      if (trigger && this.player.ironWallUntil > this.time.now && enemy.state !== "dead") {
        const params = resolveTriggerInsightParams(trigger);
        const thornsDamage = Math.max(1, Math.round(appliedDamage * params.thornsDamageRatio));
        const angle = Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, enemy.body.x, enemy.body.y);
        this.combat.damageEnemy(enemy, thornsDamage, Math.max(1, Math.round(thornsDamage * 0.8)), 40, angle, "counter");
        this.vfx.showCounterText(this.player.body.x, this.player.body.y, trigger.label);
      }
    } catch (error) {
      console.error("handlePlayerDamaged error:", error);
      // 确保伤害统计至少被记录
      try {
        if (appliedDamage > 0) {
          this.runCombatStats.damageTaken += appliedDamage;
        }
      } catch (e) {
        console.error("Failed to record damage taken:", e);
      }
    }
  }

  private handleEnemyDamaged(enemy: Enemy, appliedDamage: number, source: CombatDamageSource) {
    try {
      if (appliedDamage <= 0) return;
      this.runCombatStats.totalDamageDealt += appliedDamage;
      this.vfx.showHitFlash(enemy, 0xffffff);

      if (this.pendingCriticalEnemies.has(enemy)) {
        this.pendingCriticalEnemies.delete(enemy);
        this.runCombatStats.criticalHitCount += 1;
        this.vfx.showStatusText(enemy.body.x, enemy.body.y - 34, "CRIT", "#f3dfab");
      }

      if (source === "weapon") {
        const previous = this.enemyHitMemory.get(enemy);
        const withinWindow = previous && this.time.now - previous.lastAtMs <= 2200;
        this.enemyHitMemory.set(enemy, {
          count: withinWindow ? previous.count + 1 : 1,
          lastAtMs: this.time.now,
        });
      }

      const cloneBoss = this.shadowCloneBoss;
      if (this.shadowCloneEnemy && enemy === this.shadowCloneEnemy && cloneBoss && cloneBoss.state !== "dead") {
        const mirrorDamage = Math.min(cloneBoss.health, appliedDamage * 0.65);
        cloneBoss.health = Math.max(1, cloneBoss.health - mirrorDamage);
        cloneBoss.updateOverheadUi();
      }

      if (source === "counter") {
        const trigger = this.getTrigger("onRiposteKill");
        if (trigger) {
          const params = resolveTriggerInsightParams(trigger);
          this.player.counterUntil = Math.max(this.player.counterUntil, this.time.now + params.riposteCooldownRefundMs);
          this.vfx.showCounterText(this.player.body.x, this.player.body.y, trigger.label);
        }
      }
    } catch (error) {
      console.error("handleEnemyDamaged error:", error);
      // 确保伤害统计至少被记录
      try {
        if (appliedDamage > 0) {
          this.runCombatStats.totalDamageDealt += appliedDamage;
        }
      } catch (e) {
        console.error("Failed to record damage dealt:", e);
      }
    }
  }

  private handleEnemyStaggered(enemy: Enemy, source: CombatDamageSource) {
    const trigger = this.getTrigger("onEnemyStagger");
    if (trigger) {
      this.vfx.showCounterText(enemy.body.x, enemy.body.y - 30, trigger.label);
    }
    const burstHits = this.applyPoiseBreakBurst(enemy, source);
    this.showCombatJuice("stagger", enemy.body.x, enemy.body.y, {
      label: enemy.isBoss ? "夜主破势" : "破势窗口",
      detail:
        burstHits > 0
          ? `破势余波命中 ${burstHits}，继续压进`
          : enemy.isBoss
            ? "夜主硬直，绝学和重击优先打满"
            : "硬直已打开，重击收益更高",
    });
    this.setCombatMomentCue(
      createCombatMomentCue({
        kind: "stagger",
        label: trigger?.label ?? (enemy.isBoss ? "夜主破势" : "破势窗口"),
        detail: enemy.isBoss ? "夜主硬直，绝学和重击优先打满" : undefined,
      }),
    );
  }

  private applyPoiseBreakBurst(enemy: Enemy, source: CombatDamageSource): number {
    if (source === "status") return 0;

    const variant = getEnemyEliteVariantConfig(enemy.kind);
    const radius = variant?.poiseBreakBurstRadius ?? (enemy.isBoss ? 250 : 190);
    const damage = variant?.poiseBreakBurstDamage ?? (enemy.isBoss ? 18 : 12);
    const poiseDamage = variant?.poiseBreakBurstPoiseDamage ?? (enemy.isBoss ? 30 : 22);
    const targets = this.enemies
      .filter((target) => target !== enemy && target.state !== "dead" && !target.isBoss)
      .filter(
        (target) => Phaser.Math.Distance.Between(enemy.body.x, enemy.body.y, target.body.x, target.body.y) <= radius,
      )
      .slice(0, variant ? 5 : enemy.isBoss ? 6 : 4);

    for (const target of targets) {
      const angle = Phaser.Math.Angle.Between(enemy.body.x, enemy.body.y, target.body.x, target.body.y);
      this.combat.damageEnemy(target, damage, poiseDamage, 70, angle, "status");
    }

    if (targets.length > 0) {
      this.player.qi = Math.min(this.player.maxQi, this.player.qi + 4);
      if (variant) {
        this.showElitePayoffPulse(enemy.body.x, enemy.body.y, radius, variant.tint, variant.poiseBreakPayoffLabel);
      }
      this.vfx.showStatusText(enemy.body.x, enemy.body.y - 58, `余波${targets.length}`, "#ffdfae");
      this.addHighlight(
        "poiseBreak",
        enemy.isBoss ? "夜主破势" : "破势余波",
        `破势爆发波及 ${targets.length} 名敌人。`,
      );
      this.hudDirty = true;
    }

    return targets.length;
  }

  private handlePerfectParry(enemy: Enemy, _bossSpecial: BossSpecialMoveRuntime | null) {
    const now = this.time.now;
    this.runCombatStats.perfectParryCount += 1;
    this.chainState = recordPerfectParry(this.chainState, now);
    this.applyChainRewards("perfectParry");
    this.recordHighlight("perfectParryChain", now, 1);
    this.addUltimateChargeForSect("wanderingSword", "弹反充能");
    const trigger = this.getTrigger("onPerfectParry");
    if (trigger) {
      this.returningWindReady = true;
      this.vfx.showCounterText(this.player.body.x, this.player.body.y, trigger.label);
    }
    const reward = getChainReward(this.chainState, "perfectParry");
    this.setCombatMomentCue(
      createCombatMomentCue({
        kind: "perfectParry",
        chainCount: reward.chainCount,
        detail: reward.label ? `${reward.label} ${reward.chainCount}，下一拍伤害更高` : undefined,
      }),
    );
    if (!shouldCelebrateChainTier(reward.chainCount)) {
      this.showCombatJuice("perfectParry", this.player.body.x, this.player.body.y, {
        label: reward.chainCount >= 3 ? "完美弹反" : "弹反",
        detail: reward.label ? `${reward.label} ${reward.chainCount}` : "弹反窗口",
        chainCount: reward.chainCount,
        chainTier: reward.tier,
      });
    }
    this.advanceSealBreak(enemy);
  }

  private handlePerfectDodge(enemy: Enemy, _bossSpecial: BossSpecialMoveRuntime | null) {
    const now = this.time.now;
    if (now - this.lastPerfectDodgeAt < 220) return;
    this.lastPerfectDodgeAt = now;
    this.runCombatStats.dodgeSuccesses += 1;
    this.runCombatStats.perfectDodgeCount += 1;
    this.chainState = recordPerfectDodge(this.chainState, now);
    this.applyChainRewards("perfectDodge");
    this.addUltimateChargeForSect("cloudStep", "踏影充能");
    const reward = getChainReward(this.chainState, "perfectDodge");
    this.setCombatMomentCue(
      createCombatMomentCue({
        kind: "perfectDodge",
        chainCount: reward.chainCount,
        detail: reward.label ? `${reward.label} ${reward.chainCount}，身法收益滚起来` : undefined,
      }),
    );
    if (!shouldCelebrateChainTier(reward.chainCount)) {
      this.showCombatJuice("perfectDodge", this.player.body.x, this.player.body.y, {
        label: reward.chainCount >= 3 ? "极限闪避" : "闪避",
        detail: reward.label ? `${reward.label} ${reward.chainCount}` : "身法反打",
        chainCount: reward.chainCount,
        chainTier: reward.tier,
      });
    }
    this.advanceSealBreak(enemy);
  }

  private handleNearMissDodge(enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null) {
    const now = this.time.now;
    if (now - this.lastNearMissDodgeAt < 180 || now - this.lastPerfectDodgeAt < 180) return;
    this.lastNearMissDodgeAt = now;
    this.runCombatStats.dodgeSuccesses += 1;
    this.applyDodgeWindowTriggers(now);
    const cue = createNearMissDodgeCue({ isBoss: enemy.isBoss, isBossSpecial: Boolean(bossSpecial) });
    this.vfx.showNearMissDodge(this.player.body.x, this.player.body.y, this.player.facing, cue);
    this.vfx.hitStop(cue.hitStopMs, cue.hitStopScale);
    this.cameras.main.shake(bossSpecial ? 46 : 30, bossSpecial ? 0.0018 : 0.001);
    audio.play("counter", this.soundAt(this.player.body.x, bossSpecial ? 0.52 : 0.36));
    this.hudDirty = true;
  }

  private handlePlayerBlock(enemy: Enemy, _bossSpecial: BossSpecialMoveRuntime | null, perfect: boolean) {
    this.runCombatStats.blockAttempts += 1;
    this.runCombatStats.effectiveBlocks += 1;
    if (!perfect && this.activeHybridEffects.hybridSpecial === "guardHealOnBlock") {
      this.healPlayer(Math.max(2, Math.round(this.player.maxHealth * 0.025)), "剑心");
    }
    if (this.isNetworkPlaytestMode() && this.player.health / this.player.maxHealth <= 0.35) {
      this.recordCoopAction("protectAlly");
    }
    if (enemy.state !== "dead") this.applyBackstabPoison(enemy, this.player.facing);
  }

  private applyChainRewards(type: ChainType) {
    const reward = getChainReward(this.chainState, type);
    if (reward.tier === "none") return;

    this.vfx.showCounterText(this.player.body.x, this.player.body.y, `${reward.label} ${reward.chainCount}`);
    this.addHighlight(
      "perfectChain",
      reward.label,
      `${reward.chainCount} 连完美${type === "perfectParry" ? "弹反" : "闪避"}。`,
    );
    audio.play(`chain-${reward.tier}` as SoundId, this.soundAt(this.player.body.x, 0.76));
    if (reward.effect === "nextHeavyFree") {
      this.nextHeavyFreeFromChain = true;
    }
    if (reward.effect === "timeSlow2s" && this.time.now - this.diamondChainSlowTriggeredAt > 2400) {
      this.diamondChainSlowTriggeredAt = this.time.now;
      this.triggerTimeSlow(2000, 0.3);
    }
    if (shouldCelebrateChainTier(reward.chainCount)) {
      this.showCombatJuice("chainTier", this.player.body.x, this.player.body.y, {
        label: reward.label,
        detail: reward.effectLabel ? `${reward.chainCount} 连 · ${reward.effectLabel}` : `${reward.chainCount} 连`,
        chainCount: reward.chainCount,
        chainTier: reward.tier,
      });
    }
  }

  private getIntegratedDamageMultiplier(enemy: Enemy, source: CombatDamageSource): number {
    let multiplier = 1 + (this.activeHybridEffects.damageBonus ?? 0);
    multiplier += getClutchBonuses(this.clutchState).damageBonus;
    multiplier += getChainDamageBonus(this.chainState);

    const staggerTrigger = this.getTrigger("onEnemyStagger");
    if (staggerTrigger && (enemy.state === "stagger" || enemy.poise <= enemy.maxPoise * 0.5)) {
      multiplier *= resolveTriggerInsightParams(staggerTrigger).staggerDamageMultiplier;
    }

    const comboTrigger = this.getTrigger("onConsecutiveHit");
    if (comboTrigger && source === "weapon") {
      const memory = this.enemyHitMemory.get(enemy);
      const params = resolveTriggerInsightParams(comboTrigger);
      if (memory && this.time.now - memory.lastAtMs <= 2200 && memory.count >= params.comboRequiredHits) {
        multiplier *= 2;
        this.enemyHitMemory.set(enemy, { count: 0, lastAtMs: this.time.now });
        this.pendingCriticalEnemies.add(enemy);
      }
    }

    const skillEchoTrigger = this.getTrigger("onSkillCast");
    if (skillEchoTrigger && source === "skill" && this.time.now < this.inkEchoUntil) {
      multiplier *= 1 + resolveTriggerInsightParams(skillEchoTrigger).skillEchoDamageRatio;
    }

    if (
      this.nightlordMechanicState.mechanicId === "bloodSacrifice" &&
      this.nightlordMechanicState.active &&
      enemy.isBoss &&
      this.bloodSacrificeAdds.size > 0
    ) {
      const nightlord = this.waveMgr.getNightlordHudState();
      const params = { ...getNightlordMechanic(nightlord.id).params };
      multiplier *= 1 - (params.sacrificeDamageReduction ?? 0.65);
    }

    return Math.max(0.1, multiplier);
  }

  private getIntegratedPoiseDamageMultiplier(enemy: Enemy, _source: CombatDamageSource): number {
    let multiplier = 1;
    const parryReward = getChainReward(this.chainState, "perfectParry");
    const dodgeReward = getChainReward(this.chainState, "perfectDodge");
    if (parryReward.tier === "iron") multiplier += 0.1;
    if (parryReward.tier === "steel") multiplier += 0.2;
    if (parryReward.tier === "diamond") multiplier += 0.35;
    if (dodgeReward.tier === "iron") multiplier += 0.1;
    if (dodgeReward.tier === "steel") multiplier += 0.2;
    if (dodgeReward.tier === "diamond") multiplier += 0.35;
    if (
      this.nightlordMechanicState.mechanicId === "bloodSacrifice" &&
      !this.nightlordMechanicState.active &&
      enemy.isBoss &&
      enemy.bossPunishUntil > this.time.now
    ) {
      multiplier *= 1.5;
    }
    return multiplier;
  }

  private getIntegratedParryWindowMs(): number {
    const trigger = this.getTrigger("onCounterWindow");
    const triggerBonus = trigger ? resolveTriggerInsightParams(trigger).counterWindowBonusMs : 0;
    return GuardConfig.parryWindowMs + getClutchBonuses(this.clutchState).parryWindowBonusMs + triggerBonus;
  }

  private shouldSpendGuardPoise(_enemy: Enemy, _bossSpecial: BossSpecialMoveRuntime | null): boolean {
    const trigger = this.getTrigger("onLowHealthBlock");
    if (!trigger) return true;
    const params = resolveTriggerInsightParams(trigger);
    const healthRatio = this.player.maxHealth > 0 ? this.player.health / this.player.maxHealth : 1;
    if (healthRatio <= params.lowHealthThreshold) {
      this.vfx.showCounterText(this.player.body.x, this.player.body.y, trigger.label);
      return false;
    }
    return true;
  }

  private tryChargeUltimateByEnemyCross(
    origin: { x: number; y: number },
    direction: Phaser.Math.Vector2,
    distance: number,
  ) {
    if (this.ultimateConfig?.sectId !== "cloudStep") return;
    const end = { x: origin.x + direction.x * distance, y: origin.y + direction.y * distance };
    const segmentDx = end.x - origin.x;
    const segmentDy = end.y - origin.y;
    const segmentLenSq = segmentDx * segmentDx + segmentDy * segmentDy;
    if (segmentLenSq <= 0) return;
    for (const enemy of this.enemies) {
      if (enemy.state === "dead") continue;
      const t = Phaser.Math.Clamp(
        ((enemy.body.x - origin.x) * segmentDx + (enemy.body.y - origin.y) * segmentDy) / segmentLenSq,
        0,
        1,
      );
      const crossed = { x: origin.x + segmentDx * t, y: origin.y + segmentDy * t };
      const crossDistance = Phaser.Math.Distance.Between(crossed.x, crossed.y, enemy.body.x, enemy.body.y);
      if (crossDistance <= 46) {
        this.addUltimateCharge("穿身充能");
        return;
      }
    }
  }

  private addUltimateChargeForSect(sectId: UltimateConfig["sectId"], label: string) {
    if (this.ultimateConfig?.sectId === sectId) this.addUltimateCharge(label);
  }

  private addUltimateCharge(label: string) {
    if (!this.ultimateConfig) return;
    if (isUltimateOnCooldown(this.ultimateState, this.time.now)) return;
    const before = this.ultimateState.currentCharge;
    this.ultimateState = addUltimateCharge(this.ultimateState);
    if (this.ultimateState.currentCharge !== before || this.ultimateState.isReady) {
      this.vfx.showStatusText(this.player.body.x, this.player.body.y - 54, label, "#f3dfab");
      if (this.ultimateState.isReady) this.vfx.showCounterText(this.player.body.x, this.player.body.y, "绝学已成");
      this.hudDirty = true;
    }
  }

  private tryCastUltimate(time: number) {
    this.syncUltimateForSect();
    const config = this.ultimateConfig;
    if (!config) return;
    if (isUltimateOnCooldown(this.ultimateState, time)) {
      this.message = "绝学调息中";
      this.hudDirty = true;
      return;
    }
    if (!this.ultimateState.isReady) {
      this.message = `${config.label}: ${this.ultimateState.currentCharge}/${this.ultimateState.maxCharge}`;
      this.hudDirty = true;
      return;
    }

    this.ultimateState = consumeUltimate(this.ultimateState, time);
    this.runCombatStats.ultimateUses += 1;
    this.addHighlight("ultimateUsed", config.label, `释放绝学「${config.label}」。`);
    this.setCombatMomentCue(
      createCombatMomentCue({
        kind: "ultimate",
        label: config.label,
        detail: "绝学已经进场，这一轮爆发应该被记住",
      }),
    );
    this.recordCoopAction("ultimateNearby");
    this.showUltimatePresentation(config);
    this.executeUltimate(config, time);
    this.hudDirty = true;
  }

  private showUltimatePresentation(config: UltimateConfig) {
    this.showCombatJuice("ultimate", this.player.body.x, this.player.body.y, {
      label: config.label,
      detail: "这一轮爆发会被写进结算",
    });
    this.cameras.main.flash(360, 14, 12, 10, false);
    this.cameras.main.shake(180, 0.0035);
    this.vfx.showUltimateEffect(config.id, this.player.body.x, this.player.body.y, this.player.facing, config.label);
    this.showSkillPulse(this.player.body.x, this.player.body.y, 0x11100e, config.effects.radius, 520);
    audio.play(this.getUltimateFallbackSound(config), this.soundAt(this.player.body.x, 0.95));
    this.triggerTimeSlow(420, 0.3);
  }

  private getUltimateFallbackSound(config: UltimateConfig): SoundId {
    switch (config.id) {
      case "tenThousandSwords":
        return "ultimate-tenThousandSwords";
      case "vajraShatter":
      case "diamondShatter":
        return "ultimate-diamondShatter";
      case "dragonSevenStars":
      case "dragonPierce":
        return "ultimate-dragonPierce";
      case "skyNet":
      case "skyNetTrap":
        return "ultimate-skyNetTrap";
      case "tenThousandVenoms":
      case "venomBurst":
        return "ultimate-venomBurst";
      case "universalCompassion":
      case "mercifulLight":
        return "ultimate-mercifulLight";
      default:
        return "ultimate-tenThousandSwords";
    }
  }

  private executeUltimate(config: UltimateConfig, time: number) {
    const baseDamage = Math.max(12, Math.round(38 * config.effects.damageMultiplier));
    const facing = this.player.facing;

    // 记录绝学释放高光时刻
    this.recordHighlight("ultimateUsed", time);

    // 播放绝学屏幕特效
    showScreenEffect(this, "flash", {
      color: 0xffd700,
      duration: 800,
      intensity: 0.8,
    });

    if (config.effects.invincibleMs) {
      this.player.invulnerableUntil = Math.max(this.player.invulnerableUntil, time + config.effects.invincibleMs);
    }

    switch (config.id) {
      case "tenThousandSwords": {
        for (let i = 0; i < 7; i++) {
          const offset = (i - 3) * 0.18;
          this.time.delayedCall(i * 70, () => {
            const strikeFacing = facing + offset;
            this.vfx.showSlash(this.player.body.x, this.player.body.y, strikeFacing, 1.25, 0xe6dcc2);
            this.resolveSkillHitFromPoint(
              {
                range: config.effects.radius,
                arc: 26,
                damage: baseDamage,
                poiseDamage: 26,
                knockback: 120,
                duration: 80,
              },
              { x: this.player.body.x, y: this.player.body.y },
              strikeFacing,
            );
          });
        }
        break;
      }
      case "vajraShatter":
      case "diamondShatter": {
        this.player.ironWallUntil = Math.max(this.player.ironWallUntil, time + config.effects.durationMs);
        this.resolveSkillHitFromPoint(
          {
            range: config.effects.radius,
            arc: 360,
            damage: baseDamage,
            poiseDamage: 90,
            knockback: config.effects.knockbackDistance ?? 140,
            duration: 240,
          },
          { x: this.player.body.x, y: this.player.body.y },
          0,
          { staggerMs: 620 },
        );
        break;
      }
      case "dragonSevenStars":
      case "dragonPierce": {
        const origin = { x: this.player.body.x, y: this.player.body.y };
        this.resolveSkillHitFromPoint(
          { range: 620, arc: 24, damage: baseDamage, poiseDamage: 48, knockback: 150, duration: 160 },
          origin,
          facing,
          { staggerMs: 220 },
        );
        this.time.delayedCall(180, () => {
          this.player.body.setPosition(
            Phaser.Math.Clamp(origin.x + Math.cos(facing) * 140, this.arena.left, this.arena.right),
            Phaser.Math.Clamp(origin.y + Math.sin(facing) * 140, this.arena.top, this.arena.bottom),
          );
          this.vfx.addAfterImage(this.player.body.x, this.player.body.y, facing);
        });
        break;
      }
      case "skyNet":
      case "skyNetTrap": {
        for (const enemy of this.enemies) {
          if (enemy.state === "dead") continue;
          enemy.nextAttackAt = Math.max(enemy.nextAttackAt, time + (config.effects.slowDurationMs ?? 3000));
          this.markEnemyWithGu(enemy, 5200);
          const angle = Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, enemy.body.x, enemy.body.y);
          this.combat.damageEnemy(enemy, Math.max(8, baseDamage), 24, 45, angle, "ultimate");
        }
        this.addUltimateChargeForSect("fiveVenom", "机关施毒");
        break;
      }
      case "tenThousandVenoms":
      case "venomBurst": {
        const marked = this.getActiveGuMarkedEnemies(Number.POSITIVE_INFINITY);
        const targets = marked.length > 0 ? marked : this.enemies.filter((enemy) => enemy.state !== "dead");
        for (const enemy of targets) {
          const angle = Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, enemy.body.x, enemy.body.y);
          const markBonus = this.guMarks.has(enemy) ? 1.8 : 1;
          this.combat.damageEnemy(enemy, Math.round(baseDamage * markBonus), 34, 70, angle, "ultimate");
          this.guMarks.delete(enemy);
        }
        break;
      }
      case "universalCompassion":
      case "mercifulLight": {
        this.healPlayer(Math.round(this.player.maxHealth * (config.effects.healRatio ?? 0.5)), "慈航");
        this.player.poise = Math.min(this.player.maxPoise, this.player.poise + Math.round(this.player.maxPoise * 0.35));
        this.player.invulnerableUntil = Math.max(
          this.player.invulnerableUntil,
          time + (config.effects.invincibleMs ?? 600),
        );
        for (const enemy of this.enemies) {
          if (enemy.state === "dead") continue;
          const distance = Phaser.Math.Distance.Between(
            this.player.body.x,
            this.player.body.y,
            enemy.body.x,
            enemy.body.y,
          );
          if (distance <= config.effects.radius) enemy.nextAttackAt = Math.max(enemy.nextAttackAt, time + 700);
        }
        break;
      }
    }
  }

  private triggerTimeSlow(durationMs: number, scale: number) {
    const previousScale = this.time.timeScale;
    this.time.timeScale = Math.min(this.time.timeScale, scale);
    this.time.delayedCall(durationMs, () => {
      this.time.timeScale = previousScale;
    });
  }

  private recordCoopAction(action: CoopAction) {
    if (!this.isNetworkPlaytestMode()) return;
    this.coopState = recordCoopEvent(this.coopState, action, "local", "ally", this.time.now);
  }

  private addHighlight(type: HighlightMoment["type"], label: string, description: string) {
    if (this.highlightMoments.some((moment) => moment.type === type && moment.label === label)) return;
    if (this.highlightMoments.length >= 8) return;
    this.highlightMoments.push(createHighlightMoment(type, label, description));
  }

  private getActiveBoss(): Enemy | null {
    return this.enemies.find((enemy) => enemy.isBoss && enemy.state !== "dead") ?? null;
  }

  private categorizeDeathCause(deathReason: string): "nightlord" | "boss" | "elite" | "enemy" | "circle" | "unknown" {
    const lower = deathReason.toLowerCase();
    if (lower.includes("夜枭") || lower.includes("夜主") || lower.includes("将军") || lower.includes("住持")) {
      return "nightlord";
    }
    if (lower.includes("boss") || lower.includes("首领")) {
      return "boss";
    }
    if (lower.includes("精英") || lower.includes("elite")) {
      return "elite";
    }
    if (lower.includes("圈") || lower.includes("circle") || lower.includes("毒圈")) {
      return "circle";
    }
    if (lower.includes("敌人") || lower.includes("enemy")) {
      return "enemy";
    }
    return "unknown";
  }

  private updateEnemies(time: number, delta: number) {
    const battlefield = this.getActiveNightlordBattlefieldRuntime();

    for (const enemy of this.enemies) {
      if (enemy.state === "dead") continue;
      const dx = this.player.body.x - enemy.body.x;
      const dy = this.player.body.y - enemy.body.y;
      const dist = Math.hypot(dx, dy);
      const cfg = EnemyConfigs[enemy.kind];
      const effectiveAttackRange = enemy.isBoss
        ? cfg.attackRange
        : cfg.attackRange * getEnemyAttackRangeMultiplier(enemy.kind);
      enemy.setFacing(Math.atan2(dy, dx));
      enemy.updateOverheadUi();

      if (enemy.state === "stagger") {
        enemy.setVelocity(0, 0);
        if (time >= enemy.stateUntil) enemy.state = "chase";
        continue;
      }

      if (enemy.state === "retreat") {
        const retreatAngle = enemy.facing + Math.PI;
        enemy.setVelocity(
          Math.cos(retreatAngle) * EnemyConfigs[enemy.kind].speed * 1.2,
          Math.sin(retreatAngle) * EnemyConfigs[enemy.kind].speed * 1.2,
        );
        if (time >= enemy.retreatUntil) enemy.state = "chase";
        continue;
      }

      enemy.poise = getEnemyPoiseAfterRegen(enemy.poise, enemy.maxPoise, delta);

      // Boss 多阶段 AI
      if (enemy.isBoss) {
        const nextBossPhase = this.waveMgr.getBossPhase(enemy.health, enemy.maxHealth);
        if (nextBossPhase !== enemy.bossPhase) {
          enemy.bossPhase = nextBossPhase;
          this.showBossPhaseCue(enemy);
        } else {
          enemy.bossPhase = nextBossPhase;
        }
        const bossRuntime = this.waveMgr.getBossPhaseRuntime(enemy.bossPhase);
        const summonKinds = enemy.bossSummonedPhases.has(enemy.bossPhase) ? [] : bossRuntime.summonKinds;
        if (summonKinds.length > 0) {
          enemy.bossSummoned = true;
          enemy.bossSummonedPhases.add(enemy.bossPhase);
          this.spawnBossPhaseAdds(enemy, summonKinds);
        }
        if (bossRuntime.alphaPulse) {
          if (Math.sin(time * 0.01) > 0) {
            enemy.body.setAlpha(0.7);
          } else {
            enemy.body.setAlpha(1);
          }
        }
      }

      // 刺客隐身
      const assassinAlpha = getAssassinAlpha(enemy.kind, enemy.state, dist, effectiveAttackRange);
      if (assassinAlpha !== null) {
        enemy.alphaBase = assassinAlpha;
        enemy.body.setAlpha(assassinAlpha);
      }

      if (enemy.state === "chase") {
        enemy.warning.setVisible(false);

        if (shouldArcherRetreat(enemy.kind, dist, effectiveAttackRange)) {
          enemy.state = "retreat";
          enemy.retreatUntil = time + Math.max(360, getEnemyPostStrikeRetreatMs(enemy.kind));
          continue;
        }

        if (enemy.isBoss && time >= enemy.nextAttackAt && this.tryStartBossSpecialMove(enemy, time, dist)) {
          continue;
        }

        if (!enemy.isBoss && this.tryStartEnemyFamilySpecial(enemy, time, dist, effectiveAttackRange)) {
          continue;
        }

        if (dist > effectiveAttackRange || time < enemy.nextAttackAt) {
          const moveAngle = getEnemyChaseMoveAngle({
            kind: enemy.kind,
            facing: enemy.facing,
            distance: dist,
            attackRange: effectiveAttackRange,
            isFlanking: enemy.isFlanking,
            flankAngle: enemy.flankAngle,
          });
          const spread = Math.sin(time * 0.0013 + enemy.body.x) * 0.55;
          const chaseMultiplier = enemy.isBoss
            ? this.waveMgr.getBossPhaseRuntime(enemy.bossPhase).chaseSpeedMultiplier *
              (battlefield?.bossChaseSpeedMultiplier ?? 1)
            : (battlefield?.addChaseSpeedMultiplier ?? 1) * getEnemyChaseSpeedMultiplier(enemy.kind);
          enemy.setVelocity(
            Math.cos(moveAngle + spread) * cfg.speed * chaseMultiplier,
            Math.sin(moveAngle + spread) * cfg.speed * chaseMultiplier,
          );
        } else {
          // raider 假动作
          if (shouldRaiderFeint(enemy.kind, Math.random(), enemy.feintChance)) {
            enemy.state = "windup";
            enemy.stateUntil = time + 200;
            enemy.hasHit = false;
            enemy.setVelocity(0, 0);
            this.showEnemyWindupFeedback(enemy, 200, 0.5, 1, 0.7);
            this.time.delayedCall(200, () => {
              if (enemy.state === "windup") {
                enemy.state = "chase";
                enemy.warning.setVisible(false);
                enemy.nextAttackAt = Math.max(0, time + this.getEnemyAttackDelay(enemy, 300, 600));
              }
            });
            continue;
          }

          if (enemy.isBoss) {
            const bossRuntime = this.waveMgr.getBossPhaseRuntime(enemy.bossPhase);
            if (Math.random() < bossRuntime.repositionChance) {
              const side = Math.random() > 0.5 ? 1 : -1;
              const shiftAngle = enemy.facing + side * Math.PI * 0.58;
              const shiftDistance = 82;
              enemy.state = "recover";
              enemy.stateUntil = time + 180;
              enemy.nextAttackAt = Math.max(0, time + 260);
              enemy.body.setPosition(
                Phaser.Math.Clamp(
                  enemy.body.x + Math.cos(shiftAngle) * shiftDistance,
                  ArenaConfig.x,
                  ArenaConfig.x + ArenaConfig.width,
                ),
                Phaser.Math.Clamp(
                  enemy.body.y + Math.sin(shiftAngle) * shiftDistance,
                  ArenaConfig.y,
                  ArenaConfig.y + ArenaConfig.height,
                ),
              );
              enemy.setVelocity(0, 0);
              this.vfx.showStatusText(enemy.body.x, enemy.body.y - 46, "SHIFT", "#d8bd83");
              continue;
            }
          }

          // Boss 冲击波
          if (enemy.isBoss && Math.random() < this.waveMgr.getBossPhaseRuntime(enemy.bossPhase).shockwaveChance) {
            const bossRuntime = this.waveMgr.getBossPhaseRuntime(enemy.bossPhase);
            const windupMs = Math.round(cfg.windupMs * 0.8 * bossRuntime.windupMultiplier);
            enemy.state = "windup";
            enemy.stateUntil = time + windupMs;
            enemy.hasHit = false;
            enemy.setVelocity(0, 0);
            this.showEnemyWindupFeedback(enemy, windupMs, 0.72, 3, 0.9);
            enemy.bossRageUntil = time + windupMs + bossRuntime.rageDurationMs;
            continue;
          }

          const windupMs = enemy.isBoss
            ? Math.round(cfg.windupMs * this.waveMgr.getBossPhaseRuntime(enemy.bossPhase).windupMultiplier)
            : Math.round(cfg.windupMs * getEnemyWindupMultiplier(enemy.kind));
          enemy.state = "windup";
          enemy.stateUntil = time + windupMs;
          enemy.hasHit = false;
          enemy.setVelocity(0, 0);
          this.showEnemyWindupFeedback(enemy, windupMs, 0.52, 2, 0.75);
        }
      } else if (enemy.state === "windup") {
        enemy.setVelocity(0, 0);
        if (time >= enemy.stateUntil) {
          enemy.state = "strike";
          enemy.stateUntil = time + 160;
          enemy.warning.setVisible(false);
          const attackVfxScale = this.getEnemyAttackVfxScale(enemy);
          enemy.playAttackPose(enemy.isBoss ? 1.15 : 1);
          this.vfx.showEnemyStrikeCue(enemy, attackVfxScale, this.getEnemyTelegraphCue(enemy));
          this.vfx.showEnemyAttackEffect(enemy.kind, enemy.body.x, enemy.body.y, enemy.facing, attackVfxScale);
          this.player.parryWindowUntil = time + GuardConfig.parryWindowMs;
          if (enemy.isBoss) this.cameras.main.shake(70, 0.0025);
          if (isStrikeRetreatEnemy(enemy.kind)) {
            enemy.body.setAlpha(1);
            enemy.alphaBase = 1;
          }
        }
      } else if (enemy.state === "strike") {
        const bossSpecial = getBossSpecialMoveById(enemy.bossSpecialMove);
        const strikeMultiplier = enemy.isBoss
          ? this.waveMgr.getBossPhaseRuntime(enemy.bossPhase).strikeSpeedMultiplier *
            (bossSpecial?.strikeSpeedMultiplier ?? 1) *
            (battlefield?.bossStrikeSpeedMultiplier ?? 1)
          : getEnemyStrikeSpeedMultiplier(enemy.kind);
        enemy.setVelocity(
          Math.cos(enemy.facing) * cfg.strikeSpeed * strikeMultiplier,
          Math.sin(enemy.facing) * cfg.strikeSpeed * strikeMultiplier,
        );
        if (!enemy.hasHit) this.combat.resolveEnemyHit(enemy);
        if (time >= enemy.stateUntil) {
          const recoverMs = Math.round(cfg.recoverMs * (bossSpecial?.recoverMultiplier ?? 1));
          enemy.state = "recover";
          enemy.stateUntil = time + recoverMs;
          enemy.nextAttackAt =
            time +
            (bossSpecial
              ? this.getEnemyAttackDelay(enemy, bossSpecial.nextAttackDelayMinMs, bossSpecial.nextAttackDelayMaxMs)
              : this.getEnemyAttackDelay(enemy, 620, 1400));
          if (bossSpecial) this.openBossPunishWindow(enemy, bossSpecial, time, recoverMs);
          enemy.bossSpecialMove = null;
          if (enemy.kind === "raider" && enemy.hasHit) {
            enemy.state = "retreat";
            enemy.retreatUntil = time + 250;
          }
          if (isStrikeRetreatEnemy(enemy.kind)) {
            enemy.state = "retreat";
            enemy.retreatUntil = time + Math.max(280, getEnemyPostStrikeRetreatMs(enemy.kind));
          }
        }
      } else if (enemy.state === "recover") {
        enemy.setVelocity(0, 0);
        if (time >= enemy.stateUntil) {
          enemy.state = "chase";
          if (enemy.bossPunishUntil <= time) {
            enemy.bossPunishUntil = 0;
            enemy.bossPunishDamageMultiplier = 1;
            enemy.bossPunishPoiseMultiplier = 1;
          }
        }
      }
    }
  }

  private tryStartEnemyFamilySpecial(enemy: Enemy, time: number, distance: number, attackRange: number): boolean {
    if (enemy.isBoss || time < enemy.nextFamilySpecialAt) return false;

    const summonPlan = getEnemySummonPlan(enemy.kind);
    if (
      summonPlan &&
      enemy.familySummonBursts < summonPlan.maxBursts &&
      distance <= Math.max(attackRange * 1.65, 210)
    ) {
      enemy.nextFamilySpecialAt = time + summonPlan.cooldownMs;
      enemy.familySummonBursts += 1;
      enemy.familySpecialUntil = time + 1000;
      enemy.familySpecialLabel = "SUM";
      enemy.state = "recover";
      enemy.stateUntil = time + 520;
      enemy.nextAttackAt = time + Math.max(900, Math.round(summonPlan.cooldownMs * 0.28));
      enemy.setVelocity(0, 0);
      this.showEnemyFamilySpecialCue(enemy, summonPlan.label, 0x9bcf52, Math.max(170, attackRange));
      this.time.delayedCall(260, () => this.spawnEnemySummonBurst(enemy, summonPlan));
      return true;
    }

    const rallyPlan = getEnemyRallyPlan(enemy.kind);
    if (rallyPlan && distance <= Math.max(attackRange * 1.85, rallyPlan.radius * 0.72)) {
      const rallied = this.applyEnemyRally(enemy, rallyPlan, time);
      if (rallied > 0) {
        enemy.nextFamilySpecialAt = time + rallyPlan.cooldownMs;
        enemy.familySpecialUntil = time + 1000;
        enemy.familySpecialLabel = "RALLY";
        enemy.state = "recover";
        enemy.stateUntil = time + 480;
        enemy.nextAttackAt = time + Math.max(820, Math.round(rallyPlan.cooldownMs * 0.24));
        enemy.setVelocity(0, 0);
        this.showEnemyFamilySpecialCue(enemy, rallyPlan.label, 0xf0a66a, rallyPlan.radius);
        return true;
      }
    }

    return false;
  }

  private spawnEnemySummonBurst(source: Enemy, plan: NonNullable<ReturnType<typeof getEnemySummonPlan>>): number {
    if (source.state === "dead" || source.health <= 0) return 0;

    const centerOffset = (plan.count - 1) / 2;
    for (let index = 0; index < plan.count; index++) {
      const kind = plan.kinds[index % plan.kinds.length];
      const spawnAngle = source.facing + Math.PI + (index - centerOffset) * 0.74;
      const spawnDistance = 78 + index * 12;
      const x = Phaser.Math.Clamp(
        source.body.x + Math.cos(spawnAngle) * spawnDistance,
        ArenaConfig.x + 48,
        ArenaConfig.x + ArenaConfig.width - 48,
      );
      const y = Phaser.Math.Clamp(
        source.body.y + Math.sin(spawnAngle) * spawnDistance,
        ArenaConfig.y + 48,
        ArenaConfig.y + ArenaConfig.height - 48,
      );
      const add = this.spawnIntegratedEnemy(kind, x, y, {
        scaleMultiplier: 0.92,
        statusLabel: "SUM",
        nextAttackMinMs: 480,
        nextAttackMaxMs: 900,
      });
      add.familySpecialUntil = this.time.now + 1200;
      add.familySpecialLabel = "SUM";
      this.vfx.showStatusText(add.body.x, add.body.y - 28, "SUM", "#9bcf52");
    }
    this.vfx.showStatusText(source.body.x, source.body.y - 68, `${plan.label} +${plan.count}`, "#9bcf52");
    this.hudDirty = true;
    return plan.count;
  }

  private applyEnemyRally(
    source: Enemy,
    plan: NonNullable<ReturnType<typeof getEnemyRallyPlan>>,
    time: number,
  ): number {
    const allies = this.enemies
      .filter((target) => target !== source && target.state !== "dead" && !target.isBoss)
      .filter(
        (target) =>
          Phaser.Math.Distance.Between(source.body.x, source.body.y, target.body.x, target.body.y) <= plan.radius,
      )
      .slice(0, 6);

    for (const ally of allies) {
      ally.nextAttackAt = Math.max(time + 140, ally.nextAttackAt - plan.attackDelayReductionMs);
      ally.poise = Math.min(ally.maxPoise, ally.poise + plan.poiseRestore);
      ally.familySpecialUntil = time + 1200;
      ally.familySpecialLabel = "RALLY";
      ally.updateOverheadUi();
      this.vfx.showStatusText(ally.body.x, ally.body.y - 38, "RALLY", "#f0a66a");
    }

    if (allies.length > 0) {
      this.vfx.showStatusText(source.body.x, source.body.y - 72, `${plan.label} x${allies.length}`, "#f0a66a");
      this.hudDirty = true;
    }
    return allies.length;
  }

  private showEnemyFamilySpecialCue(enemy: Enemy, label: string, color: number, radius: number) {
    const ring = this.add
      .circle(enemy.body.x, enemy.body.y, Math.max(42, radius * 0.32), color, 0.12)
      .setStrokeStyle(3, color, 0.62)
      .setDepth(43)
      .setBlendMode(Phaser.BlendModes.ADD);
    const labelText = this.add
      .text(enemy.body.x, enemy.body.y - 70, label, {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "12px",
        color: "#f7ead8",
        stroke: "#17110f",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(84);

    this.tweens.add({
      targets: ring,
      radius: Math.max(72, radius),
      alpha: 0,
      duration: 520,
      onComplete: () => ring.destroy(),
    });
    this.tweens.add({
      targets: labelText,
      y: labelText.y - 12,
      alpha: 0,
      duration: 620,
      onComplete: () => labelText.destroy(),
    });
  }

  private tryStartBossSpecialMove(enemy: Enemy, time: number, distance: number, forceSpecial = false): boolean {
    const cfg = EnemyConfigs[enemy.kind];
    const bossRuntime = this.waveMgr.getBossPhaseRuntime(enemy.bossPhase);
    const routePressure = this.waveMgr.getNightlordRoutePressureRuntime();
    const battlefield = this.getActiveNightlordBattlefieldRuntime();
    const specialCooldownMultiplier =
      (battlefield?.effectiveSpecialCooldownMultiplier ?? routePressure.specialCooldownMultiplier) *
      bossRuntime.specialCooldownMultiplier;
    const special = forceSpecial
      ? getBossSpecialMoveForKind(enemy.kind)
      : getBossSpecialMoveDecision({
          kind: enemy.kind,
          isBoss: enemy.isBoss,
          bossPhase: enemy.bossPhase,
          distance,
          attackRange: cfg.attackRange,
          now: time,
          nextSpecialAt: enemy.nextBossSpecialAt,
          randomValue: Math.random(),
        });

    if (!special) {
      const candidate = getBossSpecialMoveForKind(enemy.kind);
      if (
        candidate &&
        time >= enemy.nextBossSpecialAt &&
        isBossSpecialMoveInDistance(candidate, distance, cfg.attackRange)
      ) {
        enemy.nextBossSpecialAt = time + Math.round(260 * specialCooldownMultiplier);
      }
      return false;
    }

    enemy.bossSpecialMove = special.id;
    enemy.bossPunishUntil = 0;
    enemy.bossPunishDamageMultiplier = 1;
    enemy.bossPunishPoiseMultiplier = 1;
    enemy.bossCounterRewardUntil = 0;
    enemy.bossCounterRewardMethod = null;
    enemy.bossCounterRewardLabel = "";
    this.clearBossComboFollowupState(enemy);
    enemy.nextBossSpecialAt = time + Math.max(0, Math.round(special.cooldownMs * specialCooldownMultiplier));
    this.recordNightlordSpecialCast(enemy, special);
    this.showBossSpecialStartCue(enemy, special);

    const windupMs = Math.max(180, Math.round(cfg.windupMs * special.windupMultiplier * bossRuntime.windupMultiplier));
    enemy.state = "windup";
    enemy.stateUntil = time + windupMs;
    enemy.hasHit = false;
    enemy.setVelocity(0, 0);
    enemy.bossRageUntil = special.rageDurationMs > 0 ? time + windupMs + special.rageDurationMs : 0;
    this.showEnemyWindupFeedback(
      enemy,
      windupMs,
      special.warningAlpha,
      special.warningRepeat,
      special.windupVolume,
      special.telegraphScaleMultiplier,
    );
    this.showBossSpecialTelegraph(enemy, special, windupMs);
    return true;
  }

  private showBossSpecialStartCue(enemy: Enemy, special: BossSpecialMoveRuntime) {
    const counterHint = this.formatBossSpecialCounterHint(special);
    const label = `${this.waveMgr.getNightlordHudState().label}: ${special.label} / ${counterHint}`;
    this.message = label;
    this.showCombatJuice("bossSpecial", enemy.body.x, enemy.body.y, {
      label: special.label,
      detail: counterHint,
    });
    this.setCombatMomentCue(
      createCombatMomentCue({
        kind: "bossSpecial",
        label: special.label,
        detail: counterHint,
      }),
    );
    this.hudDirty = true;
    this.time.delayedCall(1400, () => {
      if (this.message === label) {
        this.message = "";
        this.hudDirty = true;
      }
    });

    switch (special.id) {
      case "inkShadowStep":
        this.repositionInkBladeNightlord(enemy);
        audio.play("skill-shadow-step", this.soundAt(enemy.body.x, 0.7));
        break;
      case "bloodMoonCleave":
        this.showSkillPulse(enemy.body.x, enemy.body.y, 0xb94a3d, 156, 420);
        this.cameras.main.shake(120, 0.003);
        audio.play("skill-iron-wall", this.soundAt(enemy.body.x, 0.68));
        break;
      case "templePalmSeal":
        this.showSkillPulse(enemy.body.x, enemy.body.y, 0xd8bd83, 138, 380);
        this.vfx.showSkillEffect("shockPalm", enemy.body.x, enemy.body.y, enemy.facing, 1.18);
        audio.play("skill-ink-burst", this.soundAt(enemy.body.x, 0.56));
        this.maybeSpawnEmptyTempleSealAdd(enemy);
        break;
    }

    this.vfx.showStatusText(enemy.body.x, enemy.body.y - 48, special.label, "#f3dfab");
    this.vfx.showStatusText(enemy.body.x, enemy.body.y - 78, counterHint, "#d8bd83");
  }

  private showBossSpecialTelegraph(enemy: Enemy, special: BossSpecialMoveRuntime, durationMs: number) {
    const cfg = EnemyConfigs[enemy.kind];
    const color = this.getBossSpecialColor(special);
    const range = cfg.attackRange * special.hitRangeMultiplier;
    const graphics = this.add.graphics().setDepth(32);

    graphics.fillStyle(color, 0.06);
    graphics.lineStyle(4, color, 0.55);
    if (special.id === "inkShadowStep") {
      const tipX = enemy.body.x + Math.cos(enemy.facing) * range;
      const tipY = enemy.body.y + Math.sin(enemy.facing) * range;
      const sideX = Math.cos(enemy.facing + Math.PI / 2);
      const sideY = Math.sin(enemy.facing + Math.PI / 2);
      graphics.lineStyle(8, color, 0.36);
      graphics.lineBetween(enemy.body.x, enemy.body.y, tipX, tipY);
      graphics.lineStyle(2, color, 0.42);
      graphics.lineBetween(enemy.body.x + sideX * 26, enemy.body.y + sideY * 26, tipX + sideX * 10, tipY + sideY * 10);
      graphics.lineBetween(enemy.body.x - sideX * 26, enemy.body.y - sideY * 26, tipX - sideX * 10, tipY - sideY * 10);
      graphics.lineStyle(3, color, 0.58);
      graphics.strokeCircle(tipX, tipY, 44);
      graphics.fillCircle(tipX, tipY, 16);
    } else {
      graphics.fillCircle(enemy.body.x, enemy.body.y, range);
      graphics.strokeCircle(enemy.body.x, enemy.body.y, range);
      graphics.lineStyle(2, color, 0.4);
      graphics.strokeCircle(enemy.body.x, enemy.body.y, range * 0.62);
      if (special.id === "bloodMoonCleave") {
        graphics.lineStyle(5, color, 0.34);
        for (let index = 0; index < 8; index++) {
          const angle = enemy.facing + (index * Math.PI * 2) / 8;
          graphics.lineBetween(
            enemy.body.x + Math.cos(angle) * range * 0.28,
            enemy.body.y + Math.sin(angle) * range * 0.28,
            enemy.body.x + Math.cos(angle) * range,
            enemy.body.y + Math.sin(angle) * range,
          );
        }
        graphics.lineStyle(8, color, 0.22);
        graphics.strokeCircle(enemy.body.x, enemy.body.y, range * 0.92);
      } else if (special.id === "templePalmSeal") {
        const sealRadius = Math.max(62, range * 0.38);
        graphics.lineStyle(4, color, 0.42);
        graphics.strokeCircle(this.player.body.x, this.player.body.y, sealRadius);
        graphics.lineStyle(2, color, 0.34);
        graphics.lineBetween(
          this.player.body.x - sealRadius * 0.74,
          this.player.body.y,
          this.player.body.x + sealRadius * 0.74,
          this.player.body.y,
        );
        graphics.lineBetween(
          this.player.body.x,
          this.player.body.y - sealRadius * 0.56,
          this.player.body.x,
          this.player.body.y + sealRadius * 0.56,
        );
        graphics.lineStyle(3, color, 0.28);
        graphics.lineBetween(enemy.body.x, enemy.body.y, this.player.body.x, this.player.body.y);
      }
    }

    this.tweens.add({
      targets: graphics,
      alpha: 0,
      duration: Math.max(160, durationMs),
      onComplete: () => graphics.destroy(),
    });
  }

  private openBossPunishWindow(enemy: Enemy, special: BossSpecialMoveRuntime, time: number, recoverMs: number) {
    const counterReward =
      enemy.bossCounterRewardMethod && enemy.bossCounterRewardUntil > time
        ? getBossSpecialCounterReward(special, enemy.bossCounterRewardMethod)
        : null;
    const routePressure = this.waveMgr.getNightlordRoutePressureRuntime();
    const counterplay = this.getNightlordCounterplayTuning(enemy, special);
    const counterBonusPunishMs = counterReward ? counterReward.bonusPunishMs + counterplay.counterBonusPunishMs : 0;
    const durationMs = Math.max(
      180,
      Math.round(
        (Math.max(recoverMs, special.punishWindowMs) + counterBonusPunishMs) *
          routePressure.punishWindowMultiplier *
          counterplay.punishWindowMultiplier,
      ),
    );
    const damageMultiplier = roundBossMultiplier(
      special.punishDamageMultiplier +
        (counterReward?.damageMultiplierBonus ?? 0) +
        (counterReward ? counterplay.counterDamageMultiplierBonus : 0),
    );
    const poiseMultiplier = roundBossMultiplier(
      special.punishPoiseMultiplier +
        (counterReward?.poiseMultiplierBonus ?? 0) +
        (counterReward ? counterplay.counterPoiseMultiplierBonus : 0),
    );
    const label = this.formatBossPunishWindowLabel(
      damageMultiplier,
      poiseMultiplier,
      this.formatCounterRewardLabel(counterReward?.label, counterReward ? counterplay.labels : []),
    );
    enemy.bossPunishUntil = time + durationMs;
    enemy.bossPunishDamageMultiplier = damageMultiplier;
    enemy.bossPunishPoiseMultiplier = poiseMultiplier;
    enemy.updateOverheadUi();
    this.recordNightlordPunishWindow(
      enemy,
      special,
      durationMs,
      damageMultiplier,
      poiseMultiplier,
      Boolean(counterReward),
    );
    this.message = label;
    this.setCombatMomentCue(
      createCombatMomentCue({
        kind: "punishWindow",
        label: "惩罚窗口",
        detail: label,
      }),
    );
    this.vfx.showStatusText(enemy.body.x, enemy.body.y - 70, label, "#f3dfab");
    audio.play(counterReward ? "counter" : "ui-confirm", this.soundAt(enemy.body.x, counterReward ? 0.74 : 0.48));
    if (counterReward) {
      this.vfx.showStatusText(enemy.body.x, enemy.body.y - 100, "反制破绽", "#8fc7d8");
    } else {
      this.scheduleBossSpecialFollowup(enemy, special, time);
    }
    this.showCombatJuice("punishWindow", enemy.body.x, enemy.body.y, {
      label: "惩罚窗口",
      detail: label,
    });
    this.hudDirty = true;
    this.time.delayedCall(Math.min(1300, durationMs), () => {
      if (this.message === label) {
        this.message = "";
        this.hudDirty = true;
      }
    });
  }

  private formatBossSpecialCounterHint(special: BossSpecialMoveRuntime): string {
    switch (special.counterWindow) {
      case "parry":
        return special.canBlock ? "招架可破 / 格挡不掉血" : "招架可破";
      case "dodge":
        return "闪避躲斩 / 收招追击";
      case "guard":
        return special.canParry ? "格挡稳住 / 掌后反击" : "格挡稳住";
    }
  }

  private formatBossPunishWindowLabel(
    damageMultiplier: number,
    poiseMultiplier: number,
    counterRewardLabel?: string,
  ): string {
    const rewardPrefix = counterRewardLabel ? `${counterRewardLabel} ` : "";
    return `${rewardPrefix}破绽：伤害x${damageMultiplier} / 削韧x${poiseMultiplier}`;
  }

  private formatCounterRewardLabel(baseLabel: string | undefined, buildLabels: readonly string[]): string | undefined {
    if (!baseLabel) return buildLabels.length > 0 ? buildLabels.join("+") : undefined;
    return buildLabels.length > 0 ? `${baseLabel}+${buildLabels.join("+")}` : baseLabel;
  }

  private createTunedBossFollowup(
    enemy: Enemy,
    special: BossSpecialMoveRuntime,
    followup: BossSpecialFollowupRuntime,
  ): BossSpecialFollowupRuntime {
    const routePressure = this.waveMgr.getNightlordRoutePressureRuntime();
    const counterplay = this.getNightlordCounterplayTuning(enemy, special);
    return {
      ...followup,
      delayMs: Math.max(
        90,
        Math.round(followup.delayMs * routePressure.followupDelayMultiplier * counterplay.followupDelayMultiplier),
      ),
      durationMs: Math.max(
        160,
        Math.round(
          followup.durationMs * routePressure.followupDurationMultiplier * counterplay.followupDurationMultiplier,
        ),
      ),
      radius: Math.max(
        48,
        Math.round(followup.radius * routePressure.followupRadiusMultiplier * counterplay.followupRadiusMultiplier),
      ),
      damage: Math.max(
        0,
        Math.round(followup.damage * routePressure.followupDamageMultiplier * counterplay.followupDamageMultiplier),
      ),
      poiseDamage: Math.max(
        0,
        Math.round(
          followup.poiseDamage * routePressure.followupDamageMultiplier * counterplay.followupDamageMultiplier,
        ),
      ),
      qiDrain: Math.max(
        0,
        Math.round(followup.qiDrain * routePressure.followupQiDrainMultiplier * counterplay.followupQiDrainMultiplier),
      ),
    };
  }

  private getTunedBossFollowupForEnemy(enemy: Enemy): BossSpecialFollowupRuntime | null {
    const special = getBossSpecialMoveForKind(enemy.kind);
    const baseFollowup = special ? getBossSpecialFollowupForPhase(special, enemy.bossPhase) : null;
    return special && baseFollowup ? this.createTunedBossFollowup(enemy, special, baseFollowup) : null;
  }

  private getNightlordCounterplayTuning(enemy: Enemy, special: BossSpecialMoveRuntime): NightlordCounterplayTuning {
    const tuning: NightlordCounterplayTuning = { ...NeutralNightlordCounterplayTuning, labels: [] };
    const mobilityRank = this.getSkillSynergyRank("mobility") + Number(this.player.skillMoveSpeedBonus > 0);
    const defenseRank =
      this.getSkillSynergyRank("defense") +
      Number(this.player.maxPoise > PlayerConfig.maxPoise) +
      Number(this.player.insightGuardCounterDamageBonus > 0);
    const qiRank =
      this.getSkillSynergyRank("sustain") +
      this.getSkillSynergyRank("control") +
      Number(this.player.maxQi > PlayerConfig.maxQi) +
      Number(this.player.insightQiRegenBonus > 0);

    if (special.id === "bloodMoonCleave" && mobilityRank > 0) {
      const major = mobilityRank >= 2;
      tuning.labels.push(major ? "身法破绽+" : "身法破绽");
      tuning.counterBonusPunishMs += major ? 260 : 150;
      tuning.counterDamageMultiplierBonus += major ? 0.07 : 0.04;
      tuning.counterPoiseMultiplierBonus += major ? 0.13 : 0.08;
      tuning.punishWindowMultiplier *= major ? 1.08 : 1.04;
      tuning.followupRadiusMultiplier *= major ? 0.84 : 0.92;
      tuning.followupDamageMultiplier *= major ? 0.86 : 0.93;
    }

    if (special.id === "inkShadowStep" && defenseRank > 0) {
      const major = defenseRank >= 2;
      tuning.labels.push(major ? "铁壁守势+" : "铁壁守势");
      tuning.counterBonusPunishMs += major ? 220 : 120;
      tuning.counterPoiseMultiplierBonus += major ? 0.16 : 0.09;
      tuning.punishWindowMultiplier *= major ? 1.1 : 1.05;
      tuning.followupDamageMultiplier *= major ? 0.88 : 0.94;
    }

    if (special.id === "templePalmSeal") {
      if (defenseRank > 0) {
        const major = defenseRank >= 2;
        tuning.labels.push(major ? "稳守封息+" : "稳守封息");
        tuning.counterBonusPunishMs += major ? 190 : 100;
        tuning.counterPoiseMultiplierBonus += major ? 0.12 : 0.07;
        tuning.punishWindowMultiplier *= major ? 1.08 : 1.04;
      }
      if (qiRank > 0) {
        const major = qiRank >= 2;
        tuning.labels.push(major ? "内力续航+" : "内力续航");
        tuning.qiRestoreBonus += major ? 12 : 6;
        tuning.followupQiDrainMultiplier *= major ? 0.72 : 0.84;
        tuning.followupDurationMultiplier *= major ? 0.88 : 0.94;
      }
    }

    if (enemy.kind === "emptyTempleAbbot" && qiRank > 0) {
      tuning.followupQiDrainMultiplier *= qiRank >= 2 ? 0.9 : 0.95;
    }

    return tuning;
  }

  private getSkillSynergyRank(category: SkillSynergyCategory): number {
    const tier = createSkillSynergyState(this.player.skillBar).active.find(
      (synergy) => synergy.category === category,
    )?.tier;
    if (tier === "major") return 2;
    if (tier === "minor") return 1;
    return 0;
  }

  private getNightlordCounterplaySnapshot(enemy: Enemy, activeSpecial: BossSpecialMoveRuntime | null) {
    const special = activeSpecial ?? getBossSpecialMoveForKind(enemy.kind);
    if (!special) return null;
    const tuning = this.getNightlordCounterplayTuning(enemy, special);
    return {
      labels: tuning.labels,
      counterBonusPunishMs: tuning.counterBonusPunishMs,
      counterDamageMultiplierBonus: roundBossMultiplier(tuning.counterDamageMultiplierBonus),
      counterPoiseMultiplierBonus: roundBossMultiplier(tuning.counterPoiseMultiplierBonus),
      qiRestoreBonus: tuning.qiRestoreBonus,
      punishWindowMultiplier: roundBossMultiplier(tuning.punishWindowMultiplier),
      followupDelayMultiplier: roundBossMultiplier(tuning.followupDelayMultiplier),
      followupDurationMultiplier: roundBossMultiplier(tuning.followupDurationMultiplier),
      followupRadiusMultiplier: roundBossMultiplier(tuning.followupRadiusMultiplier),
      followupDamageMultiplier: roundBossMultiplier(tuning.followupDamageMultiplier),
      followupQiDrainMultiplier: roundBossMultiplier(tuning.followupQiDrainMultiplier),
    };
  }

  private applyBossSpecialCounterReward(
    enemy: Enemy,
    special: BossSpecialMoveRuntime,
    method: BossSpecialCounterMethod,
  ) {
    const reward = getBossSpecialCounterReward(special, method);
    if (!reward) return;

    const now = this.time.now;
    const counterplay = this.getNightlordCounterplayTuning(enemy, special);
    const bonusPunishMs = reward.bonusPunishMs + counterplay.counterBonusPunishMs;
    const damageMultiplierBonus = reward.damageMultiplierBonus + counterplay.counterDamageMultiplierBonus;
    const poiseMultiplierBonus = reward.poiseMultiplierBonus + counterplay.counterPoiseMultiplierBonus;
    const qiRestore = reward.qiRestore + counterplay.qiRestoreBonus;
    const rewardLabel = this.formatCounterRewardLabel(reward.label, counterplay.labels) ?? reward.label;
    enemy.bossCounterRewardUntil = now + 1500;
    enemy.bossCounterRewardMethod = method;
    enemy.bossCounterRewardLabel = rewardLabel;
    enemy.nextAttackAt = Math.max(enemy.nextAttackAt, now + 520);
    enemy.updateOverheadUi();
    if (enemy.bossPunishUntil > now) {
      enemy.bossPunishUntil += bonusPunishMs;
      enemy.bossPunishDamageMultiplier = roundBossMultiplier(
        Math.max(enemy.bossPunishDamageMultiplier, 1 + damageMultiplierBonus),
      );
      enemy.bossPunishPoiseMultiplier = roundBossMultiplier(
        Math.max(enemy.bossPunishPoiseMultiplier, 1 + poiseMultiplierBonus),
      );
    }
    if (qiRestore > 0) {
      const restored = Math.min(qiRestore, this.player.maxQi - this.player.qi);
      if (restored > 0) {
        this.player.qi += restored;
        this.vfx.showStatusText(this.player.body.x, this.player.body.y - 58, `内力+${Math.round(restored)}`, "#d8bd83");
      }
    }
    this.recordNightlordCounterReward(enemy, special, method);
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, rewardLabel);
    this.vfx.showStatusText(enemy.body.x, enemy.body.y - 90, "已反制", "#8fc7d8");
    this.showSkillPulse(enemy.body.x, enemy.body.y, this.getBossSpecialColor(special), 88, 420);
    audio.play("counter", this.soundAt(enemy.body.x, 0.72));
    this.hudDirty = true;
  }

  private scheduleBossSpecialFollowup(enemy: Enemy, special: BossSpecialMoveRuntime, time: number) {
    const baseFollowup = getBossSpecialFollowupForPhase(special, enemy.bossPhase);
    if (!baseFollowup) return;
    const followup = this.createTunedBossFollowup(enemy, special, baseFollowup);

    enemy.bossComboFollowup = followup.id;
    enemy.bossComboLabel = followup.label;
    enemy.bossComboStatusLabel = followup.statusLabel;
    enemy.bossComboUntil = time + followup.delayMs + followup.durationMs;
    enemy.bossComboRadius = followup.radius;
    enemy.bossComboNextTickAt = time + followup.delayMs + Math.max(1, followup.tickMs);
    if (followup.id === "qiSealZone") {
      enemy.bossComboX = this.player.body.x;
      enemy.bossComboY = this.player.body.y;
    } else {
      enemy.bossComboX = enemy.body.x;
      enemy.bossComboY = enemy.body.y;
    }
    enemy.updateOverheadUi();
    this.showBossFollowupTelegraph(enemy, followup);
    this.time.delayedCall(followup.delayMs, () => this.triggerBossSpecialFollowup(enemy, followup));
  }

  private triggerBossSpecialFollowup(enemy: Enemy, followup: BossSpecialFollowupRuntime) {
    if (enemy.state === "dead" || enemy.bossComboFollowup !== followup.id) return;

    this.recordNightlordComboFollowup(enemy, followup);
    switch (followup.id) {
      case "shadowChain":
        this.triggerInkShadowChain(enemy, followup);
        break;
      case "bloodAftershock":
        this.triggerBloodAftershock(enemy, followup);
        break;
      case "qiSealZone":
        this.triggerEmptyTempleQiSeal(enemy, followup);
        break;
    }
    this.hudDirty = true;
  }

  private showBossFollowupTelegraph(enemy: Enemy, followup: BossSpecialFollowupRuntime) {
    const color = this.getBossFollowupColor(followup);
    const x = followup.id === "qiSealZone" ? this.player.body.x : enemy.body.x;
    const y = followup.id === "qiSealZone" ? this.player.body.y : enemy.body.y;
    const oreCaveEcho =
      followup.id === "bloodAftershock" &&
      this.waveMgr.getNightlordHudState().id === "bloodMoonGeneral" &&
      this.waveMgr.hasSelectedRouteNode("oreCave");
    const graveEcho =
      followup.id === "qiSealZone" &&
      this.waveMgr.getNightlordHudState().id === "emptyTempleAbbot" &&
      this.waveMgr.hasSelectedRouteNode("graveField");
    const graphics = this.add.graphics().setDepth(31);
    graphics.fillStyle(color, graveEcho ? 0.08 : 0.045);
    graphics.lineStyle(followup.id === "shadowChain" || graveEcho ? 5 : 4, color, graveEcho ? 0.58 : 0.42);
    if (followup.id === "shadowChain") {
      graphics.lineBetween(enemy.body.x, enemy.body.y, this.player.body.x, this.player.body.y);
      graphics.strokeCircle(this.player.body.x, this.player.body.y, followup.radius);
    } else {
      graphics.fillCircle(x, y, followup.radius);
      graphics.strokeCircle(x, y, followup.radius);
      graphics.lineStyle(2, color, 0.26);
      graphics.strokeCircle(x, y, followup.radius * 0.62);
      if (oreCaveEcho) {
        graphics.lineStyle(5, color, 0.5);
        graphics.strokeCircle(x, y, followup.radius * 0.46);
        graphics.lineStyle(6, 0x9a7a4d, 0.42);
        graphics.strokeCircle(x, y, followup.radius * 1.06);
      } else if (graveEcho) {
        graphics.lineStyle(4, 0x83a65a, 0.5);
        graphics.strokeCircle(x, y, followup.radius * 0.82);
        graphics.strokeCircle(x, y, followup.radius * 1.14);
      }
    }
    this.tweens.add({
      targets: graphics,
      alpha: 0,
      duration: Math.max(180, followup.delayMs + 120),
      onComplete: () => graphics.destroy(),
    });
    this.vfx.showStatusText(x, y - followup.radius * 0.32, followup.label, "#f3dfab");
    if (oreCaveEcho) {
      this.vfx.showStatusText(x, y - followup.radius * 0.48, "矿洞外震", "#ffb08a");
    } else if (graveEcho) {
      this.vfx.showStatusText(x, y - followup.radius * 0.48, "乱葬显封", "#d8bd83");
    }
  }

  private triggerInkShadowChain(enemy: Enemy, followup: BossSpecialFollowupRuntime) {
    const origin = { x: enemy.body.x, y: enemy.body.y };
    const approachAngle = Phaser.Math.Angle.Between(origin.x, origin.y, this.player.body.x, this.player.body.y);
    const target = this.clampArenaPoint(
      this.player.body.x - Math.cos(approachAngle) * 64,
      this.player.body.y - Math.sin(approachAngle) * 64,
      48,
    );
    this.vfx.addAfterImage(origin.x, origin.y, enemy.facing);
    enemy.body.setPosition(target.x, target.y);
    enemy.setFacing(Phaser.Math.Angle.Between(enemy.body.x, enemy.body.y, this.player.body.x, this.player.body.y));
    enemy.updateOverheadUi();
    this.vfx.addAfterImage(target.x, target.y, enemy.facing);
    this.vfx.showSlash(target.x, target.y, enemy.facing, 1.08, 0x6f5fd6);
    this.applyBossComboPressure(enemy, followup, target.x, target.y, "墨刃影链", 0x6f5fd6);
  }

  private triggerBloodAftershock(enemy: Enemy, followup: BossSpecialFollowupRuntime) {
    const oreCaveEcho =
      this.waveMgr.getNightlordHudState().id === "bloodMoonGeneral" && this.waveMgr.hasSelectedRouteNode("oreCave");
    const tunedFollowup = oreCaveEcho
      ? {
          ...followup,
          radius: Math.round(followup.radius * 1.08),
          damage: Math.round(followup.damage * 1.12),
          poiseDamage: Math.round(followup.poiseDamage * 1.08),
        }
      : followup;
    this.showSkillPulse(enemy.body.x, enemy.body.y, 0xb94a3d, tunedFollowup.radius, 620);
    this.cameras.main.shake(120, 0.0036);
    this.applyBossComboPressure(
      enemy,
      tunedFollowup,
      enemy.body.x,
      enemy.body.y,
      "血月震荡",
      0xb94a3d,
      oreCaveEcho ? { minHitRadius: tunedFollowup.radius * 0.42, innerSafeLabel: "内圈暂安" } : undefined,
    );
  }

  private triggerEmptyTempleQiSeal(enemy: Enemy, followup: BossSpecialFollowupRuntime) {
    enemy.bossComboX = this.player.body.x;
    enemy.bossComboY = this.player.body.y;
    enemy.bossComboNextTickAt = this.time.now;
    this.showSkillPulse(enemy.bossComboX, enemy.bossComboY, 0xd8bd83, followup.radius, 560);
    this.vfx.showStatusText(enemy.bossComboX, enemy.bossComboY - 48, "无相封息", "#d8bd83");
    this.tickEmptyTempleQiSeal(enemy, followup, this.time.now);
  }

  private updateBossComboEffects(time: number) {
    for (const enemy of this.enemies) {
      if (!enemy.isBoss || enemy.state === "dead") continue;
      if (enemy.bossComboUntil > 0 && enemy.bossComboUntil <= time) {
        this.clearBossComboFollowupState(enemy);
        enemy.updateOverheadUi();
        continue;
      }
      if (enemy.bossComboFollowup !== "qiSealZone" || enemy.bossComboUntil <= time) continue;
      const followup = this.getTunedBossFollowupForEnemy(enemy);
      if (!followup || time < enemy.bossComboNextTickAt) continue;
      this.tickEmptyTempleQiSeal(enemy, followup, time);
      enemy.bossComboNextTickAt = time + Math.max(1, followup.tickMs);
    }
  }

  private tickEmptyTempleQiSeal(enemy: Enemy, followup: BossSpecialFollowupRuntime, time: number) {
    const distance = Phaser.Math.Distance.Between(
      this.player.body.x,
      this.player.body.y,
      enemy.bossComboX,
      enemy.bossComboY,
    );
    this.showSkillPulse(enemy.bossComboX, enemy.bossComboY, 0xd8bd83, followup.radius, 260);
    if (distance > followup.radius) return;

    const qiDrain = Math.min(this.player.qi, followup.qiDrain);
    if (qiDrain > 0) {
      this.player.qi = Math.max(0, this.player.qi - qiDrain);
      this.vfx.showStatusText(this.player.body.x, this.player.body.y - 52, `内力-${Math.round(qiDrain)}`, "#d8bd83");
    }
    if (followup.poiseDamage > 0) {
      this.player.poise = Math.max(0, this.player.poise - followup.poiseDamage);
      this.vfx.showStatusText(this.player.body.x, this.player.body.y - 26, "封脉", "#d8bd83");
    }
    if (this.player.poise <= 0 && this.player.state !== "stagger") {
      this.player.state = "stagger";
      this.player.setVelocity(0, 0);
      this.vfx.addStaggerMarkPlayer(this.player);
      this.time.delayedCall(StaggerConfig.durationMs, () => {
        if (this.player.state === "stagger") {
          this.player.state = "idle";
          this.player.poise = this.player.maxPoise * StaggerConfig.poiseRecoverRatio;
        }
      });
    }
    enemy.bossComboNextTickAt = time + Math.max(1, followup.tickMs);
    this.hudDirty = true;
  }

  private applyBossComboPressure(
    enemy: Enemy,
    followup: BossSpecialFollowupRuntime,
    x: number,
    y: number,
    deathLabel: string,
    color: number,
    options?: { minHitRadius?: number; innerSafeLabel?: string },
  ) {
    const now = this.time.now;
    const distance = Phaser.Math.Distance.Between(this.player.body.x, this.player.body.y, x, y);
    this.showSkillPulse(x, y, color, followup.radius, 420);
    if (distance > followup.radius) return;
    if (options?.minHitRadius !== undefined && distance < options.minHitRadius) {
      if (options.innerSafeLabel) {
        this.vfx.showStatusText(this.player.body.x, this.player.body.y - 42, options.innerSafeLabel, "#d8bd83");
      }
      return;
    }
    if (now < this.player.invulnerableUntil) {
      this.player.counterUntil = now + 560;
      this.vfx.showCounterText(this.player.body.x, this.player.body.y, "踏雪避锋");
      return;
    }

    const previousHealth = Math.max(0, this.player.health);
    const appliedDamage = Math.min(previousHealth, Math.max(0, followup.damage));
    this.player.health = Math.max(0, this.player.health - followup.damage);
    this.player.poise = Math.max(0, this.player.poise - followup.poiseDamage);
    if (appliedDamage > 0) this.player.lastDamageTakenAt = now;
    this.recordNightlordPlayerHit(enemy, null, appliedDamage);
    this.handlePlayerDamaged(enemy, appliedDamage);
    this.vfx.showDamageText(this.player.body.x, this.player.body.y, appliedDamage, "player");
    this.vfx.showStatusText(this.player.body.x, this.player.body.y, followup.label, "#ff765f");
    this.player.tint(0x6b2320, 120);
    this.cameras.main.shake(90, 0.0032);
    audio.play("impact-flesh", this.soundAt(this.player.body.x, 0.78));
    if (this.player.health <= 0) {
      this.player.state = "dead";
      this.player.setVelocity(0, 0);
      this.endRunDefeated(`倒在${deathLabel}`);
      return;
    }
    if (this.player.poise <= 0 && this.player.state !== "stagger") {
      this.player.state = "stagger";
      this.vfx.addStaggerMarkPlayer(this.player);
    }
    this.hudDirty = true;
  }

  private clearBossComboFollowupState(enemy: Enemy) {
    enemy.bossComboFollowup = null;
    enemy.bossComboLabel = "";
    enemy.bossComboStatusLabel = "";
    enemy.bossComboUntil = 0;
    enemy.bossComboX = 0;
    enemy.bossComboY = 0;
    enemy.bossComboRadius = 0;
    enemy.bossComboNextTickAt = 0;
  }

  private getBossFollowupColor(followup: BossSpecialFollowupRuntime): number {
    switch (followup.id) {
      case "shadowChain":
        return 0x6f5fd6;
      case "bloodAftershock":
        return 0xb94a3d;
      case "qiSealZone":
        return 0xd8bd83;
    }
  }

  private getBossSpecialColor(special: BossSpecialMoveRuntime): number {
    switch (special.id) {
      case "inkShadowStep":
        return 0x6f5fd6;
      case "bloodMoonCleave":
        return 0xb94a3d;
      case "templePalmSeal":
        return 0xd8bd83;
    }
  }

  private repositionInkBladeNightlord(enemy: Enemy) {
    const origin = { x: enemy.body.x, y: enemy.body.y };
    const approachAngle = Phaser.Math.Angle.Between(origin.x, origin.y, this.player.body.x, this.player.body.y);
    const ferryEcho =
      this.waveMgr.getNightlordHudState().id === "inkBlade" && this.waveMgr.hasSelectedRouteNode("ferryCrossing");
    const sideAngle = approachAngle + Math.PI / 2;
    const sideSign = enemy.bossPhase % 2 === 0 ? -1 : 1;
    const backDistance = ferryEcho ? 84 : 72;
    const sideDistance = ferryEcho ? 42 + enemy.bossPhase * 8 : 0;
    const target = this.clampArenaPoint(
      this.player.body.x + Math.cos(approachAngle) * backDistance + Math.cos(sideAngle) * sideSign * sideDistance,
      this.player.body.y + Math.sin(approachAngle) * backDistance + Math.sin(sideAngle) * sideSign * sideDistance,
      48,
    );

    this.vfx.addAfterImage(origin.x, origin.y, enemy.facing);
    this.vfx.showSlash(origin.x, origin.y, approachAngle, 0.86, 0x11100e);
    enemy.body.setPosition(target.x, target.y);
    enemy.setFacing(Phaser.Math.Angle.Between(enemy.body.x, enemy.body.y, this.player.body.x, this.player.body.y));
    enemy.updateOverheadUi();
    this.vfx.addAfterImage(target.x, target.y, enemy.facing);
    this.vfx.showSlash(target.x, target.y, enemy.facing, 0.98, 0x11100e);
    if (ferryEcho) {
      this.vfx.showStatusText(target.x, target.y - 56, "渡口斜袭", "#c9c2ff");
    }
    enemy.body.setAlpha(0.52);
    this.time.delayedCall(90, () => {
      if (enemy.state !== "dead") enemy.body.setAlpha(enemy.alphaBase);
    });
  }

  private maybeSpawnEmptyTempleSealAdd(boss: Enemy) {
    if (boss.bossPhase < 3) return;

    const activeAdds = this.enemies.filter((enemy) => enemy !== boss && !enemy.isBoss && enemy.state !== "dead").length;
    if (activeAdds >= 6) return;

    const summonKind: EnemyKind = boss.bossPhase >= 4 ? "talismanDaoist" : "wuxingAcolyte";
    this.time.delayedCall(220, () => {
      if (boss.state === "dead") return;
      this.spawnBossPhaseAdds(boss, [summonKind]);
    });
  }

  private showEnemyWindupFeedback(
    enemy: Enemy,
    durationMs: number,
    warningAlpha: number,
    repeat: number,
    volume: number,
    telegraphScaleMultiplier = 1,
  ) {
    const telegraphCue = this.getEnemyTelegraphCue(enemy);
    enemy.warning.setVisible(true).setAlpha(Math.max(warningAlpha, telegraphCue.warningAlpha));
    audio.play("enemy-windup", this.soundAt(enemy.body.x, volume));
    this.tweens.add({
      targets: enemy.warning,
      alpha: Math.min(0.9, Math.max(warningAlpha, telegraphCue.warningAlpha) + 0.16),
      yoyo: true,
      duration: telegraphCue.pulseDurationMs,
      repeat: Math.max(repeat, telegraphCue.pulseRepeats),
    });
    const telegraphScale =
      (enemy.isBoss ? this.waveMgr.getBossPhaseRuntime(enemy.bossPhase).telegraphScale : 1) * telegraphScaleMultiplier;
    this.vfx.showEnemyWindupTelegraph(enemy, durationMs, telegraphScale, telegraphCue);
    if (telegraphCue.cameraShakeMs > 0) {
      this.cameras.main.shake(telegraphCue.cameraShakeMs, telegraphCue.cameraShakeIntensity);
    }
  }

  private getEnemyTelegraphCue(enemy: Enemy) {
    const cfg = EnemyConfigs[enemy.kind];
    const bossSpecial = getBossSpecialMoveById(enemy.bossSpecialMove);
    const eliteVariant = getEnemyEliteVariantConfig(enemy.kind);
    return createEnemyTelegraphCue({
      attackRange: enemy.isBoss ? cfg.attackRange : cfg.attackRange * getEnemyAttackRangeMultiplier(enemy.kind),
      attackDamage: cfg.attackDamage,
      attackArc: cfg.attackArc,
      windupMs: cfg.windupMs,
      poise: enemy.maxPoise,
      isBoss: enemy.isBoss,
      isElite: !enemy.isBoss && enemy.tacticalProfile.tier === "elite",
      tacticalFamily: enemy.tacticalProfile.family,
      familyLabel: enemy.tacticalProfile.telegraphLabel,
      eliteVariantLabel: eliteVariant?.telegraphLabel,
      eliteArchetype: eliteVariant?.archetype,
      bossPhase: enemy.bossPhase,
      bossSpecial: bossSpecial
        ? {
            counterWindow: bossSpecial.counterWindow,
            canBlock: bossSpecial.canBlock,
            hitRangeMultiplier: bossSpecial.hitRangeMultiplier,
            hitArcDegrees: bossSpecial.hitArcDegrees,
            damageMultiplier: bossSpecial.damageMultiplier,
          }
        : null,
    });
  }

  private showBossPhaseCue(enemy: Enemy) {
    const cue = this.waveMgr.getNightlordPhaseCueRuntime(enemy.bossPhase);
    const label = cue.message;
    const bossRuntime = this.waveMgr.getBossPhaseRuntime(enemy.bossPhase);
    this.applyNightlordMechanicCue(enemy);
    this.message = label;
    this.vfx.showStatusText(enemy.body.x, enemy.body.y - 42, cue.headline, "#f3dfab");
    cue.detailLabels.slice(0, 2).forEach((detail, index) => {
      this.vfx.showStatusText(enemy.body.x, enemy.body.y - 72 - index * 26, detail, "#d8bd83");
    });
    this.vfx.showBossPhasePulse(enemy);
    this.applyNightlordPhaseShift(enemy, bossRuntime);
    audio.play("enemy-windup", this.soundAt(enemy.body.x, 1));
    this.hudDirty = true;
    this.time.delayedCall(1800, () => {
      if (this.message === label) {
        this.message = "";
        this.hudDirty = true;
      }
    });
  }

  private applyNightlordMechanicCue(enemy: Enemy) {
    const nightlord = this.waveMgr.getNightlordHudState();
    const transition = getNightlordPhaseTransition(nightlord.id, enemy.bossPhase);
    if (transition) {
      const compactDetail = this.getCompactNightlordTransitionDetail(enemy.bossPhase, transition);
      this.nightlordTransitionHud = {
        title: transition.transitionLabel,
        subtitle: compactDetail,
        detail: transition.fieldChange,
        untilMs: this.time.now + transition.durationMs,
      };
      enemy.bossPunishUntil = Math.max(enemy.bossPunishUntil, this.time.now + transition.durationMs);
      this.addHighlight("bossPhaseBreak", transition.transitionLabel, transition.fieldChange);
      this.recordHighlight("bossPhaseBreak", this.time.now, enemy.bossPhase);

      // 播放Boss转阶段演出
      playBossPhaseTransition(
        this,
        enemy,
        enemy.bossPhase,
        transition.transitionLabel,
        transition.transitionSubtitle,
        compactDetail,
      );

      this.setCombatMomentCue(
        createCombatMomentCue({
          kind: "nightlordPhase",
          label: transition.transitionLabel,
          detail: compactDetail,
        }),
      );
      this.showCombatJuice("nightlordPhase", enemy.body.x, enemy.body.y, {
        label: transition.transitionLabel,
        detail: compactDetail,
      });
      this.vfx.showNightlordPhaseEffect(nightlord.id, enemy.bossPhase, transition.transitionLabel, compactDetail);
      audio.play(this.getNightlordPhaseSoundId(nightlord.id, enemy.bossPhase), this.soundAt(enemy.body.x, 1));
    }

    const mechanic = getNightlordMechanic(nightlord.id);
    if (!mechanic.activePhases.includes(enemy.bossPhase) || enemy.bossPhase < mechanic.unlockPhase) return;
    if (this.nightlordMechanicState.mechanicId === mechanic.id && this.nightlordMechanicState.active) return;

    this.nightlordMechanicState = {
      ...createNightlordMechanicState(),
      mechanicId: mechanic.id,
      active: mechanic.id !== "none",
    };

    switch (mechanic.id) {
      case "shadowClone":
        this.spawnNightlordShadowClone(enemy);
        break;
      case "bloodSacrifice":
        this.spawnBloodSacrificeAdds(enemy);
        break;
      case "skillSeal":
        this.applyNightlordSkillSeal(enemy);
        break;
      case "none":
        break;
    }

    this.addHighlight("nightlordMechanic", mechanic.label, mechanic.description);
    this.vfx.showStatusText(enemy.body.x, enemy.body.y - 100, `${mechanic.keyword} · ${mechanic.label}`, "#f3dfab");
  }

  private getCompactNightlordTransitionDetail(
    phase: BossPhase,
    transition: NonNullable<ReturnType<typeof getNightlordPhaseTransition>>,
  ): string {
    const phaseCue = this.waveMgr.getNightlordPhaseCueRuntime(phase);
    const detailLabels = phaseCue.detailLabels.slice(0, 1);
    const compact = [transition.visualKeyword, ...detailLabels].filter((label) => label.length > 0).join(" / ");
    return compact || transition.transitionSubtitle;
  }

  private getNightlordPhaseSoundId(nightlordId: NightlordId, phase: number): SoundId {
    switch (nightlordId) {
      case "inkBlade":
        return phase >= 3 ? "nightlord-phase-inkBlade-3" : "nightlord-phase-inkBlade-2";
      case "bloodMoonGeneral":
        if (phase >= 4) return "nightlord-phase-bloodMoonGeneral-4";
        return phase >= 3 ? "nightlord-phase-bloodMoonGeneral-3" : "nightlord-phase-bloodMoonGeneral-2";
      case "emptyTempleAbbot":
        if (phase >= 4) return "nightlord-phase-emptyTempleAbbot-4";
        return phase >= 3 ? "nightlord-phase-emptyTempleAbbot-3" : "nightlord-phase-emptyTempleAbbot-2";
    }
  }

  private spawnNightlordShadowClone(boss: Enemy) {
    if (this.shadowCloneEnemy && this.shadowCloneEnemy.state !== "dead") return;
    const nightlord = this.waveMgr.getNightlordHudState();
    const mechanic = getNightlordMechanic(nightlord.id);
    const cloneHealthRatio = mechanic.params.cloneHealthRatio ?? 0.35;
    const angleBehindPlayer = this.player.facing + Math.PI;
    const spawn = this.clampArenaPoint(
      this.player.body.x + Math.cos(angleBehindPlayer) * 200,
      this.player.body.y + Math.sin(angleBehindPlayer) * 200,
    );
    const clone = this.spawnIntegratedEnemy(boss.kind, spawn.x, spawn.y, {
      healthMultiplier: Math.max(0.1, cloneHealthRatio),
      poiseMultiplier: 0.65,
      scaleMultiplier: 0.9,
      tint: 0x6f5fd6,
      statusLabel: "CLONE",
      nextAttackMinMs: 350,
      nextAttackMaxMs: 620,
    });
    clone.isBoss = false;
    clone.body.setAlpha(0.6);
    clone.alphaBase = 0.6;
    this.shadowCloneEnemy = clone;
    this.shadowCloneBoss = boss;
    this.shadowCloneLink?.destroy();
    this.shadowCloneLink = this.add.graphics().setDepth(29).setBlendMode(Phaser.BlendModes.ADD);
    this.nightlordMechanicState = { ...this.nightlordMechanicState, cloneAlive: true };
    this.vfx.showStatusText(clone.body.x, clone.body.y - 40, mechanic.label, "#b8b2ff");
  }

  private spawnBloodSacrificeAdds(boss: Enemy) {
    this.bloodSacrificeAdds.clear();
    const nightlord = this.waveMgr.getNightlordHudState();
    const mechanic = getNightlordMechanic(nightlord.id);
    const count = Math.max(3, (mechanic.params.sacrificeRequiredKills ?? 3) + Math.max(0, boss.bossPhase - 2));
    for (let i = 0; i < count; i++) {
      const angle = boss.facing + Math.PI + (i / count) * Math.PI * 2;
      const spawn = this.clampArenaPoint(boss.body.x + Math.cos(angle) * 138, boss.body.y + Math.sin(angle) * 138);
      const add = this.spawnIntegratedEnemy("brute", spawn.x, spawn.y, {
        healthMultiplier: 0.6 + boss.bossPhase * 0.12,
        poiseMultiplier: 0.8,
        tint: 0xb94a3d,
        statusLabel: "BLOOD",
        nextAttackMinMs: 520,
        nextAttackMaxMs: 960,
      });
      this.vfx.attachBloodGuardVisual(add);
      this.bloodSacrificeAdds.add(add);
    }
    this.vfx.showStatusText(boss.body.x, boss.body.y - 58, mechanic.label, "#ff9d8d");
  }

  private applyNightlordSkillSeal(boss: Enemy) {
    const nightlord = this.waveMgr.getNightlordHudState();
    const mechanic = getNightlordMechanic(nightlord.id);
    this.sealedSkillSlots.clear();
    const availableSlots = this.player.skillBar
      .map((skillId, index) => ({ skillId, index }))
      .filter((entry) => entry.skillId !== null);
    const sealCount = Math.max(1, mechanic.params.sealedSlotCount ?? 1);
    for (let i = 0; i < Math.min(sealCount + Math.max(0, boss.bossPhase - 2), availableSlots.length); i++) {
      const pickIndex = (this.waveMgr.runSeed + boss.bossPhase + i * 3) % availableSlots.length;
      this.sealedSkillSlots.add(availableSlots[pickIndex].index);
    }
    this.sealBreakProgress = 0;
    this.nightlordMechanicState = {
      ...this.nightlordMechanicState,
      sealedSkillSlot: [...this.sealedSkillSlots][0] ?? null,
    };
    this.vfx.showStatusText(this.player.body.x, this.player.body.y - 58, mechanic.label, "#f3dfab");
  }

  private advanceSealBreak(bossHint: Enemy) {
    if (this.nightlordMechanicState.mechanicId !== "skillSeal" || this.sealedSkillSlots.size === 0) return;
    this.sealBreakProgress += 1;
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, `破封 ${this.sealBreakProgress}/2`);
    if (this.sealBreakProgress < 2) return;
    this.sealedSkillSlots.clear();
    this.sealBreakProgress = 0;
    this.nightlordMechanicState = {
      ...this.nightlordMechanicState,
      active: false,
      sealedSkillSlot: null,
      sealBrokenAtMs: this.time.now,
    };
    this.player.skillCooldowns = this.player.skillCooldowns.map(() => 0);
    const boss = bossHint.isBoss ? bossHint : this.getActiveBoss();
    if (boss) {
      boss.bossPunishUntil = Math.max(boss.bossPunishUntil, this.time.now + 6000);
      boss.bossPunishDamageMultiplier = Math.max(boss.bossPunishDamageMultiplier, 1.45);
      boss.bossPunishPoiseMultiplier = Math.max(boss.bossPunishPoiseMultiplier, 1.45);
      this.vfx.showStatusText(boss.body.x, boss.body.y - 48, "破封", "#f3dfab");
      this.vfx.showSealBreakEffect(this.scale.width / 2, this.scale.height * 0.72);
    }
  }

  private getNightlordMechanicHudLabel(): string {
    if (!this.waveMgr.getRunHudState().isNightlord) return "";
    const nightlord = this.waveMgr.getNightlordHudState();
    const mechanic = getNightlordMechanic(nightlord.id);
    switch (this.nightlordMechanicState.mechanicId) {
      case "shadowClone":
        return this.nightlordMechanicState.cloneAlive ? `${mechanic.label}: 先破分身` : `${mechanic.label}: 已识破`;
      case "bloodSacrifice":
        return this.bloodSacrificeAdds.size > 0
          ? `${mechanic.label}: 护卫 x${this.bloodSacrificeAdds.size} / Boss减伤`
          : `${mechanic.label}: 血旗已破`;
      case "skillSeal":
        return this.sealedSkillSlots.size > 0
          ? `${mechanic.label}: 封印 ${[...this.sealedSkillSlots].map((slot) => slot + 1).join(",")} · 破封 ${this.sealBreakProgress}/2`
          : `${mechanic.label}: 已破封`;
      case "none":
        return "";
    }
  }

  private applyNightlordPhaseShift(enemy: Enemy, bossRuntime: BossPhaseRuntime) {
    if (enemy.bossPhase <= 1) return;

    switch (enemy.kind) {
      case "inkBladeNightlord":
        this.showInkBladePhaseShift(enemy);
        this.pullBossSpecialSoon(enemy, enemy.bossPhase >= 3 ? 420 : 680);
        break;
      case "bloodMoonGeneral":
        enemy.bossRageUntil = Math.max(enemy.bossRageUntil, this.time.now + bossRuntime.rageDurationMs + 420);
        this.showSkillPulse(enemy.body.x, enemy.body.y, 0xb94a3d, 168 + enemy.bossPhase * 28, 520);
        this.cameras.main.shake(130, 0.0032);
        this.pullBossSpecialSoon(enemy, enemy.bossPhase >= 4 ? 620 : 860);
        break;
      case "emptyTempleAbbot":
        this.applyEmptyTemplePhaseSeal(enemy);
        this.pullBossSpecialSoon(enemy, enemy.bossPhase >= 4 ? 540 : 760);
        break;
    }
  }

  private showInkBladePhaseShift(enemy: Enemy) {
    this.showSkillPulse(enemy.body.x, enemy.body.y, 0x6f5fd6, 128 + enemy.bossPhase * 18, 380);
    for (let index = 0; index < enemy.bossPhase; index++) {
      const angle = enemy.facing + Math.PI + ((index - (enemy.bossPhase - 1) / 2) * Math.PI) / 4;
      this.vfx.addAfterImage(enemy.body.x + Math.cos(angle) * 42, enemy.body.y + Math.sin(angle) * 42, enemy.facing);
    }
    if (enemy.bossPhase >= 3) {
      this.repositionInkBladeNightlord(enemy);
      enemy.nextAttackAt = this.time.now + 280;
    }
  }

  private applyEmptyTemplePhaseSeal(enemy: Enemy) {
    const qiDrain = Math.min(this.player.qi, 6 + enemy.bossPhase * 5);
    if (qiDrain > 0) {
      this.player.qi = Math.max(0, this.player.qi - qiDrain);
      this.vfx.showStatusText(this.player.body.x, this.player.body.y - 52, `内力-${Math.round(qiDrain)}`, "#d8bd83");
      this.hudDirty = true;
    }
    this.showSkillPulse(this.player.body.x, this.player.body.y, 0xd8bd83, 82 + enemy.bossPhase * 12, 420);
    this.showSkillPulse(enemy.body.x, enemy.body.y, 0xd8bd83, 132 + enemy.bossPhase * 18, 420);
    if (enemy.bossPhase >= 4) this.maybeSpawnEmptyTempleSealAdd(enemy);
  }

  private pullBossSpecialSoon(enemy: Enemy, delayMs: number) {
    const nextSpecialAt = this.time.now + delayMs;
    if (enemy.nextBossSpecialAt <= this.time.now || enemy.nextBossSpecialAt > nextSpecialAt) {
      enemy.nextBossSpecialAt = nextSpecialAt;
    }
  }

  private spawnBossPhaseAdds(boss: Enemy, summonKinds: readonly EnemyKind[]) {
    const centerOffset = (summonKinds.length - 1) / 2;
    summonKinds.forEach((kind, index) => {
      const spawnAngle = boss.facing + Math.PI + (index - centerOffset) * 0.72;
      const spawnDist = 92;
      const add = new Enemy(
        this,
        kind,
        boss.body.x + Math.cos(spawnAngle) * spawnDist,
        boss.body.y + Math.sin(spawnAngle) * spawnDist,
      );
      this.waveMgr.applyCurrentNightTideToEnemy(add);
      add.nextAttackAt = this.time.now + this.getEnemyAttackDelay(add, 500, 900);
      this.enemyGroup.add(add.body);
      this.enemies.push(add);
      this.vfx.showStatusText(add.body.x, add.body.y - 20, "ADD", "#d8bd83");
    });
    this.combat?.setEnemies(this.enemies);
    this.hudDirty = true;
  }

  private spawnIntegratedEnemy(
    kind: EnemyKind,
    x: number,
    y: number,
    options: {
      healthMultiplier?: number;
      poiseMultiplier?: number;
      scaleMultiplier?: number;
      tint?: number;
      statusLabel?: string;
      nextAttackMinMs?: number;
      nextAttackMaxMs?: number;
    } = {},
  ): Enemy {
    const enemy = new Enemy(this, kind, x, y);
    this.waveMgr.applyCurrentNightTideToEnemy(enemy);
    enemy.applyEliteTuning({
      healthMultiplier: options.healthMultiplier,
      poiseMultiplier: options.poiseMultiplier,
      scaleMultiplier: options.scaleMultiplier,
      tint: options.tint,
      statusLabel: options.statusLabel,
    });
    enemy.nextAttackAt =
      this.time.now + this.getEnemyAttackDelay(enemy, options.nextAttackMinMs ?? 500, options.nextAttackMaxMs ?? 900);
    this.enemyGroup.add(enemy.body);
    this.enemies.push(enemy);
    this.combat?.setEnemies(this.enemies);
    this.hudDirty = true;
    return enemy;
  }

  private getEnemyAttackDelay(enemy: Enemy, minMs: number, maxMs: number): number {
    const battlefield = enemy.isBoss ? this.getActiveNightlordBattlefieldRuntime() : null;
    return (
      this.waveMgr.getEnemyAttackDelay(minMs, maxMs, enemy.isBoss) *
      (enemy.isBoss ? this.waveMgr.getBossPhaseRuntime(enemy.bossPhase).attackDelayMultiplier : 1) *
      (battlefield?.bossAttackDelayMultiplier ?? 1)
    );
  }

  private getEnemyAttackVfxScale(enemy: Enemy): number {
    const bossSpecial = getBossSpecialMoveById(enemy.bossSpecialMove);
    if (bossSpecial) return bossSpecial.attackVfxScale;
    if (enemy.isBoss) return enemy.bossRageUntil > this.time.now ? 1.42 : 1.18;
    switch (enemy.kind) {
      case "brute":
      case "fallenMonk":
      case "shaolinTraitor":
      case "beggarGangRogue":
      case "escortBoxBrute":
      case "eliteIronGuard":
      case "eliteBannerCaptain":
        return 1.12;
      case "archer":
      case "tangmenDefector":
      case "whiteLotusEnvoy":
      case "eliteRedArcher":
      case "eliteBellCultist":
      case "elitePoisonHermit":
        return 0.92;
      case "eliteShadowAssassin":
        return 1.04;
      default:
        return 1;
    }
  }

  private updateSafeZone(time: number, delta: number) {
    const snapshot = getSafeZoneSnapshot(this.safeZone, time);
    this.waveMgr.setSafeZoneSnapshot(snapshot);
    const inside = isPointInsideSafeZone(snapshot, this.player.body.x, this.player.body.y);
    this.drawSafeZone(snapshot.radius, snapshot.targetRadius, inside);
    if (this.waveMgr.triggerNightlordFromCircle(snapshot.phaseId)) {
      this.hudDirty = true;
    }

    const damagePerSecond = getSafeZoneDamagePerSecond(snapshot, this.player.body.x, this.player.body.y);
    if (damagePerSecond <= 0) return;

    this.player.health = Math.max(0, this.player.health - (damagePerSecond * delta) / 1000);
    this.hudDirty = true;

    if (time >= this.nextSafeZonePulseAt) {
      this.nextSafeZonePulseAt = time + 1000;
      this.vfx.showDamageText(this.player.body.x, this.player.body.y, Math.ceil(damagePerSecond), "player");
    }

    if (this.player.health <= 0) {
      this.player.state = "dead";
      this.player.setVelocity(0, 0);
      this.endRunDefeated("败于黑夜吞噬");
    }
  }

  private drawSafeZone(radius: number, targetRadius: number, playerInside: boolean) {
    if (!this.safeZoneGraphics) return;

    const center = this.safeZone.config.center;
    const zoneColor = playerInside ? 0x5aa897 : 0xd44a2e;
    this.safeZoneGraphics.clear();
    this.safeZoneGraphics.fillStyle(zoneColor, playerInside ? 0.035 : 0.065);
    this.safeZoneGraphics.fillCircle(center.x, center.y, radius);
    this.safeZoneGraphics.lineStyle(playerInside ? 8 : 12, zoneColor, playerInside ? 0.7 : 0.95);
    this.safeZoneGraphics.strokeCircle(center.x, center.y, radius);
    this.safeZoneGraphics.lineStyle(2, 0xe5dcc6, 0.32);
    this.safeZoneGraphics.strokeCircle(center.x, center.y, Math.max(24, targetRadius));
  }

  private updateNightlordArenaAtmosphere(time: number) {
    const boss = this.enemies.find((enemy) => enemy.isBoss && enemy.state !== "dead");
    if (!boss || !this.waveMgr.getRunHudState().isNightlord) {
      this.destroyNightlordArenaAtmosphere();
      return;
    }

    const routePressure = this.waveMgr.getNightlordRoutePressureRuntime();
    const battlefield = this.waveMgr.getNightlordBattlefieldRuntime();
    const color = this.getNightlordArenaColor(boss, routePressure.colors);
    const pulseMultiplier = battlefield.effectiveBattlefieldPulseMultiplier;
    const phaseScale = 1 + boss.bossPhase * 0.06;
    const special = getBossSpecialMoveById(boss.bossSpecialMove);
    const pulse = 1 + Math.sin(time * 0.0048) * 0.065 * pulseMultiplier;
    const dangerRadius =
      (150 + boss.bossPhase * 24 + routePressure.addSpawnCount * 8) *
      phaseScale *
      pulse *
      battlefield.effectiveDangerRadiusMultiplier;

    const graphics = this.getNightlordArenaGraphics();
    graphics.clear();
    graphics.fillStyle(color, 0.035 + boss.bossPhase * 0.006);
    graphics.fillCircle(boss.body.x, boss.body.y, dangerRadius);
    graphics.lineStyle(2 + boss.bossPhase, color, 0.18 + boss.bossPhase * 0.035);
    graphics.strokeCircle(boss.body.x, boss.body.y, dangerRadius * 0.72);
    graphics.lineStyle(1, color, 0.14);
    graphics.strokeCircle(boss.body.x, boss.body.y, dangerRadius * 1.12);
    this.drawNightlordBattlefieldRule(graphics, boss, battlefield, dangerRadius, time);

    if (special) {
      graphics.lineStyle(4, color, 0.42);
      graphics.strokeCircle(boss.body.x, boss.body.y, dangerRadius * 1.22);
      graphics.lineStyle(5, color, 0.34);
      graphics.lineBetween(
        boss.body.x,
        boss.body.y,
        boss.body.x + Math.cos(boss.facing) * Math.min(420, dangerRadius * 1.45),
        boss.body.y + Math.sin(boss.facing) * Math.min(420, dangerRadius * 1.45),
      );
    }

    this.updateNightlordPositioningPressure(boss, battlefield, time, dangerRadius);

    const pulseInterval = Math.max(520, Math.round(1150 / pulseMultiplier));
    if (time < this.nextNightlordArenaPulseAt) return;

    this.nextNightlordArenaPulseAt = time + pulseInterval;
    this.showSkillPulse(boss.body.x, boss.body.y, color, Math.min(220, dangerRadius), 420);
    if (battlefield.id === "shadowAmbush") {
      this.vfx.addAfterImage(boss.body.x, boss.body.y, boss.facing);
      this.vfx.showStatusText(boss.body.x, boss.body.y - 88, "影袭", "#c9c2ff");
    } else if (battlefield.id === "bloodMoonPressure") {
      this.vfx.showStatusText(boss.body.x, boss.body.y - 88, "压阵", "#ffb08a");
    } else if (battlefield.id === "qiSeal") {
      this.showSkillPulse(this.player.body.x, this.player.body.y, battlefield.color, 72, 360);
      this.vfx.showStatusText(this.player.body.x, this.player.body.y - 58, "封息", "#d8bd83");
    }
    if (boss.bossPhase >= 2 && time % (pulseInterval * 3) < pulseInterval) {
      this.vfx.showStatusText(boss.body.x, boss.body.y - 88, battlefield.label, "#f3dfab");
    }
  }

  private drawNightlordBattlefieldRule(
    graphics: Phaser.GameObjects.Graphics,
    boss: Enemy,
    battlefield: ReturnType<WaveManager["getNightlordBattlefieldRuntime"]>,
    dangerRadius: number,
    time: number,
  ) {
    const pulse = (Math.sin(time * 0.008) + 1) / 2;
    switch (battlefield.id) {
      case "shadowAmbush": {
        const color = battlefield.color;
        const sideX = Math.cos(boss.facing + Math.PI / 2);
        const sideY = Math.sin(boss.facing + Math.PI / 2);
        const backX = boss.body.x - Math.cos(boss.facing) * (76 + pulse * 18);
        const backY = boss.body.y - Math.sin(boss.facing) * (76 + pulse * 18);
        graphics.lineStyle(3, color, 0.2 + pulse * 0.16);
        for (const offset of [-48, 0, 48]) {
          graphics.lineBetween(
            backX + sideX * offset,
            backY + sideY * offset,
            boss.body.x + Math.cos(boss.facing) * (90 + pulse * 22) + sideX * offset * 0.28,
            boss.body.y + Math.sin(boss.facing) * (90 + pulse * 22) + sideY * offset * 0.28,
          );
        }
        graphics.lineStyle(2, color, 0.18);
        graphics.strokeCircle(boss.body.x, boss.body.y, dangerRadius * (0.46 + pulse * 0.06));
        break;
      }
      case "bloodMoonPressure": {
        const color = battlefield.color;
        graphics.lineStyle(6, color, 0.14 + pulse * 0.18);
        graphics.strokeCircle(boss.body.x, boss.body.y, dangerRadius * (0.92 + pulse * 0.04));
        graphics.lineStyle(2, color, 0.2 + pulse * 0.16);
        for (let i = 0; i < 6; i++) {
          const angle = boss.facing + (i * Math.PI * 2) / 6 + pulse * 0.12;
          graphics.lineBetween(
            boss.body.x + Math.cos(angle) * dangerRadius * 0.32,
            boss.body.y + Math.sin(angle) * dangerRadius * 0.32,
            boss.body.x + Math.cos(angle) * dangerRadius * 0.86,
            boss.body.y + Math.sin(angle) * dangerRadius * 0.86,
          );
        }
        break;
      }
      case "qiSeal": {
        const color = battlefield.color;
        const radius = 54 + pulse * 18;
        graphics.lineStyle(3, color, 0.26 + pulse * 0.18);
        graphics.strokeCircle(this.player.body.x, this.player.body.y, radius);
        graphics.lineStyle(2, color, 0.18 + pulse * 0.12);
        graphics.lineBetween(
          this.player.body.x - radius * 0.72,
          this.player.body.y,
          this.player.body.x + radius * 0.72,
          this.player.body.y,
        );
        graphics.lineBetween(
          this.player.body.x,
          this.player.body.y - radius * 0.52,
          this.player.body.x,
          this.player.body.y + radius * 0.52,
        );
        graphics.strokeCircle(boss.body.x, boss.body.y, dangerRadius * 0.58);
        break;
      }
    }
  }

  private updateNightlordPositioningPressure(
    boss: Enemy,
    battlefield: ReturnType<WaveManager["getNightlordBattlefieldRuntime"]>,
    time: number,
    dangerRadius: number,
  ) {
    const pressure = battlefield.positioningPressure;
    const isInkCutPressure = pressure.id === "inkCutLanes" && boss.kind === "inkBladeNightlord";
    const isBloodMoonRingPressure = pressure.id === "heavyMoonRing" && boss.kind === "bloodMoonGeneral";
    const isQiSealAnchorPressure = pressure.id === "qiSealAnchor" && boss.kind === "emptyTempleAbbot";
    if (!isInkCutPressure && !isBloodMoonRingPressure && !isQiSealAnchorPressure) return;

    const intervalMs = Math.max(
      1100,
      Math.round(pressure.intervalMs / Math.max(0.8, battlefield.effectiveBattlefieldPulseMultiplier)),
    );
    if (time < this.nextNightlordArenaHazardAt) return;

    this.nextNightlordArenaHazardAt = time + intervalMs;
    if (isInkCutPressure) {
      this.spawnInkBladeCutLanePressure(boss, pressure, dangerRadius);
    } else if (isBloodMoonRingPressure) {
      this.spawnBloodMoonRingPressure(boss, pressure, dangerRadius);
    } else {
      this.spawnEmptyTempleQiSealAnchorPressure(boss, pressure, dangerRadius);
    }
  }

  private spawnInkBladeCutLanePressure(
    boss: Enemy,
    pressure: ReturnType<WaveManager["getNightlordBattlefieldRuntime"]>["positioningPressure"],
    dangerRadius: number,
  ) {
    const laneCount = Math.max(1, boss.bossPhase >= 3 ? pressure.laneCount : pressure.laneCount - 1);
    const laneLength = Math.max(260, Math.min(620, dangerRadius * 1.55));
    const baseAngle = boss.facing + (boss.bossPhase >= 3 ? Math.PI / 5 : Math.PI / 9);
    const graphics = this.add.graphics().setDepth(30);
    const lanes: Array<{ ax: number; ay: number; bx: number; by: number }> = [];

    graphics.lineStyle(Math.max(8, pressure.laneWidth * 0.72), 0x11100e, 0.2);
    for (let index = 0; index < laneCount; index++) {
      const offset = index - (laneCount - 1) / 2;
      const angle = baseAngle + offset * 0.42;
      const ax = boss.body.x - Math.cos(angle) * laneLength * 0.5;
      const ay = boss.body.y - Math.sin(angle) * laneLength * 0.5;
      const bx = boss.body.x + Math.cos(angle) * laneLength * 0.5;
      const by = boss.body.y + Math.sin(angle) * laneLength * 0.5;
      graphics.lineBetween(ax, ay, bx, by);
      lanes.push({ ax, ay, bx, by });
    }

    graphics.lineStyle(2, 0x6f5fd6, 0.58);
    for (const lane of lanes) {
      graphics.lineBetween(lane.ax, lane.ay, lane.bx, lane.by);
    }
    this.vfx.showStatusText(boss.body.x, boss.body.y - 106, pressure.label, "#c9c2ff");

    this.tweens.add({
      targets: graphics,
      alpha: 0,
      duration: pressure.warningMs + 160,
      onComplete: () => graphics.destroy(),
    });
    this.time.delayedCall(pressure.warningMs, () => this.applyInkBladeCutLanePressure(boss, lanes, pressure));
  }

  private applyInkBladeCutLanePressure(
    boss: Enemy,
    lanes: ReadonlyArray<{ ax: number; ay: number; bx: number; by: number }>,
    pressure: ReturnType<WaveManager["getNightlordBattlefieldRuntime"]>["positioningPressure"],
  ) {
    if (boss.state === "dead" || this.gameOver || this.player.state === "dead") return;

    const playerX = this.player.body.x;
    const playerY = this.player.body.y;
    const hit = lanes.some(
      (lane) => this.getDistanceToSegment(playerX, playerY, lane.ax, lane.ay, lane.bx, lane.by) <= pressure.laneWidth,
    );
    if (!hit) {
      this.vfx.showStatusText(playerX, playerY - 42, "Lane clear", "#8fc7d8");
      return;
    }

    const now = this.time.now;
    if (now < this.player.invulnerableUntil) {
      this.player.counterUntil = now + 520;
      this.vfx.showCounterText(playerX, playerY, "Lane dodge");
      return;
    }

    const damage = Math.max(1, Math.round(pressure.damage * (1 + (boss.bossPhase - 1) * 0.25)));
    const poiseDamage = Math.max(1, Math.round(pressure.poiseDamage * (1 + (boss.bossPhase - 1) * 0.18)));
    const previousHealth = Math.max(0, this.player.health);
    const appliedDamage = Math.min(previousHealth, damage);
    this.player.health = Math.max(0, this.player.health - damage);
    this.player.poise = Math.max(0, this.player.poise - poiseDamage);
    if (appliedDamage > 0) this.player.lastDamageTakenAt = now;
    this.recordNightlordPlayerHit(boss, null, appliedDamage, "inkCutLane");
    this.handlePlayerDamaged(boss, appliedDamage);
    this.vfx.showDamageText(playerX, playerY, appliedDamage, "player");
    this.vfx.showStatusText(playerX, playerY - 52, "Ink Cut lane", "#ff765f");
    this.player.tint(0x11100e, 120);
    this.cameras.main.shake(60, 0.0022);
    audio.play("impact-flesh", this.soundAt(playerX, 0.58));
    if (this.player.health <= 0) {
      this.player.state = "dead";
      this.player.setVelocity(0, 0);
      this.endRunDefeated("Ink Cut lane");
    } else if (this.player.poise <= 0 && this.player.state !== "stagger") {
      this.player.state = "stagger";
      this.vfx.addStaggerMarkPlayer(this.player);
    }
    this.hudDirty = true;
  }

  private spawnBloodMoonRingPressure(
    boss: Enemy,
    pressure: ReturnType<WaveManager["getNightlordBattlefieldRuntime"]>["positioningPressure"],
    dangerRadius: number,
  ) {
    const ringRadius = Math.max(118, Math.min(292, dangerRadius * (0.46 + boss.bossPhase * 0.035)));
    const bandWidth = Math.max(42, pressure.laneWidth);
    const innerRadius = Math.max(48, ringRadius - bandWidth * 0.58);
    const outerRadius = ringRadius + bandWidth * 0.58;
    const graphics = this.add.graphics().setDepth(30);
    const color = 0xb94a3d;

    graphics.lineStyle(bandWidth, color, 0.16);
    graphics.strokeCircle(boss.body.x, boss.body.y, ringRadius);
    graphics.lineStyle(4, color, 0.62);
    graphics.strokeCircle(boss.body.x, boss.body.y, innerRadius);
    graphics.strokeCircle(boss.body.x, boss.body.y, outerRadius);
    graphics.lineStyle(2, 0xf3dfab, 0.35);
    for (let index = 0; index < 8; index++) {
      const angle = boss.facing + (index * Math.PI * 2) / 8;
      graphics.lineBetween(
        boss.body.x + Math.cos(angle) * innerRadius,
        boss.body.y + Math.sin(angle) * innerRadius,
        boss.body.x + Math.cos(angle) * outerRadius,
        boss.body.y + Math.sin(angle) * outerRadius,
      );
    }
    this.vfx.showStatusText(boss.body.x, boss.body.y - outerRadius * 0.42, pressure.label, "#ffb08a");

    this.tweens.add({
      targets: graphics,
      alpha: 0,
      duration: pressure.warningMs + 180,
      onComplete: () => graphics.destroy(),
    });
    this.time.delayedCall(pressure.warningMs, () =>
      this.applyBloodMoonRingPressure(boss, innerRadius, outerRadius, pressure),
    );
  }

  private applyBloodMoonRingPressure(
    boss: Enemy,
    innerRadius: number,
    outerRadius: number,
    pressure: ReturnType<WaveManager["getNightlordBattlefieldRuntime"]>["positioningPressure"],
  ) {
    if (boss.state === "dead" || this.gameOver || this.player.state === "dead") return;

    const playerX = this.player.body.x;
    const playerY = this.player.body.y;
    const distance = Phaser.Math.Distance.Between(playerX, playerY, boss.body.x, boss.body.y);
    const hit = distance >= innerRadius && distance <= outerRadius;
    if (!hit) {
      this.vfx.showStatusText(playerX, playerY - 42, "Moon ring clear", "#8fc7d8");
      return;
    }

    const now = this.time.now;
    if (now < this.player.invulnerableUntil) {
      this.player.counterUntil = now + 620;
      this.vfx.showCounterText(playerX, playerY, "Ring dodge");
      return;
    }

    const phaseScalar = 1 + (boss.bossPhase - 1) * 0.28;
    const damage = Math.max(1, Math.round(pressure.damage * phaseScalar));
    const poiseDamage = Math.max(1, Math.round(pressure.poiseDamage * (1 + (boss.bossPhase - 1) * 0.22)));
    const previousHealth = Math.max(0, this.player.health);
    const appliedDamage = Math.min(previousHealth, damage);
    this.player.health = Math.max(0, this.player.health - damage);
    this.player.poise = Math.max(0, this.player.poise - poiseDamage);
    if (appliedDamage > 0) this.player.lastDamageTakenAt = now;
    this.recordNightlordPlayerHit(boss, null, appliedDamage, "heavyMoonRing");
    this.handlePlayerDamaged(boss, appliedDamage);
    this.vfx.showDamageText(playerX, playerY, appliedDamage, "player");
    this.vfx.showStatusText(playerX, playerY - 52, "Heavy Moon ring", "#ff765f");
    this.player.tint(0x6b2320, 120);
    this.cameras.main.shake(90, 0.003);
    audio.play("impact-flesh", this.soundAt(playerX, 0.68));
    if (this.player.health <= 0) {
      this.player.state = "dead";
      this.player.setVelocity(0, 0);
      this.endRunDefeated("Heavy Moon ring");
    } else if (this.player.poise <= 0 && this.player.state !== "stagger") {
      this.player.state = "stagger";
      this.vfx.addStaggerMarkPlayer(this.player);
    }
    this.hudDirty = true;
  }

  private spawnEmptyTempleQiSealAnchorPressure(
    boss: Enemy,
    pressure: ReturnType<WaveManager["getNightlordBattlefieldRuntime"]>["positioningPressure"],
    dangerRadius: number,
  ) {
    const anchorRadius = Math.max(78, Math.min(188, dangerRadius * (0.28 + boss.bossPhase * 0.018)));
    const anchorX = this.player.body.x;
    const anchorY = this.player.body.y;
    const graphics = this.add.graphics().setDepth(30);
    const color = 0xd8bd83;

    graphics.fillStyle(color, 0.055);
    graphics.fillCircle(anchorX, anchorY, anchorRadius);
    graphics.lineStyle(Math.max(4, pressure.laneWidth * 0.1), color, 0.48);
    graphics.strokeCircle(anchorX, anchorY, anchorRadius);
    graphics.lineStyle(2, color, 0.34);
    graphics.strokeCircle(anchorX, anchorY, anchorRadius * 0.58);
    graphics.lineBetween(anchorX - anchorRadius * 0.72, anchorY, anchorX + anchorRadius * 0.72, anchorY);
    graphics.lineBetween(anchorX, anchorY - anchorRadius * 0.72, anchorX, anchorY + anchorRadius * 0.72);
    graphics.lineStyle(3, 0xf3dfab, 0.28);
    graphics.lineBetween(boss.body.x, boss.body.y, anchorX, anchorY);
    for (let index = 0; index < 6; index++) {
      const angle = boss.facing + (index * Math.PI * 2) / 6;
      graphics.lineBetween(
        anchorX + Math.cos(angle) * anchorRadius * 0.34,
        anchorY + Math.sin(angle) * anchorRadius * 0.34,
        anchorX + Math.cos(angle) * anchorRadius * 0.92,
        anchorY + Math.sin(angle) * anchorRadius * 0.92,
      );
    }
    this.vfx.showStatusText(anchorX, anchorY - anchorRadius * 0.52, pressure.label, "#d8bd83");

    this.tweens.add({
      targets: graphics,
      alpha: 0,
      duration: pressure.warningMs + 180,
      onComplete: () => graphics.destroy(),
    });
    this.time.delayedCall(pressure.warningMs, () =>
      this.applyEmptyTempleQiSealAnchorPressure(boss, anchorX, anchorY, anchorRadius, pressure),
    );
  }

  private applyEmptyTempleQiSealAnchorPressure(
    boss: Enemy,
    anchorX: number,
    anchorY: number,
    anchorRadius: number,
    pressure: ReturnType<WaveManager["getNightlordBattlefieldRuntime"]>["positioningPressure"],
  ) {
    if (boss.state === "dead" || this.gameOver || this.player.state === "dead") return;

    const playerX = this.player.body.x;
    const playerY = this.player.body.y;
    const distance = Phaser.Math.Distance.Between(playerX, playerY, anchorX, anchorY);
    if (distance > anchorRadius) {
      this.vfx.showStatusText(playerX, playerY - 42, "Anchor clear", "#8fc7d8");
      return;
    }

    const now = this.time.now;
    if (now < this.player.invulnerableUntil) {
      this.player.counterUntil = now + 560;
      this.vfx.showCounterText(playerX, playerY, "Anchor dodge");
      return;
    }

    const phaseScalar = 1 + (boss.bossPhase - 1) * 0.22;
    const qiDrain = Math.min(
      this.player.qi,
      Math.max(8, Math.round((pressure.poiseDamage + boss.bossPhase * 4) * phaseScalar)),
    );
    if (qiDrain > 0) {
      this.player.qi = Math.max(0, this.player.qi - qiDrain);
      this.vfx.showStatusText(playerX, playerY - 58, `Qi -${Math.round(qiDrain)}`, "#d8bd83");
    }

    const poiseDamage = Math.max(1, Math.round(pressure.poiseDamage * phaseScalar));
    this.player.poise = Math.max(0, this.player.poise - poiseDamage);
    const qiBroken = this.player.qi <= 0 || qiDrain <= 0;
    const damage = qiBroken ? Math.max(1, Math.round(Math.max(1, pressure.damage) * phaseScalar)) : 0;
    const previousHealth = Math.max(0, this.player.health);
    const appliedDamage = Math.min(previousHealth, damage);
    this.player.health = Math.max(0, this.player.health - damage);
    if (appliedDamage > 0) {
      this.player.lastDamageTakenAt = now;
      this.recordNightlordPlayerHit(boss, null, appliedDamage, "qiSealAnchor");
      this.handlePlayerDamaged(boss, appliedDamage);
      this.vfx.showDamageText(playerX, playerY, appliedDamage, "player");
    }
    this.vfx.showStatusText(playerX, playerY - 30, "Qi seal anchor", qiBroken ? "#ffb08a" : "#d8bd83");
    this.player.tint(0xd8bd83, 120);
    this.cameras.main.shake(qiBroken ? 90 : 58, qiBroken ? 0.0028 : 0.0018);
    audio.play("impact-guard", this.soundAt(playerX, qiBroken ? 0.66 : 0.48));
    if (this.player.health <= 0) {
      this.player.state = "dead";
      this.player.setVelocity(0, 0);
      this.endRunDefeated("Qi seal anchor");
    } else if (this.player.poise <= 0 && this.player.state !== "stagger") {
      this.player.state = "stagger";
      this.vfx.addStaggerMarkPlayer(this.player);
    }
    this.hudDirty = true;
  }

  private getDistanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    if (lengthSq <= 0.001) return Phaser.Math.Distance.Between(px, py, ax, ay);

    const t = Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / lengthSq, 0, 1);
    return Phaser.Math.Distance.Between(px, py, ax + dx * t, ay + dy * t);
  }

  private getActiveNightlordBattlefieldRuntime() {
    return this.waveMgr.getRunHudState().isNightlord ? this.waveMgr.getNightlordBattlefieldRuntime() : null;
  }

  private getNightlordArenaGraphics(): Phaser.GameObjects.Graphics {
    if (!this.nightlordArenaGraphics) {
      this.nightlordArenaGraphics = this.add.graphics().setDepth(22);
    }
    return this.nightlordArenaGraphics;
  }

  private destroyNightlordArenaAtmosphere() {
    if (!this.nightlordArenaGraphics) return;
    this.nightlordArenaGraphics.destroy();
    this.nightlordArenaGraphics = null;
    this.nextNightlordArenaPulseAt = 0;
    this.nextNightlordArenaHazardAt = 0;
  }

  private getNightlordArenaColor(boss: Enemy, routeColors: readonly number[]): number {
    const routeColor = routeColors.length > 0 ? routeColors[(boss.bossPhase - 1) % routeColors.length] : null;
    if (routeColor !== null && boss.bossPhase >= 2) return routeColor;
    switch (boss.kind) {
      case "inkBladeNightlord":
        return 0x6f5fd6;
      case "bloodMoonGeneral":
        return 0xb94a3d;
      case "emptyTempleAbbot":
        return 0xd8bd83;
      default:
        return 0xd44a2e;
    }
  }

  private endRunDefeated(reason: string) {
    if (this.gameOver) return;

    const relicAward = this.waveMgr.recordRunRelicProgress(false);
    this.finalizeRunEnd(false, reason, relicAward.summary);
    this.gameOver = true;
    this.hudDirty = true;
    audio.play("defeat", this.soundAt(this.player.body.x));
    audio.play(this.getPlayerDeathCrySoundId(), this.soundAt(this.player.body.x, 0.76));
  }

  private finalizeRunEnd(cleared: boolean, title: string, relicSummary: string): string {
    if (!cleared) this.recordNightlordDeathReason(title);
    this.refreshProgressionIntegrations();
    const scoreInput = this.createRunScoreInput(cleared);
    const score = computeRunScore(scoreInput);
    this.lastRunScore = score;
    if (score.overall.grade === "S") {
      audio.play("recap-grade-S", { volume: 0.86, ignoreThrottle: true });
    } else if (score.overall.grade === "A") {
      audio.play("recap-grade-A", { volume: 0.78, ignoreThrottle: true });
    }
    const nightlord = this.waveMgr.getNightlordHudState();
    const sect = SectBuildConfigs[this.player.sectId];
    const earnedRelics = this.extractEarnedRelicLabels(relicSummary);
    const buildIdentity = this.createBuildIdentityHudState(
      createSkillSynergyState(this.player.skillBar),
      this.createChainHudState(this.time.now),
    );

    // 生成失败叙事（如果失败）
    const defeatNarrative = !cleared
      ? generateDefeatNarrative({
          defeatedBy: this.categorizeDeathCause(title),
          nightlordId: nightlord.id,
          healthRatio: this.player.health / this.player.maxHealth,
          survivalTimeMs: this.time.now - this.runCombatStats.startedAtMs,
        })
      : undefined;
    const failureRecapLine = !cleared ? this.createNightlordFailureRecapLine(title) : "";
    const deathNarrative = defeatNarrative
      ? [defeatNarrative.story, defeatNarrative.recommendation, failureRecapLine]
          .filter((line) => line.length > 0)
          .join("\n\n")
      : undefined;

    const recap = buildRunRecapData({
      cleared,
      deathReason: cleared ? undefined : title,
      deathNarrative,
      selectedRouteIds: this.waveMgr.getSelectedRouteIds(),
      routeLabels: this.waveMgr.getRunRouteLabels(),
      insightIds: this.player.martialInsights,
      activeTriggerIds: this.getActiveTriggerIds(),
      activeHybridLabels: this.getActiveHybridLabels(),
      sectLabel: sect.label,
      sectRole: sect.combatRole,
      weaponLabel: WeaponConfigs[this.player.weapon].label,
      ultimateLabel: this.ultimateConfig?.label ?? "未启用绝学",
      buildIdentity,
      nightlordId: nightlord.id,
      highlightMoments: getTopHighlights(this.highlightState, 5),
      overallGrade: score.overall.grade,
      earnedRelicLabels: earnedRelics,
      relicSummary,
    });
    this.lastRunRecap = recap;
    this.recordRunHistory(cleared, score.overall.grade);
    const dailyChallengeStatus = recordDailyChallengeAttempt(getSelectedDailyChallenge(), cleared, score.overall.grade);
    if (cleared || this.runCombatStats.itemsUsed >= 5 || this.runCombatStats.perfectParryCount >= 10) {
      markWeeklyChallengeComplete();
    }
    const message = this.buildRunEndMessage(title, relicSummary, cleared);
    this.message = [this.appendRunRecapStoryMessage(message, recap, score), dailyChallengeStatus?.statusLine ?? ""]
      .filter((line) => line.length > 0)
      .join("\n");
    this.hudDirty = true;
    return this.message;
  }

  private createRunScoreInput(cleared: boolean): RunScoreInput {
    const skillAttempts = Math.max(1, this.runCombatStats.skillUses);
    const dodgeAttempts = Math.max(1, this.runCombatStats.dodgeAttempts);
    const blockAttempts = Math.max(1, this.runCombatStats.blockAttempts);
    return {
      totalDamageDealt: this.runCombatStats.totalDamageDealt,
      criticalHitCount: this.runCombatStats.criticalHitCount,
      skillHitRate: Math.min(1, this.runCombatStats.skillHits / skillAttempts),
      damageTaken: this.runCombatStats.damageTaken,
      nearDeathCount: this.runCombatStats.nearDeathCount,
      effectiveBlockRate: Math.min(1, this.runCombatStats.effectiveBlocks / blockAttempts),
      perfectDodgeCount: this.runCombatStats.perfectDodgeCount,
      dodgeSuccessRate: Math.min(1, this.runCombatStats.dodgeSuccesses / dodgeAttempts),
      distanceMoved: this.runDistanceMoved,
      insightSynergyCount: this.player.martialInsights.length,
      hybridActiveCount: this.getActiveHybridLabels().length,
      routeCompletionCount: this.waveMgr.selectedRouteCount,
      totalRoutes: RunEncounterCount,
      nightlordDefeated: cleared,
      totalTimeMs: Math.max(0, this.time.now - this.runCombatStats.startedAtMs),
    };
  }

  private appendRunRecapMessage(baseMessage: string, recap: RunRecapData, score: RunScoreBreakdown): string {
    const highlights =
      recap.highlightMoments.length > 0
        ? `高光: ${recap.highlightMoments
            .slice(0, 3)
            .map((moment) => `${moment.icon}${moment.label}`)
            .join(" / ")}`
        : "高光: 暂无";
    const hybrids = recap.hybridLabels.length > 0 ? `杂交: ${recap.hybridLabels.join(" / ")}` : "杂交: 未成型";
    const buildFantasy =
      recap.buildFantasyLabels.length > 0
        ? `打法: ${recap.buildFantasyLabels.slice(0, 4).join(" / ")}`
        : "打法: 未定型";
    const social = computeAsyncSocialStats();
    const coopLines = this.isNetworkPlaytestMode() ? getCoopSummary(this.coopState).slice(0, 2) : [];
    return [
      baseMessage,
      `评分 ${score.overall.grade} ${score.overall.score} · 输出${score.offense.grade} 生存${score.survival.grade} 机动${score.mobility.grade} 构筑${score.build.grade}`,
      `构筑: ${recap.buildName} · ${buildFantasy} · ${hybrids}`,
      highlights,
      recap.deathNarrative ?? "",
      recap.nextRunSuggestion ?? "",
      `本周挑战: ${social.weeklyChallenge.completed ? "已完成" : social.weeklyChallenge.label}`,
      ...coopLines,
    ]
      .filter((line) => line.length > 0)
      .join("\n");
  }

  private appendRunRecapStoryMessage(baseMessage: string, recap: RunRecapData, score: RunScoreBreakdown): string {
    const formatList = (labels: readonly string[], fallback: string, limit: number) => {
      if (labels.length === 0) return fallback;
      const visible = labels.slice(0, limit).join(" / ");
      return labels.length > limit ? `${visible} +${labels.length - limit}` : visible;
    };
    const trimLine = (value: string, maxChars = 68) => {
      const compact = value.replace(/\s+/g, " ").trim();
      return compact.length > maxChars ? `${compact.slice(0, maxChars)}...` : compact;
    };
    const highlightLines =
      recap.highlightMoments.length > 0
        ? recap.highlightMoments
            .slice(0, 4)
            .map((moment) => `高光: ${moment.icon}${moment.label} - ${trimLine(moment.description, 48)}`)
        : ["高光: 暂无"];
    const buildFantasy = formatList(recap.buildFantasyLabels, "未定型", 4);
    const social = computeAsyncSocialStats();
    const coopLines = this.isNetworkPlaytestMode() ? getCoopSummary(this.coopState).slice(0, 2) : [];

    return [
      baseMessage,
      `评分 ${score.overall.grade} ${score.overall.score} · 输出${score.offense.grade} 生存${score.survival.grade} 机动${score.mobility.grade} 构筑${score.build.grade}`,
      `身份: ${recap.sectLabel} · ${recap.sectRole} · ${recap.weaponLabel} · 绝学 ${recap.ultimateLabel}`,
      `构筑: ${recap.buildName} · 打法 ${buildFantasy} · 顿悟 ${formatList(recap.insightLabels, "暂无", 4)}`,
      `成型: ${recap.buildIdentityLine} · ${trimLine(recap.buildIdentityBehaviorLine, 56)}`,
      `压力点: ${trimLine(recap.buildIdentityPressureLine, 58)} · ${trimLine(recap.buildIdentityNextDecisionLine, 48)}`,
      `触发: ${formatList(recap.triggerLabels, "无", 3)} · 杂交: ${formatList(recap.hybridLabels, "未成型", 3)}`,
      `夜主: ${recap.nightlordLabel} · ${recap.nightlordMechanic}`,
      `路线回声: ${formatList(recap.routeEchoes, "暂无", 3)}`,
      ...highlightLines,
      recap.deathNarrative ?? "",
      recap.nextRunSuggestion ?? "",
      `夜主记忆: ${trimLine(recap.nightlordMemoryLine, 58)}`,
      `长期追求: ${social.longTermPursuit.label} · ${social.longTermPursuit.progress}`,
      social.weeklyStatusLine,
      ...coopLines,
    ]
      .filter((line) => line.length > 0)
      .join("\n");
  }

  private recordRunHistory(cleared: boolean, grade: RunScoreBreakdown["overall"]["grade"]) {
    try {
      recordRunToHistory({
        cleared,
        insightIds: this.player.martialInsights,
        routeIds: this.waveMgr.getSelectedRouteIds(),
        nightlordId: this.waveMgr.getNightlordHudState().id,
        grade,
        depthTier: this.waveMgr.selectedRouteCount,
        dateLabel: new Date().toLocaleDateString(),
      });
    } catch {
      // localStorage can be unavailable in embedded test contexts.
    }
  }

  private extractEarnedRelicLabels(summary: string): string[] {
    if (!summary.includes("解锁")) return [];
    return summary
      .split(/[，,。.\n]/)
      .filter((part) => part.includes("解锁"))
      .map((part) => part.trim())
      .slice(0, 3);
  }

  private buildRunEndMessage(title: string, summary: string, cleared: boolean): string {
    return [
      title,
      this.waveMgr.getNightlordFinaleContext(cleared, title, this.getNightlordCombatRecapLine()),
      summary,
      this.waveMgr.getRunTuningLine(this.time.now),
    ]
      .filter((line) => line.length > 0)
      .join("\n");
  }

  private getNightlordHudCues(
    boss: Enemy | undefined,
    activeSpecial: BossSpecialMoveRuntime | null,
    now: number,
    isNightlord: boolean,
  ): NightlordHudCues {
    const battlefield = isNightlord ? this.waveMgr.getNightlordBattlefieldRuntime() : null;
    if (!isNightlord || !boss) {
      return {
        battlefieldId: battlefield?.id ?? "",
        bossPhase: 0,
        phaseLabel: "",
        routeEchoLabel: "",
        counterplayLabel: "",
        punishLabel: "",
        trialCalibrationLabel: "",
      };
    }

    const phaseHeadline = this.waveMgr.getNightlordPhaseCueRuntime(boss.bossPhase).headline;
    const commercialPhase = getNightlordCommercialPhaseDesign(this.waveMgr.getNightlordHudState().id, boss.bossPhase);
    const phaseDisplayLabel = phaseHeadline.includes("·")
      ? (phaseHeadline.split("·").pop()?.trim() ?? phaseHeadline)
      : phaseHeadline;

    return {
      battlefieldId: battlefield?.id ?? "",
      bossPhase: boss.bossPhase,
      phaseLabel: `P${boss.bossPhase} · ${commercialPhase?.phaseLabel ?? phaseDisplayLabel}`,
      routeEchoLabel: this.formatNightlordRouteEchoHudLabel(),
      counterplayLabel: this.formatNightlordCounterplayHudLabel(boss, activeSpecial),
      punishLabel: this.formatNightlordPunishHudLabel(boss, activeSpecial, now),
      trialCalibrationLabel: this.formatNightlordTrialCalibrationHudLabel(),
    };
  }

  private formatNightlordTrialCalibrationHudLabel(): string {
    if (!this.nightlordCombatStats.trialId) return "";
    const stats = this.getNightlordCombatStatsSnapshot();
    const calibration = stats.trialCalibration;
    const riskLabel = calibration.riskLevel === "hot" ? "热" : calibration.riskLevel === "watch" ? "观" : "稳";
    return `试炼${riskLabel}: 反制${Math.round(calibration.counterRate * 100)}% / 破绽${Math.round(
      calibration.punishConversionRate * 100,
    )}% / 伤${stats.playerDamageTaken}`;
  }

  private formatNightlordRouteEchoHudLabel(): string {
    const nightlord = this.waveMgr.getNightlordHudState();
    const pressure = this.waveMgr.getNightlordRoutePressureRuntime();
    const memoryLabel = this.getNightlordRouteMemoryHudLabel(nightlord.id);
    const pressureLabels = [
      pressure.addSpawnCount > 0 ? `援兵加压+${pressure.addSpawnCount}` : "",
      pressure.specialCooldownMultiplier < 0.98
        ? "绝技更近"
        : pressure.specialCooldownMultiplier > 1.02
          ? "绝技放缓"
          : "",
      pressure.battlefieldPulseMultiplier > 1.04 ? "场压更频" : "",
      pressure.followupRadiusMultiplier > 1.04 ? "追击更大" : "",
      pressure.followupDamageMultiplier > 1.04 ? "追击更痛" : "",
      pressure.followupQiDrainMultiplier > 1.04 ? "封息更重" : "",
      pressure.punishWindowMultiplier < 0.98 ? "破绽更短" : "",
    ].filter((label) => label.length > 0);
    const compactLabels = [memoryLabel, ...pressureLabels].filter((label) => label.length > 0).slice(0, 3);
    return compactLabels.length > 0 ? `路线: ${compactLabels.join(" / ")}` : "";
  }

  private getNightlordRouteMemoryHudLabel(nightlordId: NightlordId): string {
    if (nightlordId === "inkBlade" && this.waveMgr.hasSelectedRouteNode("ferryCrossing")) return "渡口斜袭";
    if (nightlordId === "bloodMoonGeneral" && this.waveMgr.hasSelectedRouteNode("oreCave")) return "矿洞外震";
    if (nightlordId === "emptyTempleAbbot" && this.waveMgr.hasSelectedRouteNode("graveField")) return "乱葬显封";
    return "";
  }

  private formatNightlordCounterplayHudLabel(boss: Enemy, activeSpecial: BossSpecialMoveRuntime | null): string {
    const special = activeSpecial ?? getBossSpecialMoveForKind(boss.kind);
    if (!special) return "";

    const tuning = this.getNightlordCounterplayTuning(boss, special);
    const actionLabel = this.formatBossCounterIntentLabel(special);
    const buildLabel = tuning.labels.length > 0 ? `构筑: ${tuning.labels.slice(0, 2).join("+")}` : "";
    return [actionLabel, buildLabel].filter((label) => label.length > 0).join(" / ");
  }

  private formatBossCounterIntentLabel(special: BossSpecialMoveRuntime): string {
    switch (special.counterWindow) {
      case "parry":
        return "该防/弹反";
      case "dodge":
        return "该闪";
      case "guard":
        return "该守";
    }
  }

  private formatNightlordPunishHudLabel(
    boss: Enemy,
    activeSpecial: BossSpecialMoveRuntime | null,
    now: number,
  ): string {
    const punishMs = Math.max(0, Math.round(boss.bossPunishUntil - now));
    if (punishMs > 0) {
      return `破绽 ${this.formatShortSeconds(punishMs)} 伤x${boss.bossPunishDamageMultiplier.toFixed(2)} 势x${boss.bossPunishPoiseMultiplier.toFixed(2)}`;
    }

    const comboMs = Math.max(0, Math.round(boss.bossComboUntil - now));
    if (boss.bossComboFollowup && comboMs > 0) {
      return `追击 ${boss.bossComboLabel || boss.bossComboFollowup} ${this.formatShortSeconds(comboMs)}`;
    }

    if (activeSpecial) return `出招 ${activeSpecial.label}`;

    const nextSpecialMs = Math.max(0, Math.round(boss.nextBossSpecialAt - now));
    return nextSpecialMs > 0 && nextSpecialMs <= 3000 ? `绝技 ${this.formatShortSeconds(nextSpecialMs)}` : "";
  }

  private formatShortSeconds(ms: number): string {
    return `${Math.max(1, Math.ceil(ms / 100)) / 10}s`;
  }

  private getLocalMultiplayerHudState(): HudState["simulation"] {
    if (this.localMultiplayer) {
      return {
        ...this.localMultiplayer.telemetry,
        poiStates: this.localMultiplayer.poiStates
          .filter((poi) => poi.status !== "open")
          .slice(0, 4)
          .map((poi) => ({
            id: poi.id,
            label: poi.label,
            status: poi.status,
            pressure: poi.pressure,
            ownerFaction: poi.ownerFaction,
          })),
      };
    }

    return {
      active: false,
      totalCount: 0,
      aliveCount: 0,
      alliedAliveCount: 0,
      rivalAliveCount: 0,
      averageDistanceToHuman: null,
      averageDistanceToNextFight: null,
      averageDistanceToObjective: null,
      averageDistanceToSafeZoneEdge: null,
      circlePressureDeaths: 0,
      poiArrivals: 0,
      convergedAliveCount: 0,
      openPoiCount: 0,
      allyControlledPoiCount: 0,
      rivalControlledPoiCount: 0,
      contestedPoiCount: 0,
      averageHumanDistanceToContestedPoi: null,
      poiStates: [],
    };
  }

  private getMultiplayerDebugHudState(): MultiplayerDebugHudState {
    if (this.multiplayerClient) return this.multiplayerClient.getHudState();

    return {
      active: false,
      playtestMode: this.multiplayerDebugConfig?.playtestMode ?? false,
      status: "disabled",
      url: this.multiplayerDebugConfig?.url ?? "",
      clientId: this.multiplayerDebugConfig?.clientId ?? "",
      sessionId: this.multiplayerDebugConfig?.sessionId ?? "",
      playerId: null,
      matchId: null,
      matchStatus: null,
      tick: null,
      serverTimeMs: null,
      playerCount: 0,
      aliveCount: 0,
      readyCount: 0,
      canStart: false,
      localReady: false,
      claimedPoiCount: 0,
      contestedPoiCount: 0,
      safeZonePhase: null,
      safeZoneRadius: null,
      lastEvent: null,
      lastError: null,
      lastPongLatencyMs: null,
      reconnectEnabled: this.multiplayerDebugConfig?.reconnectEnabled ?? false,
      reconnectAttempt: 0,
      reconnectCount: 0,
      reconnectRecoveredCount: 0,
      lastReconnectDelayMs: null,
      nextReconnectDelayMs: null,
      lastDisconnectReason: null,
      lastWelcomeRecovered: false,
      networkReport: {
        visible: false,
        level: "stable",
        severity: "info",
        reason: "stable",
        label: "同步稳定",
        detail: null,
        actionLabel: null,
        nextReconnectDelayMs: null,
        recoveredCount: 0,
        correctionDistance: null,
        correctionMode: null,
        averageSnapshotIntervalMs: null,
        snapshotJitterMs: null,
        remoteBufferHealth: null,
      },
      pendingInputCount: 0,
      pendingAttackCount: 0,
      lastSentInputSequence: 0,
      lastProcessedInputSequence: 0,
      lastSentAttackSequence: 0,
      lastProcessedAttackSequence: 0,
      lastRejectedAttackSequence: null,
      lastAttackRejectReason: null,
      lastAttackRejectCooldownUntilMs: null,
      lastSentLootSequence: 0,
      lastProcessedLootSequence: 0,
      lastSentItemSequence: 0,
      lastProcessedItemSequence: 0,
      lastSentReviveSequence: 0,
      lastProcessedReviveSequence: 0,
      lastSentRewardSequence: 0,
      lastProcessedRewardSequence: 0,
      pendingRewardOffer: null,
      teamReward: {
        pendingCount: 0,
        localPending: false,
        teammatePendingCount: 0,
        pendingPlayers: [],
        summaryLabel: null,
        replacementDecisionLabel: null,
        recentClaim: null,
      },
      localInventory: [],
      localResources: null,
      revivePressure: {
        downedCount: 0,
        readyCount: 0,
        nearestDownedPlayerId: null,
        nearestReviverPlayerId: null,
        nearestReviveDistance: null,
        reviveRadius: 72,
        reviveDelayMs: 1200,
        downedSpectateAfterMs: 30000,
        reviveHealthRatio: 0.45,
        shortestReviveAvailableInMs: null,
        shortestReviveWindowMs: null,
        pressureLevel: "none",
        pressureLabel: "Party stable",
        localCanReviveNow: false,
        localNearestDownedPlayerId: null,
        localNearestDownedDistance: null,
        localReviveHint: null,
      },
      nightlordCoopScaling: {
        playerCount: 0,
        extraPlayers: 0,
        bossHealthMultiplier: 1,
        bossPoiseMultiplier: 1,
        bossAttackDelayMultiplier: 1,
        appliedBossCount: 0,
        label: "Solo Nightlord baseline",
      },
      teammates: [],
      correctionCount: 0,
      lastCorrectionDistance: null,
      lastPredictionErrorDistance: null,
      lastCorrectionMode: null,
      effectiveCorrectionThreshold: 0,
      jitterPreset: this.multiplayerDebugConfig?.jitterPreset ?? "wifi",
      netQuality: "GOOD",
      netQualityReason: "warming",
      remoteInterpolationAdaptiveDelay: this.multiplayerDebugConfig?.remoteInterpolationAdaptiveDelay ?? false,
      remoteInterpolationBaseDelayMs: this.multiplayerDebugConfig?.remoteInterpolationDelayMs ?? 0,
      remoteInterpolationDelayMs: this.multiplayerDebugConfig?.remoteInterpolationDelayMs ?? 0,
      remoteInterpolationTargetDelayMs: this.multiplayerDebugConfig?.remoteInterpolationDelayMs ?? 0,
      remoteInterpolationBufferHitRatio: null,
      remoteInterpolationDegradedRatio: null,
      remoteInterpolationModeSampleCount: 0,
      remoteInterpolationPlayerCount: 0,
      remoteInterpolationEnemyCount: 0,
      remoteInterpolationEffectCount: 0,
      remoteInterpolationAverageBufferSize: 0,
      remoteInterpolationMode: null,
      remoteEnemyInterpolationMode: null,
      remoteEffectInterpolationMode: null,
      lastSnapshotIntervalMs: null,
      averageSnapshotIntervalMs: null,
      snapshotJitterMs: null,
      snapshotCadenceSampleCount: 0,
    };
  }

  renderGameToText(): string {
    if (!this.player) {
      return JSON.stringify({ mode: "booting" });
    }

    const playerBody = this.player.body.body as Phaser.Physics.Arcade.Body | undefined;
    const round = (value: number) => Math.round(value * 10) / 10;
    const roundNullable = (value: number | null) => (value === null ? null : round(value));
    const now = this.time.now;
    const boss = this.enemies.find((enemy) => enemy.isBoss && enemy.state !== "dead");
    const activeBossSpecial = boss ? getBossSpecialMoveById(boss.bossSpecialMove) : null;
    const runHud = this.waveMgr.getRunHudState();
    const nightTide = this.waveMgr.getNightTideHudState();
    const nightlord = this.waveMgr.getNightlordHudState();
    const calamity = this.waveMgr.getCalamityHudState();
    const mapMutation = this.waveMgr.getMapMutationHudState();
    const relicHud = this.waveMgr.getRelicHudState();
    const sectHud = this.waveMgr.getSectHudState();
    const runDiagnostics = this.waveMgr.getRunDiagnostics(now);
    const matchSummary = this.waveMgr.getMatchSummary(now);
    const runTuning = this.waveMgr.getRunTuningReport();
    const routeChoices = this.waveMgr.getMapRouteChoiceHudState();
    const rewardChoices = this.waveMgr.getMapRewardChoiceHudState();
    const routeOpportunities = this.waveMgr.getRouteOpportunityHudState();
    const biomeIdentity = this.waveMgr.getBiomeRouteIdentityHudState();
    const dailyChallenge = this.waveMgr.getDailyChallengeHudState();
    const nightlordObjective = this.waveMgr.getMapNightlordObjectiveHudState();
    const routeWager = this.waveMgr.getRouteWagerHudState();
    const nightlordBattlefield = runHud.isNightlord ? this.waveMgr.getNightlordBattlefieldRuntime() : null;
    const nightlordRoutePressure = runHud.isNightlord ? this.waveMgr.getNightlordRoutePressureRuntime() : null;
    const nightlordHudCues = this.getNightlordHudCues(boss, activeBossSpecial, now, runHud.isNightlord);
    const nightlordCommercialPhase =
      boss && runHud.isNightlord ? getNightlordCommercialPhaseDesign(nightlord.id, boss.bossPhase) : null;
    const skillSynergyState = createSkillSynergyState(this.player.skillBar);
    const chains = this.createChainHudState(now);
    const buildIdentity = this.createBuildIdentityHudState(skillSynergyState, chains);
    const safeZone = getSafeZoneSnapshot(this.safeZone, now);
    const safeZoneEdgeDistance = getDistanceFromSafeZoneEdge(safeZone, this.player.body.x, this.player.body.y);
    const safeZonePressure = getSafeZonePressureReadability(safeZone, this.player.body.x, this.player.body.y);
    const mapPings = this.createMapPings(
      safeZone,
      safeZoneEdgeDistance,
      routeChoices,
      rewardChoices,
      routeOpportunities,
      nightlordObjective,
      boss,
    );
    const mapDensity = this.createMapDensityTelemetryState(
      routeChoices,
      rewardChoices,
      routeOpportunities,
      nightlordObjective,
      safeZonePressure.severity,
    );
    this.syncFirstRunOnboardingContext(nightlordObjective, runHud.isNightlord);
    const onboarding = getFirstRunOnboardingSnapshot(this.firstRunOnboarding, {
      routeChoiceActive: routeChoices.active,
      nightlordObjectiveActive: nightlordObjective.active,
      isNightlord: runHud.isNightlord,
    });
    const localMultiplayer = this.localMultiplayer;
    const multiplayerDebug = this.multiplayerClient?.getTextSnapshot() ?? null;
    const multiplayerLobby = this.getMultiplayerLobbyHudState();
    const retention = this.createRetentionHudState(now);
    const asyncSocial = computeAsyncSocialStats();

    return JSON.stringify({
      coordinateSystem: "World origin is near arena center; +x right, +y down.",
      mode: this.gameOver ? "game_over" : this.resting ? "resting" : "combat",
      level: this.waveMgr.currentLevelIndex + 1,
      wave: this.waveMgr.waveNumber,
      totalWaves: this.waveMgr.totalWaveCount,
      run: runHud,
      nightTide,
      nightlord,
      calamity,
      mapMutation,
      relics: relicHud,
      sect: sectHud,
      skillSynergies: skillSynergyState.active,
      skillSynergyNextHints: skillSynergyState.nextHints,
      runDiagnostics,
      matchSummary,
      runTuning,
      routeChoices,
      rewardChoices,
      routeOpportunities,
      biomeIdentity,
      dailyChallenge,
      nightlordObjective,
      routeWager,
      nightlordBattlefield,
      nightlordRoutePressure,
      runTreasures: this.player.runTreasures.map(getRunTreasureLabel),
      runTreasureSlots: this.createRunTreasureSlotHudState(),
      runTreasureSynergies: getRunTreasureSynergyLabels(this.player.runTreasures),
      runTreasureSynergyDetails: getRunTreasureBuildDescriptions(this.player.runTreasures),
      runTreasureSetHints: getRunTreasureSetProgressLabels(this.player.runTreasures),
      runTreasureCapacity: MaxRunTreasureSlots,
      nightlordHudCues,
      nightlordCommercialPhase,
      buildIdentity,
      retention,
      asyncSocial,
      integrations: {
        triggers: this.getActiveTriggerIds(),
        hybrids: this.getActiveHybridLabels(),
        ultimate: this.ultimateConfig
          ? {
              id: this.ultimateConfig.id,
              label: this.ultimateConfig.label,
              charge: this.ultimateState.currentCharge,
              maxCharge: this.ultimateState.maxCharge,
              ready: this.ultimateState.isReady,
              cooldownMs: this.ultimateState.lastUsedAtMs
                ? Math.max(0, UltimateCooldownMs - (now - this.ultimateState.lastUsedAtMs))
                : 0,
            }
          : null,
        clutch: this.clutchState,
        chains: {
          parry: getChainReward(this.chainState, "perfectParry"),
          dodge: getChainReward(this.chainState, "perfectDodge"),
        },
        nightlordMechanic: this.getNightlordMechanicHudLabel(),
        runScore: this.lastRunScore,
        runRecap: this.lastRunRecap,
      },
      mapPings,
      mapDensity,
      onboarding,
      multiplayerDebug,
      multiplayerLobby,
      localMultiplayer: localMultiplayer
        ? {
            telemetry: {
              ...localMultiplayer.telemetry,
              averageDistanceToHuman: roundNullable(localMultiplayer.telemetry.averageDistanceToHuman),
              averageDistanceToNextFight: roundNullable(localMultiplayer.telemetry.averageDistanceToNextFight),
              averageDistanceToObjective: roundNullable(localMultiplayer.telemetry.averageDistanceToObjective),
              averageDistanceToSafeZoneEdge: roundNullable(localMultiplayer.telemetry.averageDistanceToSafeZoneEdge),
              averageHumanDistanceToContestedPoi: roundNullable(
                localMultiplayer.telemetry.averageHumanDistanceToContestedPoi,
              ),
            },
            poiStates: localMultiplayer.poiStates.map((poi) => ({
              id: poi.id,
              label: poi.label,
              kind: poi.kind,
              x: round(poi.x),
              y: round(poi.y),
              status: poi.status,
              pressure: poi.pressure,
              ownerFaction: poi.ownerFaction,
              arrivedPlayerIds: poi.arrivedPlayerIds,
              contestedByHuman: poi.contestedByHuman,
              firstArrivedAtMs: poi.firstArrivedAtMs === null ? null : Math.round(poi.firstArrivedAtMs),
              lastUpdatedAtMs: Math.round(poi.lastUpdatedAtMs),
            })),
            players: localMultiplayer.players.map((player) => ({
              id: player.id,
              label: player.label,
              faction: player.faction,
              spawnId: player.spawnId,
              x: round(player.x),
              y: round(player.y),
              health: round(player.health),
              status: player.status,
              target: {
                id: player.targetId,
                label: player.targetLabel,
                kind: player.targetKind,
                x: round(player.targetX),
                y: round(player.targetY),
              },
              reachedPoiCount: player.reachedPoiCount,
              visitedTargetIds: player.visitedTargetIds,
              downedBy: player.downedBy,
            })),
          }
        : null,
      spawn: {
        id: this.playerSpawnSelection.region.id,
        label: this.playerSpawnSelection.region.label,
        poolIndex: this.playerSpawnSelection.poolIndex,
        x: round(this.playerSpawnSelection.position.x),
        y: round(this.playerSpawnSelection.position.y),
      },
      arena: Levels[this.waveMgr.currentLevelIndex]?.arena ?? "unknown",
      background: this.currentBackgroundId,
      timeOfDay: this.currentTimeOfDay,
      timeOfDayLabel: TimeOfDayLabels[this.currentTimeOfDay],
      safeZone: {
        phase: safeZone.phaseLabel,
        radius: round(safeZone.radius),
        targetRadius: round(safeZone.targetRadius),
        remainingMs: Math.round(safeZone.phaseRemainingMs),
        inside: safeZoneEdgeDistance >= 0,
        edgeDistance: round(safeZoneEdgeDistance),
        damagePerSecond: safeZone.damagePerSecond,
        pressureSeverity: safeZonePressure.severity,
        pressureLabel: safeZonePressure.label,
        pressureDetail: safeZonePressure.detailLabel,
      },
      message: this.message,
      player: {
        x: round(this.player.body.x),
        y: round(this.player.body.y),
        vx: round(playerBody?.velocity.x ?? 0),
        vy: round(playerBody?.velocity.y ?? 0),
        health: round(this.player.health),
        qi: round(this.player.qi),
        poise: round(this.player.poise),
        state: this.player.state,
        artVariantId: this.player.artVariantId,
        sectId: this.player.sectId,
        weapon: this.player.weapon,
        skillBar: [...this.player.skillBar],
        facing: round(this.player.facing),
      },
      enemyAnimatedArt: getEnemyAnimatedArtRuntimeState(),
      playerArt: getPlayerArtRuntimeState(),
      vfxArt: getVfxArtRuntimeState(),
      enemies: this.enemies
        .filter((enemy) => enemy.state !== "dead")
        .map((enemy) => ({
          kind: enemy.kind,
          isBoss: enemy.isBoss,
          x: round(enemy.body.x),
          y: round(enemy.body.y),
          health: round(enemy.health),
          poise: round(enemy.poise),
          state: enemy.state,
          phase: enemy.isBoss ? enemy.bossPhase : null,
          bossSpecialMove: enemy.bossSpecialMove,
          telegraph: this.getEnemyTelegraphCue(enemy),
          tactical: enemy.getTacticalDebug(),
          art: enemy.getAnimationDebug(),
          alpha: round(enemy.body.alpha),
        })),
      boss: boss
        ? {
            kind: boss.kind,
            x: round(boss.body.x),
            y: round(boss.body.y),
            health: round(boss.health),
            maxHealth: round(boss.maxHealth),
            phase: boss.bossPhase,
            state: boss.state,
            stateMs: Math.max(0, Math.round(boss.stateUntil - now)),
            facing: round(boss.facing),
            status: this.getBossStatusLabel(boss, now),
            specialMove: boss.bossSpecialMove,
            specialCounterWindow: activeBossSpecial?.counterWindow ?? null,
            specialCounterHint: activeBossSpecial ? this.formatBossSpecialCounterHint(activeBossSpecial) : null,
            specialCanBlock: activeBossSpecial?.canBlock ?? null,
            specialCanParry: activeBossSpecial?.canParry ?? null,
            comboFollowup: boss.bossComboFollowup,
            comboLabel: boss.bossComboLabel || null,
            comboMs: Math.max(0, Math.round(boss.bossComboUntil - now)),
            counterRewardMs: Math.max(0, Math.round(boss.bossCounterRewardUntil - now)),
            counterRewardLabel: boss.bossCounterRewardLabel || null,
            nextSpecialMs: Math.max(0, Math.round(boss.nextBossSpecialAt - now)),
            punishMs: Math.max(0, Math.round(boss.bossPunishUntil - now)),
            punishDamageMultiplier: boss.bossPunishUntil > now ? Number(boss.bossPunishDamageMultiplier.toFixed(2)) : 1,
            punishPoiseMultiplier: boss.bossPunishUntil > now ? Number(boss.bossPunishPoiseMultiplier.toFixed(2)) : 1,
            counterplay: this.getNightlordCounterplaySnapshot(boss, activeBossSpecial),
            commercialPhase: nightlordCommercialPhase,
          }
        : null,
      nightlordCombat: this.getNightlordCombatStatsSnapshot(),
      effects: {
        attackBonusMs: Math.max(0, Math.round(this.player.attackBonusUntil - now)),
        speedBonusMs: Math.max(0, Math.round(this.player.speedBonusUntil - now)),
        shieldMs: Math.max(0, Math.round(this.player.shieldReductionUntil - now)),
        ironWallMs: Math.max(0, Math.round(this.player.ironWallUntil - now)),
      },
    });
  }

  private publishHud() {
    const boss = this.enemies.find((e) => e.isBoss && e.state !== "dead");
    const now = this.time.now;
    const activeBossSpecial = boss ? getBossSpecialMoveById(boss.bossSpecialMove) : null;
    const skillNow = this.isNetworkPlaytestMode() ? (this.multiplayerClient?.getSnapshot()?.serverTimeMs ?? now) : now;
    const runHud = this.waveMgr.getRunHudState();
    const nightTide = this.waveMgr.getNightTideHudState();
    const nightlord = this.waveMgr.getNightlordHudState();
    const calamity = this.waveMgr.getCalamityHudState();
    const mapMutation = this.waveMgr.getMapMutationHudState();
    const relicHud = this.waveMgr.getRelicHudState();
    const sectHud = this.waveMgr.getSectHudState();
    const runTuning = this.waveMgr.getRunTuningReport();
    const routeChoices = this.waveMgr.getMapRouteChoiceHudState();
    const rewardChoices = this.waveMgr.getMapRewardChoiceHudState();
    const routeOpportunities = this.waveMgr.getRouteOpportunityHudState();
    const dailyChallenge = this.waveMgr.getDailyChallengeHudState();
    const nightlordObjective = this.waveMgr.getMapNightlordObjectiveHudState();
    const nightlordBattlefield = runHud.isNightlord ? this.waveMgr.getNightlordBattlefieldRuntime() : null;
    const nightlordHudCues = this.getNightlordHudCues(boss, activeBossSpecial, now, runHud.isNightlord);
    const skillSynergyState = createSkillSynergyState(this.player.skillBar);
    const chains = this.createChainHudState(now);
    const buildIdentity = this.createBuildIdentityHudState(skillSynergyState, chains);
    const safeZone = getSafeZoneSnapshot(this.safeZone, now);
    const safeZoneEdgeDistance = getDistanceFromSafeZoneEdge(safeZone, this.player.body.x, this.player.body.y);
    const safeZonePressure = getSafeZonePressureReadability(safeZone, this.player.body.x, this.player.body.y);
    const mapPings = this.createMapPings(
      safeZone,
      safeZoneEdgeDistance,
      routeChoices,
      rewardChoices,
      routeOpportunities,
      nightlordObjective,
      boss,
    );
    const mapDensity = this.createMapDensityTelemetryState(
      routeChoices,
      rewardChoices,
      routeOpportunities,
      nightlordObjective,
      safeZonePressure.severity,
    );
    this.syncFirstRunOnboardingContext(nightlordObjective, runHud.isNightlord);
    const onboarding = getFirstRunOnboardingSnapshot(this.firstRunOnboarding, {
      routeChoiceActive: routeChoices.active,
      nightlordObjectiveActive: nightlordObjective.active,
      isNightlord: runHud.isNightlord,
    });
    const state: HudState = {
      health: this.player.health,
      maxHealth: this.player.maxHealth,
      qi: this.player.qi,
      maxQi: this.player.maxQi,
      poise: this.player.poise,
      maxPoise: this.player.maxPoise,
      wave: Math.min(runHud.waveNumber, runHud.totalWaves),
      totalWaves: runHud.totalWaves,
      enemies: this.enemies.length,
      message: this.message,
      combo: this.player.comboCount,
      level: 1,
      totalLevels: 1,
      levelName: this.waveMgr.runTitle,
      bossHealth: boss ? boss.health : 0,
      bossMaxHealth: boss ? boss.maxHealth : 0,
      bossName: boss ? nightlord.label : "",
      bossStatus: this.getBossStatusLabel(boss, now),
      buffs: this.player.buffs.map((b) => (b === "blade" ? "锋刃" : b === "iron" ? "铁骨" : "气海")),
      insights: this.player.martialInsights.map(getMartialInsightLabel),
      skillSynergies: formatSkillSynergyHudLabels(skillSynergyState),
      relics: this.player.relics.map(getRelicLabel),
      runTreasures: this.player.runTreasures.map(getRunTreasureLabel),
      runTreasureSlots: this.createRunTreasureSlotHudState(),
      runTreasureSynergies: getRunTreasureSynergyLabels(this.player.runTreasures),
      runTreasureSynergyDetails: getRunTreasureBuildDescriptions(this.player.runTreasures),
      runTreasureSetHints: getRunTreasureSetProgressLabels(this.player.runTreasures),
      runTreasureCapacity: MaxRunTreasureSlots,
      relicFragments: relicHud.fragments,
      legacyTreasureLabels: getLegacyTreasureEquippedLabels(relicHud),
      legacyDust: relicHud.legacyDust,
      routeChoices,
      rewardChoices,
      routeOpportunities,
      dailyChallenge,
      nightlordObjective,
      mapPings,
      mapDensity,
      onboarding,
      simulation: this.getLocalMultiplayerHudState(),
      multiplayer: this.getMultiplayerDebugHudState(),
      multiplayerLobby: this.getMultiplayerLobbyHudState(),
      runTuning,
      runStage: runHud.stageLabel,
      routeName: runHud.routeLabel,
      runEncounter: runHud.encounterNumber,
      runTotalEncounters: runHud.totalEncounters,
      isNightlord: runHud.isNightlord,
      nightTideLabel: nightTide.label,
      nightTideLevel: nightTide.level,
      nightlordName: nightlord.label,
      nightlordBattlefieldId: nightlordHudCues.battlefieldId,
      nightlordBattlefieldLabel: nightlordBattlefield?.label ?? "",
      nightlordBattlefieldSummary: nightlordBattlefield?.summaryLabel ?? "",
      nightlordBossPhase: nightlordHudCues.bossPhase,
      nightlordBossPhaseLabel: nightlordHudCues.phaseLabel,
      nightlordRouteEchoLabel: nightlordHudCues.routeEchoLabel,
      nightlordCounterplayLabel: nightlordHudCues.counterplayLabel,
      nightlordPunishLabel: nightlordHudCues.punishLabel,
      nightlordTrialCalibrationLabel: nightlordHudCues.trialCalibrationLabel,
      calamityLabel: calamity.label,
      calamityAffixLine: calamity.affixLine,
      mapMutationLabel: mapMutation?.label ?? null,
      safeZone: {
        phase: safeZone.phaseLabel,
        radius: safeZone.radius,
        targetRadius: safeZone.targetRadius,
        remainingMs: safeZone.phaseRemainingMs,
        inside: safeZoneEdgeDistance >= 0,
        edgeDistance: safeZoneEdgeDistance,
        damagePerSecond: safeZone.damagePerSecond,
        pressureSeverity: safeZonePressure.severity,
        pressureLabel: safeZonePressure.label,
        pressureDetail: safeZonePressure.detailLabel,
      },
      sectName: sectHud.label,
      weapon: WeaponConfigs[this.player.weapon].label,
      sectRole: SectBuildConfigs[this.player.sectId].combatRole,
      sectChosen: sectHud.chosen,
      ultimate: this.createUltimateHudState(now),
      chains,
      buildIdentity,
      clutch: {
        active: this.clutchState.isActive,
        intensity: this.clutchState.healthPulseIntensity,
      },
      hybridLabels: this.getActiveHybridLabels(),
      triggerLabels: this.activeTriggers.map((trigger) => trigger.label),
      sealedSkillSlots: [...this.sealedSkillSlots],
      nightlordMechanic: {
        label: this.getNightlordMechanicHudLabel(),
        transitionTitle: now < this.nightlordTransitionHud.untilMs ? this.nightlordTransitionHud.title : "",
        transitionSubtitle: now < this.nightlordTransitionHud.untilMs ? this.nightlordTransitionHud.subtitle : "",
        transitionDetail: now < this.nightlordTransitionHud.untilMs ? this.nightlordTransitionHud.detail : "",
        remainingMs: Math.max(0, this.nightlordTransitionHud.untilMs - now),
      },
      retention: this.createRetentionHudState(now),
      runScore: this.lastRunScore,
      runRecap: this.lastRunRecap,
      asyncSocial: computeAsyncSocialStats(),
      coopSummary: this.isNetworkPlaytestMode() ? getCoopSummary(this.coopState) : [],
      skills: this.player.skillBar.map((id, i) => {
        if (!id) return null;
        const cfg = SkillConfigs[id];
        const cdEnd = this.player.skillCooldowns[i];
        const cdRatio = cdEnd > skillNow ? (cdEnd - skillNow) / cfg.cooldownMs : 0;
        const level = getSkillUpgradeLevel(this.player.skillLevels, id);
        return {
          id,
          label: level > 0 ? `${cfg.label}+${level}` : cfg.label,
          color: cfg.color,
          cooldownRatio: cdRatio,
          qiCost: cfg.qiCost,
          fixed: i < 3,
          level,
        };
      }),
      items: this.player.itemBar.map((slot) => {
        const cfg = ItemConfigs[slot.id];
        const activeRemainingMs = this.getItemActiveRemainingMs(slot.id, now);
        const activeRatio = cfg.durationMs > 0 ? activeRemainingMs / cfg.durationMs : 0;
        const cooldownRemainingMs =
          activeRemainingMs <= 0 && slot.count > 0 ? Math.max(0, this.itemUseCooldownUntil - now) : 0;
        return {
          id: slot.id,
          label: cfg.label,
          color: cfg.color,
          count: slot.count,
          activeRemainingMs,
          activeRatio,
          cooldownRemainingMs,
          cooldownRatio: cooldownRemainingMs / ItemUseCooldownMs,
        };
      }),
    };
    this.game.events.emit("hud:update", state);
  }

  private createRunTreasureSlotHudState(): HudState["runTreasureSlots"] {
    return this.player.runTreasures.map((id) => {
      const cfg = getRunTreasureConfig(id);
      const rarity = getRunTreasureRarityPresentation(id);
      return {
        id,
        label: cfg.shortLabel,
        effectLabel: cfg.effectLabel,
        playstyleLabel: getRunTreasurePlaystyleLabel(id),
        routeAffinityLabels: getRunTreasureRouteAffinityLabels(id),
        rarityLabel: rarity.label,
        rarityColor: rarity.color,
        rarityTextColor: rarity.textColor,
      };
    });
  }

  private createUltimateHudState(now: number): HudState["ultimate"] {
    const config = this.ultimateConfig;
    if (!config) {
      return {
        active: false,
        label: "",
        iconLabel: "",
        chargeRatio: 0,
        chargeText: "",
        ready: false,
        cooldownRemainingMs: 0,
        cooldownRatio: 0,
        hint: "",
        keyLabel: "R",
      };
    }
    const cooldownRemainingMs =
      this.ultimateState.lastUsedAtMs === null
        ? 0
        : Math.max(0, UltimateCooldownMs - (now - this.ultimateState.lastUsedAtMs));
    return {
      active: true,
      label: config.label,
      iconLabel: config.label.slice(0, 1),
      chargeRatio: getUltimateChargeRatio(this.ultimateState),
      chargeText: `${this.ultimateState.currentCharge}/${this.ultimateState.maxCharge}`,
      ready: this.ultimateState.isReady && cooldownRemainingMs <= 0,
      cooldownRemainingMs,
      cooldownRatio: cooldownRemainingMs / UltimateCooldownMs,
      hint: config.chargeCondition || "",
      keyLabel: "R",
    };
  }

  private createBuildIdentityHudState(
    skillSynergyState: SkillSynergyState,
    chains: HudState["chains"],
  ): BuildIdentitySummary {
    const sect = SectBuildConfigs[this.player.sectId];
    return createBuildIdentitySummary({
      sectLabel: sect.label,
      sectRole: sect.combatRole,
      weaponLabel: WeaponConfigs[this.player.weapon].label,
      ultimateLabel: this.ultimateConfig?.label,
      hybridLabels: this.getActiveHybridLabels(),
      runTreasureSynergyLabels: [
        ...getRunTreasureSynergyLabels(this.player.runTreasures),
        ...getRunTreasureBuildDescriptions(this.player.runTreasures),
      ],
      skillSynergyLabels: skillSynergyState.active.map((synergy) => synergy.name),
      triggerLabels: this.activeTriggers.map((trigger) => trigger.label),
      insightLabels: this.player.martialInsights.map(getMartialInsightLabel),
      chainLabels: [chains.label, chains.parryEffectLabel, chains.dodgeEffectLabel],
      characterFantasyLabels: getCharacterBuildFantasyLabels(this.player.artVariantId),
      clutchActive: this.clutchState.isActive,
    });
  }

  private createChainHudState(now: number): HudState["chains"] {
    const parry = getChainReward(this.chainState, "perfectParry");
    const dodge = getChainReward(this.chainState, "perfectDodge");
    const peaks = getChainPeaks(this.chainState);
    const windowMs = 3000;
    const parryRemainingMs =
      this.chainState.lastParryAtMs === null ? 0 : Math.max(0, windowMs - (now - this.chainState.lastParryAtMs));
    const dodgeRemainingMs =
      this.chainState.lastDodgeAtMs === null ? 0 : Math.max(0, windowMs - (now - this.chainState.lastDodgeAtMs));
    return {
      parryCount: parry.chainCount,
      dodgeCount: dodge.chainCount,
      parryTier: parry.tier,
      dodgeTier: dodge.tier,
      label: [parry.label, dodge.label].filter((label) => label.length > 0).join(" / "),
      parryEffectLabel: parry.effectLabel,
      dodgeEffectLabel: dodge.effectLabel,
      parryRemainingMs,
      dodgeRemainingMs,
      parryPeak: peaks.parryPeak,
      dodgePeak: peaks.dodgePeak,
      specialActive:
        isChainSpecialActive(this.chainState, "perfectParry") || isChainSpecialActive(this.chainState, "perfectDodge"),
    };
  }

  private createRetentionHudState(now: number): HudState["retention"] {
    const runHud = this.waveMgr.getRunHudState();
    const nightlord = this.waveMgr.getNightlordHudState();
    const sect = SectBuildConfigs[this.player.sectId];
    const elapsedMs = Math.max(0, now - this.runCombatStats.startedAtMs);
    const openingHook = createOpeningHookState({
      elapsedMs,
      enabled: !this.gameOver && !this.resting,
      sectLabel: sect.label,
      sectRole: sect.combatRole,
      weaponLabel: WeaponConfigs[this.player.weapon].label,
      ultimateLabel: this.ultimateConfig?.label ?? "未启用绝学",
      nightlordLabel: nightlord.label,
      routeLabel: runHud.routeLabel || runHud.stageLabel,
    });
    const cue =
      this.combatMomentCue && this.combatMomentCue.untilMs > now
        ? {
            active: true,
            label: this.combatMomentCue.label,
            detail: this.combatMomentCue.detail,
            color: this.combatMomentCue.color,
            remainingMs: Math.max(0, this.combatMomentCue.untilMs - now),
          }
        : {
            active: false,
            label: "",
            detail: "",
            color: "#f3dfab",
            remainingMs: 0,
          };

    if (!cue.active && this.combatMomentCue && this.combatMomentCue.untilMs <= now) {
      this.combatMomentCue = null;
    }

    const boss = this.enemies.find((enemy) => enemy.isBoss && enemy.state !== "dead");
    const safeZone = getSafeZoneSnapshot(this.safeZone, now);
    const safeZoneInside = getDistanceFromSafeZoneEdge(safeZone, this.player.body.x, this.player.body.y) >= 0;
    const nightTide = this.waveMgr.getNightTideHudState();
    const routeChoices = this.waveMgr.getMapRouteChoiceHudState();
    const rewardChoices = this.waveMgr.getMapRewardChoiceHudState();
    const routeOpportunities = this.waveMgr.getRouteOpportunityHudState();
    const nightlordObjective = this.waveMgr.getMapNightlordObjectiveHudState();
    const routeWager = this.waveMgr.getRouteWagerHudState();
    const decisionActive =
      routeChoices.active ||
      rewardChoices.active ||
      routeOpportunities.active ||
      nightlordObjective.active ||
      routeWager.active;
    const decisionLabel =
      routeOpportunities.summaryLabel ||
      routeChoices.choices[0]?.summaryLabel ||
      rewardChoices.echoLabel ||
      nightlordObjective.rewriteSummaryLabel ||
      routeWager.routeLabel ||
      "";
    const tension = createRunTensionState({
      elapsedMs,
      healthRatio: this.player.maxHealth > 0 ? this.player.health / this.player.maxHealth : 0,
      safeZoneInside,
      nightTideLabel: nightTide.label,
      nightlordLabel: nightlord.label,
      isNightlord: runHud.isNightlord,
      bossHealthRatio: boss && boss.maxHealth > 0 ? boss.health / boss.maxHealth : null,
      bossPhase: boss?.bossPhase ?? null,
      decisionActive,
      decisionLabel,
      routePressureLabel: runHud.isNightlord
        ? this.formatNightlordRouteEchoHudLabel()
        : routeOpportunities.summaryLabel,
      combatCueActive: cue.active,
      openingHookActive: openingHook.active,
    });

    return {
      openingHook,
      combatCue: cue,
      tension,
    };
  }

  private setCombatMomentCue(cue: CombatMomentCue) {
    const now = this.time.now;
    if (this.combatMomentCue && this.combatMomentCue.untilMs > now && this.combatMomentCue.priority > cue.priority) {
      return;
    }

    this.combatMomentCue = { ...cue, untilMs: now + cue.durationMs };
    this.hudDirty = true;
  }

  private createMapDensityTelemetryState(
    routeChoices: ReturnType<WaveManager["getMapRouteChoiceHudState"]>,
    rewardChoices: ReturnType<WaveManager["getMapRewardChoiceHudState"]>,
    routeOpportunities: ReturnType<WaveManager["getRouteOpportunityHudState"]>,
    nightlordObjective: ReturnType<WaveManager["getMapNightlordObjectiveHudState"]>,
    safeZoneSeverity: SafeZonePressureSeverity,
  ): MapDensityTelemetry {
    const opportunitySignals: MapDensitySignal[] = routeOpportunities.points.map((point) => ({
      id: point.id,
      kind: this.getMapDensitySignalKind(point.kind),
      label: [point.typeLabel, point.label].filter((label) => label.length > 0).join(": "),
      expiresInMs: point.expiresInMs,
      ambushCount: point.ambushCount,
      distance: point.distance,
    }));

    return createMapDensityTelemetry({
      routeDepth: this.waveMgr.selectedRouteCount,
      routeChoiceCount: routeChoices.active ? routeChoices.choices.length : 0,
      rewardChoiceCount: rewardChoices.active ? rewardChoices.choices.length : 0,
      opportunitySignals,
      nightlordObjectiveActive: nightlordObjective.active,
      safeZoneSeverity,
    });
  }

  private getMapDensitySignalKind(
    kind: ReturnType<WaveManager["getRouteOpportunityHudState"]>["points"][number]["kind"],
  ): MapDensitySignal["kind"] {
    switch (kind) {
      case "poiService":
        return "poiEvent";
      case "routeObjective":
        return "routeObjective";
      case "mapMutation":
      case "routePressure":
      case "tideEdge":
      default:
        return "pressureDetour";
    }
  }

  private createMapPings(
    safeZone: SafeZoneSnapshot,
    safeZoneEdgeDistance: number,
    routeChoices: ReturnType<WaveManager["getMapRouteChoiceHudState"]>,
    rewardChoices: ReturnType<WaveManager["getMapRewardChoiceHudState"]>,
    routeOpportunities: ReturnType<WaveManager["getRouteOpportunityHudState"]>,
    nightlordObjective: ReturnType<WaveManager["getMapNightlordObjectiveHudState"]>,
    boss: Enemy | undefined,
  ): MapPingHudState {
    const player = { x: this.player.body.x, y: this.player.body.y };
    const safeZonePressure = getSafeZonePressureReadability(safeZone, player.x, player.y);
    const nightlord = this.waveMgr.getNightlordHudState();
    const targets: MapPingTarget[] = [
      {
        id: "safe-zone",
        kind: "safeZone",
        label:
          safeZonePressure.severity === "safe"
            ? `${safeZone.phaseLabel} 夜圈`
            : `${safeZone.phaseLabel} ${safeZonePressure.label}`,
        x: safeZone.center.x,
        y: safeZone.center.y,
        priority:
          safeZonePressure.severity === "critical"
            ? 150
            : safeZonePressure.severity === "outside"
              ? 130
              : safeZonePressure.severity === "edge"
                ? 86
                : 70,
        status: safeZonePressure.pingStatus,
        distanceOverride: Math.abs(safeZoneEdgeDistance),
      },
    ];

    if (boss) {
      const bossStatus = this.getBossStatusLabel(boss, this.time.now);
      targets.push({
        id: "boss",
        kind: "boss",
        label: nightlord.label,
        x: boss.body.x,
        y: boss.body.y,
        priority: 125,
        status: `${bossStatus ? `${bossStatus} ` : ""}${Math.round(boss.health)}/${Math.round(boss.maxHealth)}`,
      });
    }

    if (nightlordObjective.active) {
      targets.push({
        id: "nightlord-objective",
        kind: "boss",
        label: nightlordObjective.label,
        x: nightlordObjective.x,
        y: nightlordObjective.y,
        priority: 120,
        status: nightlordObjective.inRange
          ? "进入"
          : nightlordObjective.reachable
            ? nightlordObjective.anchorLabel
            : `${nightlordObjective.anchorLabel} 受阻`,
        distanceOverride: nightlordObjective.distance,
      });
    }

    for (const [index, choice] of routeChoices.choices.entries()) {
      targets.push({
        id: `route-${index}-${choice.label}`,
        kind: "route",
        label: choice.label,
        x: choice.x,
        y: choice.y,
        priority: 110,
        status: choice.reachable
          ? `${choice.riskLabel}/${choice.rewardLabel} ${choice.summaryLabel}`
          : `${choice.riskLabel}/${choice.rewardLabel} ${choice.summaryLabel} 受阻`,
        distanceOverride: choice.distance,
      });
    }

    for (const [index, choice] of rewardChoices.choices.entries()) {
      targets.push({
        id: `reward-${index}-${choice.label}`,
        kind: "reward",
        label: choice.label,
        x: choice.x,
        y: choice.y,
        priority: 115,
        status: choice.reachable
          ? `${choice.rewardLabel}/${choice.badgeLabel}`
          : `${choice.rewardLabel}/${choice.badgeLabel} 受阻`,
        distanceOverride: choice.distance,
      });
    }

    for (const [index, opportunity] of routeOpportunities.points.entries()) {
      const expires =
        opportunity.expiresInMs === null ? "" : ` ${Math.max(0, Math.ceil(opportunity.expiresInMs / 1000))}s`;
      targets.push({
        id: `opportunity-${index}-${opportunity.id}`,
        kind: "opportunity",
        label: opportunity.label,
        x: opportunity.x,
        y: opportunity.y,
        priority: opportunity.expiresInMs === null ? 104 : 118,
        status: opportunity.reachable
          ? `${opportunity.typeLabel}: ${opportunity.summaryLabel} / ${opportunity.costLabel}${expires}`
          : `${opportunity.typeLabel}: ${opportunity.summaryLabel} / ${opportunity.costLabel}${expires} blocked`,
        distanceOverride: opportunity.distance,
      });
    }

    const hasActiveChoice =
      routeChoices.active || rewardChoices.active || routeOpportunities.active || nightlordObjective.active;
    if (!hasActiveChoice) {
      const poiStates = new Map(this.localMultiplayer?.poiStates.map((state) => [state.id, state]));
      for (const anchor of this.arenaObj.getRouteAnchors()) {
        const poiState = poiStates.get(anchor.id);
        targets.push({
          id: `poi-${anchor.id}`,
          kind: "poi",
          label: anchor.label,
          x: anchor.x,
          y: anchor.y,
          priority: poiState?.status === "contested" ? 86 : poiState?.status === "rivalLooted" ? 74 : 20,
          status: poiState && poiState.status !== "open" ? this.getPoiControlLabel(poiState) : "",
        });
      }
    }

    return createMapPingHudState(targets, player, 6);
  }

  private getBossStatusLabel(boss: Enemy | undefined | null, now: number): string {
    if (!boss || boss.state === "dead") return "";
    if (boss.bossPunishUntil > now) return "破绽";
    if (boss.bossCounterRewardUntil > now) return "已反制";
    if (boss.bossComboUntil > now && boss.bossComboStatusLabel) return boss.bossComboStatusLabel;

    const special = getBossSpecialMoveById(boss.bossSpecialMove);
    if (special) return special.followup.statusLabel;
    if (boss.kind === "bloodMoonGeneral" && boss.bossRageUntil > now) return "血压";
    if (boss.kind === "emptyTempleAbbot" && this.waveMgr.getRunHudState().isNightlord) return "封脉";
    return "";
  }

  private recordNightlordSpecialCast(enemy: Enemy, special: BossSpecialMoveRuntime) {
    if (!enemy.isBoss) return;
    this.incrementNightlordStat(this.nightlordCombatStats.specialCasts, special.id);
    this.recordNightlordTimelineEvent(`出招 ${special.label}`, enemy.bossPhase);
    this.updateNightlordPhaseStats(enemy.bossPhase, (stats) => {
      stats.specialCasts += 1;
    });
  }

  private recordNightlordComboFollowup(enemy: Enemy, followup: BossSpecialFollowupRuntime) {
    if (!enemy.isBoss) return;
    this.incrementNightlordStat(this.nightlordCombatStats.comboFollowups, followup.id);
    this.recordNightlordTimelineEvent(`追击 ${followup.label}`, enemy.bossPhase);
    this.updateNightlordPhaseStats(enemy.bossPhase, (stats) => {
      stats.comboFollowups += 1;
    });
  }

  private recordNightlordCounterReward(
    enemy: Enemy,
    special: BossSpecialMoveRuntime,
    method: BossSpecialCounterMethod,
  ) {
    if (!enemy.isBoss) return;
    this.incrementNightlordStat(this.nightlordCombatStats.counterRewards, `${special.id}:${method}`);
    this.incrementNightlordStat(this.nightlordCombatStats.counterMethods, method);
    this.recordNightlordTimelineEvent(
      `反制 ${this.formatBossCounterMethodLabel(method)} ${special.label}`,
      enemy.bossPhase,
    );
    this.updateNightlordPhaseStats(enemy.bossPhase, (stats) => {
      stats.counterRewards += 1;
    });
  }

  private recordNightlordPunishWindow(
    enemy: Enemy,
    special: BossSpecialMoveRuntime,
    durationMs: number,
    damageMultiplier: number,
    poiseMultiplier: number,
    counterRewarded: boolean,
  ) {
    if (!enemy.isBoss) return;
    this.nightlordCombatStats.punishWindows.push({
      bossKind: enemy.kind,
      specialMove: special.id,
      phase: enemy.bossPhase,
      durationMs,
      damageMultiplier,
      poiseMultiplier,
      counterRewarded,
    });
    this.recordNightlordTimelineEvent(
      `${counterRewarded ? "反制破绽" : "收招破绽"} ${Math.round(durationMs)}ms`,
      enemy.bossPhase,
    );
    this.updateNightlordPhaseStats(enemy.bossPhase, (stats) => {
      stats.punishWindows += 1;
    });
  }

  private recordNightlordEnemyDamaged(enemy: Enemy, appliedDamage: number, inBossPunishWindow: boolean) {
    if (!enemy.isBoss || appliedDamage <= 0 || !inBossPunishWindow) return;
    this.nightlordCombatStats.punishHitsLanded += 1;
    this.nightlordCombatStats.punishDamageDealt += Math.round(appliedDamage);
    this.updateNightlordPhaseStats(enemy.bossPhase, (stats) => {
      stats.punishHitsLanded += 1;
      stats.punishDamageDealt += Math.round(appliedDamage);
    });
    if (
      this.nightlordCombatStats.recentEvents.length === 0 ||
      this.time.now - this.nightlordCombatStats.recentEvents[this.nightlordCombatStats.recentEvents.length - 1].timeMs >
        700 ||
      !this.nightlordCombatStats.recentEvents[this.nightlordCombatStats.recentEvents.length - 1].label.startsWith(
        "利用破绽",
      )
    ) {
      this.recordNightlordTimelineEvent(`利用破绽 ${Math.round(appliedDamage)}伤`, enemy.bossPhase);
    }
  }

  private recordNightlordPlayerHit(
    enemy: Enemy,
    bossSpecial: BossSpecialMoveRuntime | null,
    appliedDamage: number,
    sourceOverride?: string,
  ) {
    if (!enemy.isBoss || appliedDamage <= 0) return;
    const source = sourceOverride ?? this.getNightlordHitSource(enemy, bossSpecial);
    this.nightlordCombatStats.playerHitsTaken += 1;
    this.nightlordCombatStats.playerDamageTaken += Math.round(appliedDamage);
    this.incrementNightlordStat(this.nightlordCombatStats.playerHitsBySource, source);
    this.nightlordCombatStats.playerDamageBySource[source] =
      (this.nightlordCombatStats.playerDamageBySource[source] ?? 0) + Math.round(appliedDamage);
    if (bossSpecial) this.incrementNightlordStat(this.nightlordCombatStats.specialCasts, `${bossSpecial.id}:hit`);
    this.recordNightlordTimelineEvent(
      `受击 ${this.formatNightlordSourceLabel(source)} ${Math.round(appliedDamage)}`,
      enemy.bossPhase,
    );
    this.updateNightlordPhaseStats(enemy.bossPhase, (stats) => {
      stats.playerHitsTaken += 1;
      stats.playerDamageTaken += Math.round(appliedDamage);
    });
  }

  private recordNightlordDeathReason(reason: string) {
    if (!this.waveMgr?.getRunHudState().isNightlord) return;
    if (!this.nightlordCombatStats.deathReasons.includes(reason)) {
      this.nightlordCombatStats.deathReasons.push(reason);
    }
    this.recordNightlordTimelineEvent(`终局 ${reason}`, this.getActiveNightlordBossPhase());
  }

  private createNightlordFailureRecapLine(reason: string): string {
    if (!this.waveMgr?.getRunHudState().isNightlord) return "";

    const nightlord = this.waveMgr.getNightlordHudState();
    const stats = this.getNightlordCombatStatsSnapshot();
    const topThreat = this.getTopNightlordRecordEntry(stats.playerDamageBySource);
    const recap = getNightlordFailureRecap(nightlord.id, {
      phase: stats.dangerPhase?.phase ?? this.getActiveNightlordBossPhase(),
      source: topThreat?.key ?? null,
      cause: reason,
    });
    return `Failure recap: ${recap.summaryLabel}`;
  }

  private recordNightlordPlayerResourceSample(time: number) {
    if (!this.waveMgr?.getRunHudState().isNightlord) return;
    const qi = Math.max(0, Math.round(this.player.qi));
    this.nightlordCombatStats.lowestQi =
      this.nightlordCombatStats.lowestQi === null ? qi : Math.min(this.nightlordCombatStats.lowestQi, qi);
    const qiEmpty = qi <= 0;
    if (qiEmpty && !this.nightlordCombatStats.wasQiEmpty) {
      this.nightlordCombatStats.zeroQiEvents += 1;
      this.recordNightlordTimelineEvent("内力见底", this.getActiveNightlordBossPhase(), time);
    }
    this.nightlordCombatStats.wasQiEmpty = qiEmpty;
  }

  private recordNightlordTimelineEvent(label: string, phase: number, timeMs = this.time.now) {
    if (!this.waveMgr?.getRunHudState().isNightlord) return;
    this.nightlordCombatStats.recentEvents.push({
      timeMs: Math.round(timeMs),
      phase: Math.max(0, Math.round(phase)),
      label,
    });
    const cutoff = timeMs - 10000;
    this.nightlordCombatStats.recentEvents = this.nightlordCombatStats.recentEvents
      .filter((event) => event.timeMs >= cutoff)
      .slice(-8);
  }

  private getNightlordHitSource(enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null): string {
    if (bossSpecial) return bossSpecial.id;
    if (enemy.bossComboFollowup) return enemy.bossComboFollowup;
    if (enemy.bossRageUntil > this.time.now && enemy.kind === "bloodMoonGeneral") return "bloodMoonPressure";
    return `${enemy.kind}:basic`;
  }

  private getActiveNightlordBossPhase(): number {
    return this.enemies.find((enemy) => enemy.isBoss && enemy.state !== "dead")?.bossPhase ?? 0;
  }

  private formatNightlordSourceLabel(source: string): string {
    switch (source) {
      case "inkShadowStep":
        return "影袭";
      case "shadowChain":
        return "影链";
      case "bloodMoonCleave":
        return "血月斩";
      case "bloodAftershock":
        return "血月震波";
      case "heavyMoonRing":
        return "Heavy Moon ring";
      case "bloodMoonPressure":
        return "血月压阵";
      case "templePalmSeal":
        return "封息掌";
      case "qiSealZone":
      case "qiSealAnchor":
        return "封息区";
      default:
        return source.replace(":basic", "");
    }
  }

  private formatBossCounterMethodLabel(method: BossSpecialCounterMethod): string {
    switch (method) {
      case "parry":
        return "弹反";
      case "dodge":
        return "闪避";
      case "guard":
        return "守势";
    }
  }

  private incrementNightlordStat(target: Record<string, number>, key: string) {
    target[key] = (target[key] ?? 0) + 1;
  }

  private updateNightlordPhaseStats(phase: number, update: (stats: NightlordCombatPhaseStats) => void) {
    const normalizedPhase = Math.max(1, Math.round(phase));
    const stats = this.nightlordCombatStats.phaseStats[normalizedPhase] ?? createNightlordCombatPhaseStats();
    update(stats);
    this.nightlordCombatStats.phaseStats[normalizedPhase] = stats;
  }

  private getNightlordCombatStatsSnapshot() {
    const punishWindows = this.nightlordCombatStats.punishWindows;
    const averagePunishWindowMs =
      punishWindows.length > 0
        ? Math.round(punishWindows.reduce((sum, entry) => sum + entry.durationMs, 0) / punishWindows.length)
        : 0;
    const averagePunishDamageMultiplier =
      punishWindows.length > 0
        ? roundBossMultiplier(
            punishWindows.reduce((sum, entry) => sum + entry.damageMultiplier, 0) / punishWindows.length,
          )
        : 1;
    const averagePunishPoiseMultiplier =
      punishWindows.length > 0
        ? roundBossMultiplier(
            punishWindows.reduce((sum, entry) => sum + entry.poiseMultiplier, 0) / punishWindows.length,
          )
        : 1;

    const phaseStats = Object.entries(this.nightlordCombatStats.phaseStats)
      .map(([phase, stats]) => ({
        phase: Number(phase),
        ...stats,
      }))
      .sort((a, b) => a.phase - b.phase);
    const dangerPhase =
      [...phaseStats].sort(
        (a, b) =>
          b.playerDamageTaken - a.playerDamageTaken ||
          b.playerHitsTaken - a.playerHitsTaken ||
          b.specialCasts - a.specialCasts ||
          b.counterRewards - a.counterRewards ||
          b.phase - a.phase,
      )[0] ?? null;
    const specialCastTotal = this.getNightlordSpecialCastTotal(this.nightlordCombatStats.specialCasts);
    const counterRewardTotal = Object.values(this.nightlordCombatStats.counterRewards).reduce(
      (sum, value) => sum + value,
      0,
    );
    const topThreat = this.getTopNightlordRecordEntry(this.nightlordCombatStats.playerDamageBySource);
    const trialCalibration = this.createNightlordTrialCalibration({
      trialId: this.nightlordCombatStats.trialId,
      specialCastTotal,
      counterRewardTotal,
      punishWindowCount: punishWindows.length,
      punishHitsLanded: this.nightlordCombatStats.punishHitsLanded,
      playerHitsTaken: this.nightlordCombatStats.playerHitsTaken,
      playerDamageTaken: this.nightlordCombatStats.playerDamageTaken,
      lowestQi: this.nightlordCombatStats.lowestQi,
      zeroQiEvents: this.nightlordCombatStats.zeroQiEvents,
      topThreat,
    });

    return {
      trialId: this.nightlordCombatStats.trialId,
      trialLabel: this.nightlordCombatStats.trialLabel,
      trialIntentLabel: this.nightlordCombatStats.trialIntentLabel,
      trialElapsedMs:
        this.nightlordCombatStats.trialStartedAtMs > 0
          ? Math.max(0, Math.round(this.time.now - this.nightlordCombatStats.trialStartedAtMs))
          : 0,
      specialCasts: { ...this.nightlordCombatStats.specialCasts },
      comboFollowups: { ...this.nightlordCombatStats.comboFollowups },
      counterRewards: { ...this.nightlordCombatStats.counterRewards },
      counterMethods: { ...this.nightlordCombatStats.counterMethods },
      playerHitsBySource: { ...this.nightlordCombatStats.playerHitsBySource },
      playerDamageBySource: { ...this.nightlordCombatStats.playerDamageBySource },
      phaseStats,
      dangerPhase,
      punishWindowCount: punishWindows.length,
      averagePunishWindowMs,
      averagePunishDamageMultiplier,
      averagePunishPoiseMultiplier,
      punishHitsLanded: this.nightlordCombatStats.punishHitsLanded,
      punishDamageDealt: this.nightlordCombatStats.punishDamageDealt,
      lowestQi: this.nightlordCombatStats.lowestQi,
      zeroQiEvents: this.nightlordCombatStats.zeroQiEvents,
      recentEvents: [...this.nightlordCombatStats.recentEvents],
      playerHitsTaken: this.nightlordCombatStats.playerHitsTaken,
      playerDamageTaken: this.nightlordCombatStats.playerDamageTaken,
      deathReasons: [...this.nightlordCombatStats.deathReasons],
      trialCalibration,
    };
  }

  private getNightlordCombatRecapLine(): string {
    const stats = this.getNightlordCombatStatsSnapshot();
    const counterCount = Object.values(stats.counterRewards).reduce((sum, value) => sum + value, 0);
    const specialCount = this.getNightlordSpecialCastTotal(stats.specialCasts);
    const topThreat = this.getTopNightlordRecordEntry(stats.playerDamageBySource);
    const topThreatLabel = topThreat
      ? `${this.formatNightlordSourceLabel(topThreat.key)} ${topThreat.value}伤`
      : "未记录受击来源";
    const counterMethodLabel =
      Object.entries(stats.counterMethods)
        .map(([method, count]) => `${this.formatBossCounterMethodLabel(method as BossSpecialCounterMethod)}${count}`)
        .join("/") || "无";
    const dangerPhaseLabel = stats.dangerPhase
      ? `P${stats.dangerPhase.phase} 受击${stats.dangerPhase.playerHitsTaken}/伤害${stats.dangerPhase.playerDamageTaken}`
      : "未形成高压阶段";
    const counterLabel =
      counterCount > 0
        ? `反制${counterCount}次（${Object.keys(stats.counterRewards).join(" / ")}）`
        : specialCount > 0
          ? "反制未触发"
          : "未记录绝技交锋";
    const punishLabel =
      stats.punishWindowCount > 0
        ? `破绽${stats.punishHitsLanded}/${stats.punishWindowCount}次/均值${stats.averagePunishWindowMs}ms`
        : "破绽未打开";
    const trialLabel = stats.trialLabel ? `${stats.trialLabel} / ${stats.trialIntentLabel}` : "正常路线终战";
    const qiLabel = stats.lowestQi !== null ? `内力最低${stats.lowestQi}/见底${stats.zeroQiEvents}次` : "内力未采样";
    const recentLabel =
      stats.recentEvents.length > 0
        ? stats.recentEvents
            .slice(-5)
            .map((event) => (event.phase > 0 ? `P${event.phase}:${event.label}` : event.label))
            .join(" > ")
        : "无关键事件";
    const recapLines = [
      `夜主交锋: ${counterLabel} / 最险阶段: ${dangerPhaseLabel} / ${punishLabel}`,
      `手玩校准: ${trialLabel} / 主要受击 ${topThreatLabel} / 反制方式 ${counterMethodLabel} / ${qiLabel}`,
    ];
    if (stats.trialCalibration.notes.length > 0) {
      recapLines.push(`校准建议: ${stats.trialCalibration.summaryLabel} / ${stats.trialCalibration.notes.join(" / ")}`);
    }
    recapLines.push(`最近10秒: ${recentLabel}`);
    return recapLines.join("\n");
  }

  private createNightlordTrialCalibration(input: {
    trialId: NightlordTrialId | null;
    specialCastTotal: number;
    counterRewardTotal: number;
    punishWindowCount: number;
    punishHitsLanded: number;
    playerHitsTaken: number;
    playerDamageTaken: number;
    lowestQi: number | null;
    zeroQiEvents: number;
    topThreat: { key: string; value: number } | null;
  }): NightlordTrialCalibration {
    if (!input.trialId) {
      return {
        riskLevel: "none",
        summaryLabel: "正常终战样本",
        counterRate: 0,
        punishConversionRate: 0,
        topThreatLabel: "无手玩试炼",
        notes: [],
      };
    }

    const counterRate = input.specialCastTotal > 0 ? Math.min(1, input.counterRewardTotal / input.specialCastTotal) : 0;
    const punishConversionRate =
      input.punishWindowCount > 0 ? Math.min(1, input.punishHitsLanded / input.punishWindowCount) : 0;
    const topThreatLabel = input.topThreat
      ? `${this.formatNightlordSourceLabel(input.topThreat.key)} ${input.topThreat.value}伤`
      : "无主要受击";
    const notes: string[] = [];

    if (input.specialCastTotal <= 0) {
      notes.push("样本不足：先等夜主完整出一次绝技");
    } else if (counterRate < 0.34) {
      notes.push(
        `反制偏少：${input.counterRewardTotal}/${input.specialCastTotal}，优先练${this.getNightlordTrialCounterFocusLabel(
          input.trialId,
        )}`,
      );
    } else {
      notes.push(`反制可读：${input.counterRewardTotal}/${input.specialCastTotal}次已触发`);
    }

    if (input.punishWindowCount <= 0) {
      notes.push("破绽未打开：确认绝技收招或反制窗口是否足够醒目");
    } else if (punishConversionRate < 0.75) {
      notes.push(`破绽转化低：${input.punishHitsLanded}/${input.punishWindowCount}次命中，反制后要更快追击`);
    } else {
      notes.push(`破绽转化成立：${input.punishHitsLanded}/${input.punishWindowCount}次命中`);
    }

    if (input.lowestQi !== null && (input.zeroQiEvents > 0 || input.lowestQi <= 25)) {
      notes.push(`内力压力高：最低${input.lowestQi}/见底${input.zeroQiEvents}次，封息或闪避成本需要再看`);
    } else if (input.trialId === "abbotTrial" && input.lowestQi !== null && input.lowestQi <= 75) {
      notes.push(`封息已有存在感：最低内力${input.lowestQi}，继续观察守势回内力节奏`);
    } else if (input.topThreat && (input.topThreat.value >= 120 || input.playerHitsTaken >= 3)) {
      notes.push(`主要威胁：${topThreatLabel}，下一轮优先盯这招`);
    } else if (input.topThreat) {
      notes.push(`受击可控：主要来自${topThreatLabel}`);
    } else {
      notes.push("受击样本干净：可以提高路线压力再测");
    }

    const riskLevel =
      input.playerDamageTaken >= 240 || input.zeroQiEvents > 0 || (input.specialCastTotal >= 2 && counterRate < 0.34)
        ? "hot"
        : input.playerDamageTaken >= 120 || punishConversionRate < 0.75 || input.specialCastTotal <= 0
          ? "watch"
          : "stable";
    const riskLabel = riskLevel === "hot" ? "热区" : riskLevel === "watch" ? "观察" : "稳定";

    return {
      riskLevel,
      summaryLabel: `校准${riskLabel}: 反制${input.counterRewardTotal}/${input.specialCastTotal} 破绽${input.punishHitsLanded}/${input.punishWindowCount} 受伤${input.playerDamageTaken}`,
      counterRate: Math.round(counterRate * 100) / 100,
      punishConversionRate: Math.round(punishConversionRate * 100) / 100,
      topThreatLabel,
      notes: notes.slice(0, 3),
    };
  }

  private getNightlordSpecialCastTotal(record: Record<string, number>): number {
    return Object.entries(record)
      .filter(([key]) => !key.endsWith(":hit"))
      .reduce((sum, [, value]) => sum + value, 0);
  }

  private getNightlordTrialCounterFocusLabel(trialId: NightlordTrialId): string {
    switch (trialId) {
      case "inkBladeTrial":
      case "inkBladeP1Trial":
      case "inkBladeP2Trial":
      case "inkBladeP3Trial":
        return "防御/弹反收招";
      case "bloodMoonTrial":
      case "bloodMoonP1Trial":
      case "bloodMoonP2Trial":
      case "bloodMoonP3Trial":
        return "闪避后回身";
      case "abbotTrial":
      case "abbotP1Trial":
      case "abbotP2Trial":
      case "abbotP3Trial":
        return "守势回内力";
      default:
        return "对应反制";
    }
  }

  private getTopNightlordRecordEntry(record: Record<string, number>): { key: string; value: number } | null {
    return (
      Object.entries(record)
        .filter(([, value]) => value > 0)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([key, value]) => ({ key, value }))[0] ?? null
    );
  }

  private getPlayerHurtCrySoundId(): SoundId {
    switch (this.playerArtVariantId) {
      case "female":
      case "wudu":
        return "player-hurt-cry-female";
      case "tangmen":
        return "player-hurt-cry-default";
      case "monk":
        return "player-hurt-cry-monk";
      case "nun":
        return "player-hurt-cry-nun";
      default:
        return "player-hurt-cry-default";
    }
  }

  private getPlayerDeathCrySoundId(): SoundId {
    switch (this.playerArtVariantId) {
      case "female":
      case "wudu":
        return "player-death-cry-female";
      case "tangmen":
        return "player-death-cry-default";
      case "monk":
        return "player-death-cry-monk";
      case "nun":
        return "player-death-cry-nun";
      default:
        return "player-death-cry-default";
    }
  }

  private soundAt(x: number, volume = 1): AudioPlayOptions {
    const camera = this.cameras.main;
    const viewWidth = camera.width;
    return {
      x,
      listenerX: camera.scrollX + viewWidth / 2,
      maxPanDistance: Math.max(240, viewWidth * 0.45),
      volume,
    };
  }

  private consumeDebugStartWaveNumber(): number {
    if (!import.meta.env.DEV) return 1;
    const rawWave = this.registry.get("debugStartWave");
    this.registry.set("debugStartWave", undefined);
    if (typeof rawWave !== "number" || !Number.isFinite(rawWave)) return 1;
    return Phaser.Math.Clamp(Math.round(rawWave), 1, this.waveMgr.totalWaveCount);
  }

  private consumeDebugSpawnIndex(): number | undefined {
    if (!import.meta.env.DEV) return undefined;
    const rawIndex = this.registry.get("debugSpawnIndex");
    this.registry.set("debugSpawnIndex", undefined);
    if (typeof rawIndex !== "number" || !Number.isFinite(rawIndex)) return undefined;
    return Math.max(0, Math.floor(rawIndex));
  }

  restartForTestWave(levelNumber: number, waveNumber: number) {
    if (!import.meta.env.DEV) return;
    const wave = Phaser.Math.Clamp(Math.round(waveNumber), 1, this.waveMgr.totalWaveCount);
    if (Number.isFinite(levelNumber)) {
      this.registry.set("currentLevel", Phaser.Math.Clamp(Math.round(levelNumber) - 1, 0, Levels.length - 1));
    }
    this.registry.set("debugStartWave", wave);
    this.scene.restart();
  }

  restartRunWithSeedForTest(seed: number, waveNumber = 1, autoLoadout = false, levelNumber?: number) {
    if (!import.meta.env.DEV) return;
    const runSeed = Number.isFinite(seed) ? Math.round(seed) : 0;
    const wave = Phaser.Math.Clamp(Math.round(waveNumber), 1, this.waveMgr?.totalWaveCount ?? 999);
    if (levelNumber !== undefined && Number.isFinite(levelNumber)) {
      this.registry.set("currentLevel", Phaser.Math.Clamp(Math.round(levelNumber) - 1, 0, Levels.length - 1));
    }
    this.registry.set("debugRunSeed", runSeed);
    this.registry.set("debugStartWave", wave);
    this.registry.set("debugAutoLoadout", autoLoadout);
    this.scene.restart();
  }

  forceNetplayDisconnectForTest(): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    if (!this.multiplayerClient) return "netplay client not active";
    return this.multiplayerClient.forceUnexpectedDisconnectForTest()
      ? "netplay disconnect forced"
      : "netplay socket not open";
  }

  showSkillRewardChoiceForTest(rewardKind: EncounterRewardKind = "attack"): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    return this.waveMgr.showSkillRewardChoiceForTest(rewardKind);
  }

  addRunTreasureForTest(treasureId: string): string {
    if (!import.meta.env.DEV) return "debug tool unavailable";
    if (!this.player) return "player unavailable";
    if (!(treasureId in RunTreasureConfigs)) return `unknown run treasure: ${treasureId}`;
    const id = treasureId as RunTreasureId;
    const added = this.player.addRunTreasure(id);
    this.hudDirty = true;
    return added
      ? `run treasure added: ${getRunTreasureLabel(id)}`
      : `run treasure not added: ${getRunTreasureLabel(id)}`;
  }

  restartForTestSpawn(spawnIndex: number) {
    if (!import.meta.env.DEV) return;
    if (!Number.isFinite(spawnIndex)) return;
    this.registry.set("debugSpawnIndex", Math.max(0, Math.floor(spawnIndex)));
    this.scene.restart();
  }

  setBossHealthForTest(health: number) {
    if (!import.meta.env.DEV) return;
    const boss = this.enemies.find((enemy) => enemy.isBoss && enemy.state !== "dead");
    if (!boss) return;
    boss.health = Phaser.Math.Clamp(health, 1, boss.maxHealth);
    this.hudDirty = true;
  }

  startNightlordForTest(
    nightlordId: NightlordId = "inkBlade",
    routeNodeIds: readonly EncounterNodeId[] = [],
    phase = 1,
  ): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    if (!this.player) return "玩家不可用";

    this.resetBattleForTest();
    this.nightlordCombatStats = createNightlordCombatStats();
    const anchor = {
      id: "dev_nightlord",
      label: "Dev Seal",
      x: this.player.body.x + 128,
      y: this.player.body.y + 220,
    };
    const result = this.waveMgr.startNightlordForTest(nightlordId, routeNodeIds, anchor);
    const phaseResult = this.setBossPhaseForTest(phase);
    const boss = this.getActiveBossForTest();
    if (boss) this.positionPlayerForBossSpecialForTest(boss);
    this.hudDirty = true;
    return `${result} / ${phaseResult}`;
  }

  startNightlordTrialForTest(trialId: NightlordTrialId = "inkBladeTrial"): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    if (!this.player) return "玩家不可用";

    const preset = getNightlordTrialPreset(trialId);
    this.resetBuildForTest();
    preset.buildSkills.forEach((skillId, index) => {
      this.equipRandomSkillForTest(skillId, 3 + index);
    });
    const result = this.startNightlordForTest(preset.nightlordId, preset.routeNodeIds, preset.phase);
    this.nightlordCombatStats.trialId = preset.id;
    this.nightlordCombatStats.trialLabel = preset.label;
    this.nightlordCombatStats.trialIntentLabel = preset.intentLabel;
    this.nightlordCombatStats.trialStartedAtMs = this.time.now;
    this.recordNightlordPlayerResourceSample(this.time.now);
    this.recordNightlordTimelineEvent(`试炼开始 ${preset.label}`, preset.phase);
    this.message = `试炼: ${preset.label} / ${preset.intentLabel}`;
    this.hudDirty = true;
    return `${preset.label} 已就绪 / ${result} / ${this.getBuildSummaryForTest()}`;
  }

  setBossPhaseForTest(phase: number): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    const boss = this.getActiveBossForTest();
    if (!boss) return "首领不可用";

    const previousPhase = boss.bossPhase;
    const healthRatio = this.getBossHealthRatioForPhaseForTest(phase);
    boss.health = Phaser.Math.Clamp(Math.round(boss.maxHealth * healthRatio), 1, boss.maxHealth);
    boss.bossPhase = this.waveMgr.getBossPhase(boss.health, boss.maxHealth);
    boss.nextAttackAt = this.time.now;
    boss.nextBossSpecialAt = 0;
    boss.bossSpecialMove = null;
    boss.bossPunishUntil = 0;
    boss.bossPunishDamageMultiplier = 1;
    boss.bossPunishPoiseMultiplier = 1;
    boss.bossCounterRewardUntil = 0;
    boss.bossCounterRewardMethod = null;
    boss.bossCounterRewardLabel = "";
    this.clearBossComboFollowupState(boss);
    boss.state = "chase";
    boss.setVelocity(0, 0);
    boss.updateOverheadUi();
    if (boss.bossPhase !== previousPhase && boss.bossPhase > 1) {
      this.showBossPhaseCue(boss);
    }
    this.hudDirty = true;
    return `首领阶段 P${boss.bossPhase}`;
  }

  forceBossSpecialForTest(): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    if (!this.player) return "玩家不可用";
    const boss = this.getActiveBossForTest();
    if (!boss) return "首领不可用";
    const special = getBossSpecialMoveForKind(boss.kind);
    if (!special) return `${getEnemyKindDisplayLabel(boss.kind)}没有绝招`;

    this.positionPlayerForBossSpecialForTest(boss, special);
    const distance = Phaser.Math.Distance.Between(this.player.body.x, this.player.body.y, boss.body.x, boss.body.y);
    boss.state = "chase";
    boss.stateUntil = 0;
    boss.hasHit = false;
    boss.nextAttackAt = this.time.now;
    boss.nextBossSpecialAt = 0;
    boss.bossSpecialMove = null;
    boss.bossPunishUntil = 0;
    boss.bossPunishDamageMultiplier = 1;
    boss.bossPunishPoiseMultiplier = 1;
    boss.bossCounterRewardUntil = 0;
    boss.bossCounterRewardMethod = null;
    boss.bossCounterRewardLabel = "";
    this.clearBossComboFollowupState(boss);
    boss.warning.setVisible(false);
    boss.setVelocity(0, 0);

    const started = this.tryStartBossSpecialMove(boss, this.time.now, distance, true);
    this.hudDirty = true;
    return started ? `${special.label} 已在 P${boss.bossPhase} 触发` : `${special.label} 未触发`;
  }

  counterBossSpecialForTest(method?: BossSpecialCounterMethod): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    const boss = this.getActiveBossForTest();
    if (!boss) return "首领不可用";
    const special = getBossSpecialMoveById(boss.bossSpecialMove) ?? getBossSpecialMoveForKind(boss.kind);
    if (!special) return `${getEnemyKindDisplayLabel(boss.kind)}没有绝招`;
    const counterMethod = method ?? special.counterWindow;
    const reward = getBossSpecialCounterReward(special, counterMethod);
    if (!reward) return `${special.label}没有${this.formatBossCounterMethodLabel(counterMethod)}奖励`;

    this.applyBossSpecialCounterReward(boss, special, counterMethod);
    if (boss.bossSpecialMove === special.id) {
      const recoverMs = Math.max(180, Math.round(EnemyConfigs[boss.kind].recoverMs * special.recoverMultiplier));
      boss.hasHit = true;
      boss.warning.setVisible(false);
      boss.state = "recover";
      boss.stateUntil = this.time.now + recoverMs;
      boss.nextAttackAt = Math.max(boss.nextAttackAt, this.time.now + recoverMs + 260);
      this.openBossPunishWindow(boss, special, this.time.now, recoverMs);
      boss.bossSpecialMove = null;
      boss.updateOverheadUi();
    }
    return `${reward.label} 已反制 ${special.label}`;
  }

  aimPlayerAtBossForTest(durationMs = 1200): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    const boss = this.getActiveBossForTest();
    if (!boss) return "首领不可用";
    const angle = Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, boss.body.x, boss.body.y);
    this.testAimOverrideAngle = angle;
    this.testAimOverrideUntil = this.time.now + Math.max(80, durationMs);
    this.player.facing = angle;
    this.player.body.setRotation(angle);
    return `已瞄准${getEnemyKindDisplayLabel(boss.kind)}`;
  }

  damageBossForTest(damage = 18, poiseDamage = 14): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    const boss = this.getActiveBossForTest();
    if (!boss) return "首领不可用";

    const angle = Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, boss.body.x, boss.body.y);
    this.combat.damageEnemy(boss, Math.max(0, damage), Math.max(0, poiseDamage), 36, angle);
    this.hudDirty = true;
    return `${getEnemyKindDisplayLabel(boss.kind)} ${Math.round(boss.health)}/${Math.round(boss.maxHealth)}`;
  }

  recoverPlayerForTest(): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    this.player.health = this.player.maxHealth;
    this.player.qi = this.player.maxQi;
    this.player.poise = this.player.maxPoise;
    if (this.player.state === "dead") this.player.state = "idle";
    this.player.setVelocity(0, 0);
    this.hudDirty = true;
    return `玩家 ${Math.round(this.player.health)}/${Math.round(this.player.maxHealth)}`;
  }

  fortifyPlayerForTest(health = 900, poise = 420, qi = 320): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    this.player.maxHealth = Math.max(this.player.maxHealth, health);
    this.player.maxPoise = Math.max(this.player.maxPoise, poise);
    this.player.maxQi = Math.max(this.player.maxQi, qi);
    this.player.health = this.player.maxHealth;
    this.player.poise = this.player.maxPoise;
    this.player.qi = this.player.maxQi;
    if (this.player.state === "dead") this.player.state = "idle";
    this.player.setVelocity(0, 0);
    this.hudDirty = true;
    return `玩家已强化 ${Math.round(this.player.health)}/${Math.round(this.player.maxHealth)}`;
  }

  getNightlordDebugSummaryForTest(): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    const nightlord = this.waveMgr.getNightlordHudState();
    const pressure = this.waveMgr.getNightlordRoutePressureRuntime();
    const boss = this.getActiveBossForTest();
    const bossPart = boss
      ? `${getEnemyKindDisplayLabel(boss.kind)} P${boss.bossPhase} ${Math.ceil(boss.health)}/${Math.ceil(boss.maxHealth)}`
      : "无首领";
    return `${nightlord.label} 路线=${nightlord.routeModifierCount} ${bossPart} 绝招冷却x${pressure.specialCooldownMultiplier} 战场x${pressure.battlefieldPulseMultiplier} 增援=${pressure.addSpawnCount}`;
  }

  getNightlordRewriteFulfillmentForTest(): string {
    if (!import.meta.env.DEV) return JSON.stringify({ ok: false, reason: "调试工具不可用" });
    const expected = this.waveMgr.getNightlordRewriteFulfillmentRuntime();
    const boss = this.getActiveBossForTest();
    const aliveEnemies = this.enemies.filter((enemy) => enemy.state !== "dead");
    const adds = aliveEnemies.filter((enemy) => !enemy.isBoss);

    return JSON.stringify({
      ok: true,
      expected,
      actual: {
        boss: boss
          ? {
              kind: boss.kind,
              health: Math.round(boss.health),
              maxHealth: Math.round(boss.maxHealth),
              baseHealth: EnemyConfigs[boss.kind].health,
              phase: boss.bossPhase,
              state: boss.state,
              nextAttackMs: Math.max(0, Math.round(boss.nextAttackAt - this.time.now)),
              nextSpecialMs: Math.max(0, Math.round(boss.nextBossSpecialAt - this.time.now)),
              specialMove: boss.bossSpecialMove,
            }
          : null,
        enemyCount: aliveEnemies.length,
        addSpawnCount: adds.length,
        addSpawnKinds: adds.map((enemy) => enemy.kind),
      },
    });
  }

  setPlayerStateForTest(state: FighterState) {
    if (!import.meta.env.DEV) return;
    if (!this.player) return;
    this.player.state = state;
    this.player.setVelocity(0, 0);
    this.hudDirty = true;
  }

  setPlayerWeaponForTest(weapon: WeaponKind): string {
    if (!import.meta.env.DEV) return "仅调试环境可用";
    if (!this.player) return "玩家不可用";
    if (!WeaponKinds.includes(weapon)) return `未知武器：${weapon}`;
    this.ensurePlayerWeaponVariantArt(weapon);
    this.player.weapon = weapon;
    this.player.blade.setFillStyle(WeaponConfigs[weapon].bladeColor);
    this.hudDirty = true;
    return `武器已切换为${WeaponConfigs[weapon].label}`;
  }

  setPlayerFacingForTest(angle: number): string {
    if (!import.meta.env.DEV) return "仅调试环境可用";
    if (!this.player) return "玩家不可用";
    if (!Number.isFinite(angle)) return `朝向无效：${angle}`;
    this.testAimOverrideAngle = angle;
    this.testAimOverrideUntil = this.time.now + 5000;
    this.player.setFacingForTest(angle);
    this.hudDirty = true;
    return `朝向已设为 ${angle.toFixed(4)}`;
  }

  teleportPlayerForTest(x: number, y: number): string {
    if (!import.meta.env.DEV) return "仅调试环境可用";
    if (!this.player) return "玩家不可用";
    if (!Number.isFinite(x) || !Number.isFinite(y)) return `坐标无效：${x}, ${y}`;

    const target = this.findNearestWalkablePointForTest(x, y);
    this.player.body.setPosition(target.x, target.y);
    this.player.setVelocity(0, 0);
    if (this.player.state !== "dead") {
      this.player.state = "idle";
    }
    this.player.isGuarding = false;
    this.lastPlayerPosition = { x: target.x, y: target.y };

    const camera = this.cameras.main;
    camera.scrollX = target.x - camera.width * 0.5;
    camera.scrollY = target.y - camera.height * 0.5;
    if (this.multiplayerCameraTarget) {
      this.multiplayerCameraTarget.setPosition(target.x, target.y);
      camera.startFollow(this.multiplayerCameraTarget, true, 1, 1);
    } else {
      camera.startFollow(this.player.body, true, 1, 1);
    }

    this.hudDirty = true;
    const suffix = target.adjusted ? `，由 ${Math.round(x)},${Math.round(y)} 调整` : "";
    return `玩家已传送到 ${Math.round(target.x)},${Math.round(target.y)}${suffix}`;
  }

  async preloadMapArtForTest(x: number, y: number, padding = 1024, limit = 16): Promise<string> {
    if (!import.meta.env.DEV) return "仅调试环境可用";
    if (!Number.isFinite(x) || !Number.isFinite(y)) return `坐标无效：${x}, ${y}`;
    if (!(this.arenaObj instanceof TilemapArena)) return "当前地图不支持美术预加载";
    return this.arenaObj.preloadMapArtForTest(x, y, padding, limit);
  }

  private preloadInitialMapArt(x: number, y: number): void {
    if (!(this.arenaObj instanceof TilemapArena)) return;
    void this.arenaObj.preloadMapArtAround(x, y);
  }

  getMapArtDebugForTest(x?: number, y?: number, padding?: number): MapArtDebugEntry[] {
    if (!import.meta.env.DEV) return [];
    if (!(this.arenaObj instanceof TilemapArena)) return [];
    return this.arenaObj.getMapArtDebugForTest(x, y, padding);
  }

  private findNearestWalkablePointForTest(x: number, y: number): { x: number; y: number; adjusted: boolean } {
    const margin = 48;
    const clamped = {
      x: Phaser.Math.Clamp(x, this.arena.x + margin, this.arena.x + this.arena.width - margin),
      y: Phaser.Math.Clamp(y, this.arena.y + margin, this.arena.y + this.arena.height - margin),
    };
    if (this.arenaObj?.isPointWalkable(clamped.x, clamped.y)) {
      return { ...clamped, adjusted: clamped.x !== x || clamped.y !== y };
    }

    for (let radius = 32; radius <= 640; radius += 32) {
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 12) {
        const point = {
          x: Phaser.Math.Clamp(
            clamped.x + Math.cos(angle) * radius,
            this.arena.x + margin,
            this.arena.x + this.arena.width - margin,
          ),
          y: Phaser.Math.Clamp(
            clamped.y + Math.sin(angle) * radius,
            this.arena.y + margin,
            this.arena.y + this.arena.height - margin,
          ),
        };
        if (this.arenaObj?.isPointWalkable(point.x, point.y)) {
          return { ...point, adjusted: true };
        }
      }
    }

    return { ...clamped, adjusted: true };
  }

  getPlayerArtDebugForTest(): { weapon: WeaponKind; animationKey: string; artVariantId: PlayerArtVariantId } | null {
    if (!import.meta.env.DEV || !this.player) return null;
    return {
      weapon: this.player.weapon,
      animationKey: this.player.getCurrentAnimationKeyForTest(),
      artVariantId: this.player.artVariantId,
    };
  }

  setTimeOfDayForTest(timeOfDay: TimeOfDayId) {
    if (!import.meta.env.DEV) return;
    if (!this.arenaObj) return;
    const index = TimeOfDaySequence.indexOf(timeOfDay);
    if (index < 0) return;
    this.timeOfDayIndex = index;
    this.currentTimeOfDay = TimeOfDaySequence[this.timeOfDayIndex];
    this.nextTimeOfDayAt = this.time.now + TimeOfDayStageDurationMs;
    this.arenaObj.setTimeOfDay(this.currentTimeOfDay, 0);
    this.hudDirty = true;
  }

  triggerHitStopForTest(durationMs: number, timeScale: number) {
    if (!import.meta.env.DEV) return;
    this.vfx.hitStop(durationMs, timeScale);
  }

  getTimeScaleForTest(): number {
    if (!import.meta.env.DEV) return 1;
    return this.time.timeScale;
  }

  isPointWalkableForTest(x: number, y: number): boolean {
    if (!import.meta.env.DEV) return true;
    if (!this.arenaObj) return true;
    return this.arenaObj.isPointWalkable(x, y);
  }

  clearEnemiesForTest(checkWaveClear = true) {
    if (!import.meta.env.DEV) return;
    const hadEnemies = this.enemies.length > 0;
    for (const enemy of [...this.enemies]) {
      enemy.state = "dead";
      this.enemyGroup.remove(enemy.body);
      enemy.destroy();
    }
    this.enemies.length = 0;
    if (hadEnemies && checkWaveClear) {
      this.waveMgr.checkWaveClear(this.gameOver);
    }
    this.hudDirty = true;
  }

  spawnEnemyForTest(kind: EnemyKind = "raider", offsetX = 72, offsetY = 0) {
    if (!import.meta.env.DEV) return;
    if (!this.player || !this.enemyGroup) return;

    const enemy = new Enemy(this, kind, this.player.body.x + offsetX, this.player.body.y + offsetY);
    this.waveMgr.applyCurrentNightTideToEnemy(enemy);
    enemy.nextAttackAt = this.time.now + this.getEnemyAttackDelay(enemy, 700, 1200);
    this.enemyGroup.add(enemy.body);
    this.enemies.push(enemy);
    this.combat?.setEnemies(this.enemies);
    this.hudDirty = true;
  }

  spawnBaselineEnemyGroupForTest() {
    if (!import.meta.env.DEV) return;
    this.clearEnemiesForTest(false);
    this.spawnEnemyForTest("raider", 96, -24);
    this.spawnEnemyForTest("raider", 112, 54);
    this.spawnEnemyForTest("brute", 168, 8);
    this.spawnEnemyForTest("archer", 230, -72);
  }

  forceEnemyWindupForTest(kind: EnemyKind = "raider", offsetX = 96, offsetY = 0, windupMs = 900): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    if (!this.player || !this.enemyGroup) return "玩家不可用";

    const enemy = this.createCombatReadabilityEnemyForTest(kind, offsetX, offsetY);
    enemy.state = "windup";
    enemy.stateUntil = this.time.now + Math.max(180, windupMs);
    enemy.hasHit = false;
    enemy.setVelocity(0, 0);
    enemy.updateOverheadUi();
    this.showEnemyWindupFeedback(
      enemy,
      Math.max(180, windupMs),
      enemy.isBoss ? 0.72 : 0.58,
      enemy.isBoss ? 3 : 2,
      0.25,
    );
    this.hudDirty = true;
    return `${getEnemyKindDisplayLabel(kind)}已进入蓄力`;
  }

  forceEnemyStrikeForTest(kind: EnemyKind = "raider", offsetX = 96, offsetY = 0): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    if (!this.player || !this.enemyGroup) return "玩家不可用";

    const enemy = this.createCombatReadabilityEnemyForTest(kind, offsetX, offsetY);
    enemy.state = "strike";
    enemy.stateUntil = this.time.now + 260;
    enemy.hasHit = true;
    enemy.warning.setVisible(false);
    enemy.setVelocity(0, 0);
    enemy.updateOverheadUi();
    const attackVfxScale = this.getEnemyAttackVfxScale(enemy);
    enemy.playAttackPose(enemy.isBoss ? 1.15 : 1);
    this.vfx.showEnemyStrikeCue(enemy, attackVfxScale, this.getEnemyTelegraphCue(enemy));
    this.vfx.showEnemyAttackEffect(enemy.kind, enemy.body.x, enemy.body.y, enemy.facing, attackVfxScale);
    this.hudDirty = true;
    return `${getEnemyKindDisplayLabel(kind)}已出招`;
  }

  private createCombatReadabilityEnemyForTest(kind: EnemyKind, offsetX: number, offsetY: number): Enemy {
    this.clearEnemiesForTest(false);
    const enemy = new Enemy(this, kind, this.player.body.x + offsetX, this.player.body.y + offsetY);
    this.waveMgr.applyCurrentNightTideToEnemy(enemy);
    enemy.setFacing(Phaser.Math.Angle.Between(enemy.body.x, enemy.body.y, this.player.body.x, this.player.body.y));
    enemy.nextAttackAt = this.time.now;
    this.enemyGroup.add(enemy.body);
    this.enemies.push(enemy);
    this.combat?.setEnemies(this.enemies);
    return enemy;
  }

  equipRandomSkillForTest(skillId: SkillId, slot?: number): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    if (!this.player || !SkillConfigs[skillId]) return "未知秘籍";

    const existingSlot = this.player.skillBar.indexOf(skillId);
    if (existingSlot >= 0) {
      this.player.skillCooldowns[existingSlot] = 0;
      this.hudDirty = true;
      return `${SkillConfigs[skillId].label}已在第 ${existingSlot + 1} 格`;
    }

    const previousSynergyState = createSkillSynergyState(this.player.skillBar);
    const targetSlot = this.getTestRandomSkillSlot(slot);
    const equipped =
      targetSlot !== null ? this.player.replaceRandomSkill(targetSlot, skillId) : this.player.equipRandomSkill(skillId);
    const fallbackEquipped = !equipped && this.player.skillBar[3] ? this.player.replaceRandomSkill(3, skillId) : false;
    const didEquip = equipped || fallbackEquipped;

    const nextSlot = this.player.skillBar.indexOf(skillId);
    if (nextSlot >= 0) this.player.skillCooldowns[nextSlot] = 0;
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, SkillConfigs[skillId].label);
    this.showSkillSynergyActivation(previousSynergyState, createSkillSynergyState(this.player.skillBar));
    audio.play("ui-confirm", this.soundAt(this.player.body.x, 0.5));
    this.hudDirty = true;
    return didEquip ? `${SkillConfigs[skillId].label}已装备` : "没有可用随机格";
  }

  setSkillLevelForTest(skillId: SkillId, level: number): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    if (!this.player || !SkillConfigs[skillId]) return "未知秘籍";
    if (!this.player.skillBar.includes(skillId)) {
      this.equipRandomSkillForTest(skillId);
    }

    const nextLevel = Phaser.Math.Clamp(Math.round(level), 0, MaxSkillUpgradeLevel);
    if (nextLevel <= 0) {
      delete this.player.skillLevels[skillId];
    } else {
      this.player.skillLevels = { ...this.player.skillLevels, [skillId]: nextLevel };
    }

    const slot = this.player.skillBar.indexOf(skillId);
    if (slot >= 0) this.player.skillCooldowns[slot] = 0;
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, `${SkillConfigs[skillId].label}+${nextLevel}`);
    audio.play("ui-confirm", this.soundAt(this.player.body.x, 0.5));
    this.hudDirty = true;
    return `${SkillConfigs[skillId].label} ${nextLevel}级`;
  }

  resetBuildForTest(): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    if (!this.player) return "玩家不可用";
    this.player.skillBar = createInitialSkillBar(this.waveMgr.selectedSectBuildId);
    this.player.skillLevels = {};
    this.player.skillRewardOfferHistory = { ...EmptySkillRewardOfferHistory };
    this.player.skillCooldowns = [0, 0, 0, 0, 0, 0];
    this.player.skillMaxHealthBonus = 0;
    this.player.skillMaxQiBonus = 0;
    this.player.skillDamageBonus = 0;
    this.player.skillMoveSpeedBonus = 0;
    this.player.skillWeaponDamageBonus = 0;
    this.player.skillWeaponPoiseDamageBonus = 0;
    this.player.skillWeaponCooldownReduction = 0;
    this.player.skillSynergyRescueUsed = false;
    this.player.clearRunTreasures();
    this.player.maxHealth = PlayerConfig.health;
    this.player.maxQi = PlayerConfig.maxQi;
    this.player.health = Math.min(this.player.health, this.player.maxHealth);
    this.player.qi = Math.min(this.player.qi, this.player.maxQi);
    this.nextMobilitySynergyDashAt = 0;
    this.hudDirty = true;
    return "构筑已重置";
  }

  resetBattleForTest(): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    if (!this.player) return "玩家不可用";
    this.clearEnemiesForTest(false);
    this.player.health = this.player.maxHealth;
    this.player.qi = this.player.maxQi;
    this.player.poise = this.player.maxPoise;
    this.player.state = "idle";
    this.player.isGuarding = false;
    this.player.comboCount = 0;
    this.player.comboWindowUntil = 0;
    this.player.invulnerableUntil = 0;
    this.player.counterUntil = 0;
    this.player.lastDamageTakenAt = 0;
    this.player.parryWindowUntil = 0;
    this.player.ironWallUntil = 0;
    this.player.shieldReductionUntil = 0;
    this.player.speedBonusUntil = 0;
    this.player.attackBonusUntil = 0;
    this.player.runTreasureDashSkillDamageUntil = 0;
    this.player.skillSynergyRescueUsed = false;
    this.player.skillCooldowns = [0, 0, 0, 0, 0, 0];
    this.nextMobilitySynergyDashAt = 0;
    this.itemUseCooldownUntil = 0;
    this.itemEffectUntilById = {};
    this.player.itemBar = DefaultItemBar.map((item) => ({ ...item }));
    this.player.setVelocity(0, 0);
    this.gameOver = false;
    this.resting = false;
    this.message = "";
    this.hudDirty = true;
    return "战斗已重置";
  }

  defeatPlayerForTest(reason = "测试败北"): string {
    if (!import.meta.env.DEV) return "调试工具不可用";
    if (!this.player) return "玩家不可用";

    this.player.health = 0;
    this.player.state = "dead";
    this.player.setVelocity(0, 0);
    this.endRunDefeated(reason);
    this.hudDirty = true;
    return reason;
  }

  getBuildSummaryForTest(): string {
    if (!import.meta.env.DEV || !this.player) return "调试工具不可用";
    return this.player.skillBar
      .map((skillId, index) => {
        if (!skillId) return `${index + 1}: 空`;
        const level = getSkillUpgradeLevel(this.player.skillLevels, skillId);
        const suffix = level > 0 ? `+${level}` : "";
        return `${index + 1}: ${SkillConfigs[skillId].label}${suffix}`;
      })
      .join(" | ");
  }

  private getActiveBossForTest(): Enemy | null {
    if (!import.meta.env.DEV) return null;
    return this.enemies.find((enemy) => enemy.isBoss && enemy.state !== "dead") ?? null;
  }

  private getBossHealthRatioForPhaseForTest(phase: number): number {
    const targetPhase = Phaser.Math.Clamp(Math.round(phase), 1, 4);
    switch (targetPhase) {
      case 1:
        return 0.92;
      case 2:
        return 0.58;
      case 3:
        return 0.28;
      default:
        return 0.12;
    }
  }

  private positionPlayerForBossSpecialForTest(boss: Enemy, special: BossSpecialMoveRuntime | null = null) {
    if (!this.player) return;
    const cfg = EnemyConfigs[boss.kind];
    const move = special ?? getBossSpecialMoveForKind(boss.kind);
    const minRatio = move ? move.minDistanceRatio + 0.08 : 0.85;
    const maxRatio = move ? move.maxDistanceRatio - 0.08 : 1.15;
    const ratio = Phaser.Math.Clamp(1.05, minRatio, Math.max(minRatio, maxRatio));
    const distance = Math.max(48, cfg.attackRange * ratio);
    const x = Phaser.Math.Clamp(boss.body.x + distance, ArenaConfig.x + 96, ArenaConfig.x + ArenaConfig.width - 96);
    const y = Phaser.Math.Clamp(boss.body.y, ArenaConfig.y + 96, ArenaConfig.y + ArenaConfig.height - 96);

    this.player.body.setPosition(x, y);
    this.player.setVelocity(0, 0);
    boss.setFacing(Phaser.Math.Angle.Between(boss.body.x, boss.body.y, this.player.body.x, this.player.body.y));
    boss.updateOverheadUi();
  }

  private getTestRandomSkillSlot(slot?: number): number | null {
    if (typeof slot !== "number" || !Number.isInteger(slot)) return null;
    return Phaser.Math.Clamp(Math.trunc(slot), 3, 5);
  }
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function formatInterpolationModeShortLabel(mode: MultiplayerRemoteInterpolationMode): string {
  switch (mode) {
    case "hold":
      return "停";
    case "interpolate":
      return "插";
    case "extrapolate":
      return "推";
    case "snap":
      return "跳";
  }
}

function getEnemyKindDisplayLabel(kind: EnemyKind): string {
  switch (kind) {
    case "raider":
      return "刀匪";
    case "brute":
      return "莽汉";
    case "archer":
      return "弓手";
    case "assassin":
      return "刺客";
    case "fallenMonk":
      return "堕僧";
    case "rogueSwordsman":
      return "游剑客";
    case "flowerThief":
      return "采花贼";
    case "wuxingAcolyte":
      return "五行徒";
    case "tombTraitor":
      return "古墓叛徒";
    case "shaolinTraitor":
      return "少林叛僧";
    case "wudangOutcast":
      return "武当弃徒";
    case "emeiRenegade":
      return "峨眉叛徒";
    case "tangmenDefector":
      return "唐门叛客";
    case "beggarGangRogue":
      return "丐帮恶徒";
    case "ironUmbrellaGuest":
      return "铁伞客";
    case "operaMaskAssassin":
      return "戏面刺客";
    case "miaoBellGushi":
      return "苗铃蛊师";
    case "boatHookRogue":
      return "船钩贼";
    case "escortBoxBrute":
      return "镖箱壮汉";
    case "whiteLotusEnvoy":
      return "白莲使";
    case "jinyiGuard":
      return "锦衣卫";
    case "xiyuBladeNomad":
      return "西域刀客";
    case "mechanismBoxAgent":
      return "机匣客";
    case "qinStringKiller":
      return "琴弦杀手";
    case "saltPoleFighter":
      return "盐棍手";
    case "talismanDaoist":
      return "符箓道士";
    case "eliteIronGuard":
      return "Iron Guard";
    case "eliteRedArcher":
      return "Red Archer";
    case "eliteShadowAssassin":
      return "Shadow Assassin";
    case "eliteBellCultist":
      return "Bell Cultist";
    case "elitePoisonHermit":
      return "Poison Hermit";
    case "eliteBannerCaptain":
      return "Banner Captain";
    case "inkBladeNightlord":
      return "墨刃夜主";
    case "bloodMoonGeneral":
      return "血月将军";
    case "emptyTempleAbbot":
      return "空寺住持";
    case "boss":
      return "首领";
  }
}

function getStoredSectStartingWeapon(): WeaponKind {
  const selectedCharacterSectId = getCharacterIdentity(getSelectedPlayerArtVariantId()).sectId;
  try {
    const stored = localStorage.getItem(SectBuildStorageKey);
    return SectBuildConfigs[stored ? parseSectId(stored) : selectedCharacterSectId].startingWeaponId;
  } catch {
    return SectBuildConfigs[selectedCharacterSectId].startingWeaponId;
  }
}
