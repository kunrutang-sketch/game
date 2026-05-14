import Phaser from "phaser";
import { audio, type SoundId } from "../audio/AudioManager";
import {
  ItemConfigs,
  SkillConfigs,
  isCoreSupplyItem,
  isTacticalItem,
  type ItemId,
  type SkillId,
} from "../config/GameConfig";
import { getSkillUpgradeDescription, MaxSkillUpgradeLevel } from "../combat/SkillLoadout";
import { getItemIconTextureKey } from "../assets/ItemIconArt";
import { getRunTreasureIconTextureKey } from "../assets/RunTreasureIconArt";
import { getSkillIconTextureKey } from "../assets/SkillIconArt";
import { TaskImages, TaskSpritesheets } from "../assets/ArtAudioTaskAssets";
import type { ServerRewardOffer } from "../server/AuthoritativeMatch";
import {
  RunTreasureConfigs,
  RunTreasureList,
  getRunTreasureCompendiumHintLabels,
  getRunTreasureIncomingBuildHints,
  getRunTreasureRarityPresentation,
  type RunTreasureId,
} from "../progression/RunTreasures";
import type { AsyncSocialStats } from "../game/AsyncSocial";
import type { BuildIdentitySummary } from "../game/CombatJuice";
import type { MapDensityTelemetry } from "../game/MapDensityTelemetry";
import type { RunRecapData } from "../game/RunRecap";
import type { RunScoreBreakdown } from "../game/RunScoring";
import type { OpeningHookState, RunTensionState } from "../game/RetentionLoop";
import type { SafeZonePressureSeverity } from "../game/SafeZone";
import type { MultiplayerNetworkReportHudState, MultiplayerTeamRewardHudState } from "../game/MultiplayerRoomClient";
import type { FirstRunOnboardingSnapshot } from "../game/FirstRunOnboarding";
import type { DailyChallengeHudState } from "../game/DailyChallenge";
import { isExplicitDebugMode } from "../game/RuntimeFlags";

type AudioSliderKind = "sfx" | "music";

type AudioSlider = {
  kind: AudioSliderKind;
  label: Phaser.GameObjects.Text;
  track: Phaser.GameObjects.Rectangle;
  fill: Phaser.GameObjects.Rectangle;
  knob: Phaser.GameObjects.Rectangle;
  valueText: Phaser.GameObjects.Text;
  hitArea: Phaser.GameObjects.Rectangle;
  value: number;
};

type InputEventBridge = {
  on(event: "pointermove" | "pointerup", callback: (pointer: Phaser.Input.Pointer) => void, context?: unknown): void;
  off(event: "pointermove" | "pointerup", callback: (pointer: Phaser.Input.Pointer) => void, context?: unknown): void;
};

type TuningPresetButton = {
  id: string;
  bg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
};

type TuningFeedbackButton = {
  bg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
};

type SoundAuditionEntry = {
  label: string;
  sound: SoundId;
  volume?: number;
  pan?: number;
};

type SoundAuditionButton = SoundAuditionEntry & {
  bg: Phaser.GameObjects.Rectangle;
  text: Phaser.GameObjects.Text;
};

type SkillHudEntry = NonNullable<HudState["skills"][number]>;

type HudTextBlock = Phaser.GameObjects.Text & {
  displayHeight?: number;
  height?: number;
};

type VisibleGameObject = Phaser.GameObjects.GameObject & {
  setVisible(visible: boolean): Phaser.GameObjects.GameObject;
};

type HudPointerEvent = {
  stopPropagation?: () => void;
};

type TreasureCompendiumIcon = {
  id: RunTreasureId;
  bg: Phaser.GameObjects.Rectangle;
  icon: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
};

type MultiplayerLobbyRoomButton = {
  bg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
  roomId: string | null;
  url: string | null;
  joinable: boolean;
};

type MultiplayerRewardCard = {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  badge: Phaser.GameObjects.Text;
  title: Phaser.GameObjects.Text;
  description: Phaser.GameObjects.Text;
  body: Phaser.GameObjects.Text;
  offerId: string | null;
  optionId: string | null;
};

type MultiplayerRewardReplacementButton = {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  title: Phaser.GameObjects.Text;
  subtitle: Phaser.GameObjects.Text;
  offerId: string | null;
  optionId: string | null;
  replaceSlot?: number;
  enabled: boolean;
};

type TintableImage = Phaser.GameObjects.Image & {
  clearTint: () => Phaser.GameObjects.Image;
  setTint: (tint: number) => Phaser.GameObjects.Image;
};

type CooldownDialGraphics = Phaser.GameObjects.Graphics & {
  beginPath: () => CooldownDialGraphics;
  moveTo: (x: number, y: number) => CooldownDialGraphics;
  lineTo: (x: number, y: number) => CooldownDialGraphics;
  arc: (
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    anticlockwise?: boolean,
  ) => CooldownDialGraphics;
  closePath: () => CooldownDialGraphics;
  fillPath: () => CooldownDialGraphics;
};

const AudioPanelWidth = 206;
const AudioPanelHeight = 118;
const AudioSliderWidth = 108;
const SoundAuditionPanelWidth = 272;
const SoundAuditionPanelHeight = 370;
const SoundAuditionButtonWidth = 72;
const SoundAuditionButtonHeight = 28;
const SkillTooltipWidth = 286;
const SkillSlotSize = 56;
const SkillSlotStep = 64;
const SkillIconScale = 0.39;
const ItemSlotSize = 56;
const ItemSlotStep = 64;
const ItemIconScale = 0.39;
const TreasurePanelWidth = 520;
const TreasurePanelHeight = 540;
const TreasureCompendiumIconSize = 48;
const TreasureCompendiumIconStepX = 72;
const TreasureCompendiumIconStepY = 78;
const LeftHudX = 24;
const RuntimeInfoStartY = 184;
const RuntimeInfoGap = 7;
const CompactMapPingCount = 3;
const MultiplayerLobbyPanelWidth = 320;
const MultiplayerLobbyPanelHeight = 228;
const MultiplayerLobbyMaxRooms = 5;
const MultiplayerLobbyRowHeight = 24;
const MultiplayerLobbyRowsTop = 82;
const MultiplayerRewardPanelWidth = 680;
const MultiplayerRewardPanelHeight = 360;
const MultiplayerRewardMaxOptions = 3;
const MultiplayerRewardCardWidth = 168;
const MultiplayerRewardCardHeight = 214;
const MultiplayerRewardMaxReplacementButtons = 7;
const MultiplayerRewardReplacementButtonWidth = 154;
const MultiplayerRewardReplacementButtonHeight = 54;

const SkillSoundAuditions: SoundAuditionEntry[] = [
  { label: "墨爆", sound: "skill-ink-burst", volume: 1 },
  { label: "影步", sound: "skill-shadow-step", volume: 1 },
  { label: "墨雨", sound: "skill-ink-rain", volume: 1 },
  { label: "铁壁", sound: "skill-iron-wall", volume: 1 },
  { label: "刀岚", sound: "skill-blade-storm", volume: 1 },
  { label: "幽刃", sound: "skill-phantom-blade", volume: 1 },
];

const ReferenceSoundAuditions: SoundAuditionEntry[] = [
  { label: "轻斩", sound: "whoosh-light", volume: 0.9, pan: -0.2 },
  { label: "重斩", sound: "whoosh-heavy", volume: 0.9, pan: 0.2 },
  { label: "格挡", sound: "impact-guard", volume: 0.9 },
  { label: "气爆", sound: "qi-burst", volume: 0.85 },
];

const VoiceSoundAuditions: SoundAuditionEntry[] = [
  { label: "敌亡", sound: "enemy-death-cry", volume: 1 },
  { label: "男伤", sound: "player-hurt-cry-default", volume: 1 },
  { label: "女伤", sound: "player-hurt-cry-female", volume: 1 },
  { label: "僧伤", sound: "player-hurt-cry-monk", volume: 1 },
  { label: "尼伤", sound: "player-hurt-cry-nun", volume: 1 },
  { label: "男亡", sound: "player-death-cry-default", volume: 1 },
  { label: "女亡", sound: "player-death-cry-female", volume: 1 },
  { label: "僧亡", sound: "player-death-cry-monk", volume: 1 },
  { label: "尼亡", sound: "player-death-cry-nun", volume: 1 },
];

export type HudState = {
  health: number;
  maxHealth: number;
  qi: number;
  maxQi: number;
  poise: number;
  maxPoise: number;
  wave: number;
  totalWaves: number;
  enemies: number;
  message: string;
  combo: number;
  level: number;
  totalLevels: number;
  levelName: string;
  bossHealth: number;
  bossMaxHealth: number;
  bossName: string;
  bossStatus: string;
  runStage: string;
  routeName: string;
  runEncounter: number;
  runTotalEncounters: number;
  isNightlord: boolean;
  nightTideLabel: string;
  nightTideLevel: number;
  nightlordName: string;
  nightlordBattlefieldId: string;
  nightlordBattlefieldLabel: string;
  nightlordBattlefieldSummary: string;
  nightlordBossPhase: number;
  nightlordBossPhaseLabel: string;
  nightlordRouteEchoLabel: string;
  nightlordCounterplayLabel: string;
  nightlordPunishLabel: string;
  nightlordTrialCalibrationLabel: string;
  calamityLabel: string;
  calamityAffixLine: string;
  mapMutationLabel: string | null;
  safeZone: {
    phase: string;
    radius: number;
    targetRadius: number;
    remainingMs: number;
    inside: boolean;
    edgeDistance: number;
    damagePerSecond: number;
    pressureSeverity: SafeZonePressureSeverity;
    pressureLabel: string;
    pressureDetail: string;
  };
  buffs: string[];
  insights: string[];
  skillSynergies: string[];
  relics: string[];
  runTreasures: string[];
  runTreasureSlots: Array<{
    id: string;
    label: string;
    effectLabel: string;
    playstyleLabel: string;
    routeAffinityLabels: string[];
    rarityLabel: string;
    rarityColor: number;
    rarityTextColor: string;
  }>;
  runTreasureSynergies: string[];
  runTreasureSynergyDetails: string[];
  runTreasureSetHints: string[];
  runTreasureCapacity: number;
  relicFragments: number;
  legacyTreasureLabels: string[];
  legacyDust: number;
  routeChoices: {
    active: boolean;
    instruction: string;
    choices: Array<{
      nodeId: string;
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
  };
  routeOpportunities: {
    active: boolean;
    summaryLabel: string;
    points: Array<{
      id: string;
      kind: "poiService" | "tideEdge" | "mapMutation" | "routePressure" | "routeObjective" | "routeEventChain";
      typeLabel: string;
      label: string;
      summaryLabel: string;
      detailLabel: string;
      costLabel: string;
      ambushCount: number;
      x: number;
      y: number;
      distance: number;
      direction: string;
      inRange: boolean;
      reachable: boolean;
      expiresInMs: number | null;
    }>;
  };
  dailyChallenge: DailyChallengeHudState;
  rewardChoices: {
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
  };
  nightlordObjective: {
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
  };
  mapPings: {
    active: boolean;
    pings: Array<{
      id: string;
      kind: "safeZone" | "poi" | "boss" | "route" | "reward" | "opportunity";
      label: string;
      distance: number;
      direction: string;
      priority: number;
      status: string;
    }>;
  };
  mapDensity: MapDensityTelemetry;
  onboarding: FirstRunOnboardingSnapshot;
  simulation: {
    active: boolean;
    totalCount: number;
    aliveCount: number;
    alliedAliveCount: number;
    rivalAliveCount: number;
    averageDistanceToHuman: number | null;
    averageDistanceToNextFight: number | null;
    averageDistanceToObjective: number | null;
    averageDistanceToSafeZoneEdge: number | null;
    circlePressureDeaths: number;
    poiArrivals: number;
    convergedAliveCount: number;
    openPoiCount: number;
    allyControlledPoiCount: number;
    rivalControlledPoiCount: number;
    contestedPoiCount: number;
    averageHumanDistanceToContestedPoi: number | null;
    poiStates: Array<{
      id: string;
      label: string;
      status: "open" | "allyArrived" | "rivalLooted" | "contested";
      pressure: "open" | "support" | "danger" | "contested";
      ownerFaction: "ally" | "rival" | null;
    }>;
  };
  multiplayer: {
    active: boolean;
    playtestMode: boolean;
    status: "disabled" | "connecting" | "open" | "joined" | "reconnecting" | "closed" | "error";
    url: string;
    clientId: string;
    sessionId: string;
    playerId: string | null;
    matchId: string | null;
    matchStatus: "waiting" | "running" | "ended" | null;
    tick: number | null;
    serverTimeMs: number | null;
    playerCount: number;
    aliveCount: number;
    readyCount: number;
    canStart: boolean;
    localReady: boolean;
    claimedPoiCount: number;
    contestedPoiCount: number;
    safeZonePhase: string | null;
    safeZoneRadius: number | null;
    lastEvent: string | null;
    lastError: string | null;
    lastPongLatencyMs: number | null;
    reconnectEnabled: boolean;
    reconnectAttempt: number;
    reconnectCount: number;
    reconnectRecoveredCount: number;
    lastReconnectDelayMs: number | null;
    nextReconnectDelayMs: number | null;
    lastDisconnectReason: string | null;
    lastWelcomeRecovered: boolean;
    networkReport: MultiplayerNetworkReportHudState;
    pendingInputCount: number;
    pendingAttackCount: number;
    lastSentInputSequence: number;
    lastProcessedInputSequence: number;
    lastSentAttackSequence: number;
    lastProcessedAttackSequence: number;
    lastRejectedAttackSequence: number | null;
    lastAttackRejectReason: string | null;
    lastAttackRejectCooldownUntilMs: number | null;
    lastSentLootSequence: number;
    lastProcessedLootSequence: number;
    lastSentItemSequence: number;
    lastProcessedItemSequence: number;
    lastSentReviveSequence: number;
    lastProcessedReviveSequence: number;
    lastSentRewardSequence: number;
    lastProcessedRewardSequence: number;
    pendingRewardOffer: ServerRewardOffer | null;
    teamReward: MultiplayerTeamRewardHudState;
    localInventory: Array<{
      id: string;
      label: string;
      count: number;
    }>;
    localResources: {
      health: number;
      maxHealth: number;
      qi: number;
      maxQi: number;
      poise: number;
      maxPoise: number;
      activeBuffs: string[];
    } | null;
    revivePressure: {
      downedCount: number;
      readyCount: number;
      nearestDownedPlayerId: string | null;
      nearestReviverPlayerId: string | null;
      nearestReviveDistance: number | null;
      reviveRadius: number;
      reviveDelayMs: number;
      downedSpectateAfterMs: number;
      reviveHealthRatio: number;
      shortestReviveAvailableInMs: number | null;
      shortestReviveWindowMs: number | null;
      pressureLevel: "none" | "waiting" | "ready" | "urgent" | "critical";
      pressureLabel: string;
      localCanReviveNow: boolean;
      localNearestDownedPlayerId: string | null;
      localNearestDownedDistance: number | null;
      localReviveHint: string | null;
    };
    nightlordCoopScaling: {
      playerCount: number;
      extraPlayers: number;
      bossHealthMultiplier: number;
      bossPoiseMultiplier: number;
      bossAttackDelayMultiplier: number;
      appliedBossCount: number;
      label: string;
    };
    teammates: Array<{
      id: string;
      teamId: string;
      playerVariantId: string;
      role: "damage" | "guard" | "support" | "control";
      roleLabel: string;
      roleDetail: string;
      health: number;
      maxHealth: number;
      healthRatio: number;
      distance: number;
      distanceLabel: string;
      status: "alive" | "downed" | "spectating";
      statusLabel: string;
      downedByLabel: string | null;
      reviveAvailable: boolean;
      reviveAvailableInMs: number | null;
      reviveWindowRemainingMs: number | null;
      pendingRewardLabel: string | null;
    }>;
    correctionCount: number;
    lastCorrectionDistance: number | null;
    lastPredictionErrorDistance: number | null;
    lastCorrectionMode: "none" | "smooth" | "snap" | null;
    effectiveCorrectionThreshold: number;
    jitterPreset: "lan" | "wifi" | "rough";
    netQuality: "GOOD" | "WARN" | "POOR";
    netQualityReason: string | null;
    remoteInterpolationAdaptiveDelay: boolean;
    remoteInterpolationBaseDelayMs: number;
    remoteInterpolationDelayMs: number;
    remoteInterpolationTargetDelayMs: number;
    remoteInterpolationBufferHitRatio: number | null;
    remoteInterpolationDegradedRatio: number | null;
    remoteInterpolationModeSampleCount: number;
    remoteInterpolationPlayerCount: number;
    remoteInterpolationEnemyCount: number;
    remoteInterpolationEffectCount: number;
    remoteInterpolationAverageBufferSize: number;
    remoteInterpolationMode: "hold" | "interpolate" | "extrapolate" | "snap" | null;
    remoteEnemyInterpolationMode: "hold" | "interpolate" | "extrapolate" | "snap" | null;
    remoteEffectInterpolationMode: "hold" | "interpolate" | "extrapolate" | "snap" | null;
    lastSnapshotIntervalMs: number | null;
    averageSnapshotIntervalMs: number | null;
    snapshotJitterMs: number | null;
    snapshotCadenceSampleCount: number;
  };
  multiplayerLobby: {
    active: boolean;
    loading: boolean;
    creating: boolean;
    error: string | null;
    currentRoomId: string | null;
    currentRoomUrl: string;
    selectedRoomId: string | null;
    connectionStatus: string;
    joined: boolean;
    matchStatus: "waiting" | "running" | "ended" | null;
    localPlayerId: string | null;
    hostPlayerId: string | null;
    isHost: boolean;
    canStart: boolean;
    localReady: boolean;
    lastUpdatedAtMs: number | null;
    rooms: Array<{
      roomId: string;
      url: string;
      clientCount: number;
      playerCount: number;
      aliveCount: number;
      maxPlayers: number;
      reservedPlayerCount: number;
      offlinePlayerCount: number;
      hostPlayerId: string | null;
      offlinePlayerReleaseInMs: number | null;
      readyCount: number;
      canStart: boolean;
      joinable: boolean;
      tick: number;
      seed: number;
      status: "empty" | "open" | "full";
      matchStatus: "waiting" | "running" | "ended";
    }>;
  };
  runTuning: {
    sampleCount: number;
    clearRate: number | null;
    averageElapsedMs: number | null;
    averageRouteDurationMs: number | null;
    averageNightlordDurationMs: number | null;
    recommendations: string[];
    actions: Array<{
      balancePaths: string[];
      adjustment: string;
      suggestedChanges: Array<{ path: string; currentValue: number | null; suggestedValue: number | null }>;
    }>;
  };
  sectName: string;
  sectRole: string;
  sectChosen: boolean;
  weapon: string;
  ultimate: {
    active: boolean;
    label: string;
    iconLabel: string;
    chargeRatio: number;
    chargeText: string;
    ready: boolean;
    cooldownRemainingMs: number;
    cooldownRatio: number;
    hint: string;
    keyLabel: string;
  };
  chains: {
    parryCount: number;
    dodgeCount: number;
    parryTier: string;
    dodgeTier: string;
    label: string;
    parryEffectLabel: string;
    dodgeEffectLabel: string;
    parryRemainingMs: number;
    dodgeRemainingMs: number;
    parryPeak: number;
    dodgePeak: number;
    specialActive: boolean;
  };
  buildIdentity: BuildIdentitySummary;
  clutch: {
    active: boolean;
    intensity: number;
  };
  hybridLabels: string[];
  triggerLabels: string[];
  sealedSkillSlots: number[];
  nightlordMechanic: {
    label: string;
    transitionTitle: string;
    transitionSubtitle: string;
    transitionDetail: string;
    remainingMs: number;
  };
  retention: {
    openingHook: OpeningHookState;
    tension: RunTensionState;
    combatCue: {
      active: boolean;
      label: string;
      detail: string;
      color: string;
      remainingMs: number;
    };
  };
  runScore: RunScoreBreakdown | null;
  runRecap: RunRecapData | null;
  asyncSocial: AsyncSocialStats;
  coopSummary: string[];
  // 技能栏
  skills: Array<{
    id: string;
    label: string;
    color: number;
    cooldownRatio: number;
    qiCost: number;
    fixed: boolean;
    level: number;
  } | null>;
  // 物品栏
  items: Array<{
    id: string;
    label: string;
    color: number;
    count: number;
    activeRemainingMs: number;
    activeRatio: number;
    cooldownRemainingMs: number;
    cooldownRatio: number;
  }>;
};

export class UIScene extends Phaser.Scene {
  private healthBar!: Phaser.GameObjects.Rectangle;
  private qiBar!: Phaser.GameObjects.Rectangle;
  private poiseBar!: Phaser.GameObjects.Rectangle;
  private healthValueText!: Phaser.GameObjects.Text;
  private qiValueText!: Phaser.GameObjects.Text;
  private poiseValueText!: Phaser.GameObjects.Text;
  private resourceHudObjects: VisibleGameObject[] = [];
  private waveText!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;
  private openingHookText!: Phaser.GameObjects.Text;
  private onboardingText!: Phaser.GameObjects.Text;
  private onboardingSkipText!: Phaser.GameObjects.Text;
  private helpText!: Phaser.GameObjects.Text;
  private muteBtn!: Phaser.GameObjects.Text;
  private audioPanelOpen = false;
  private audioPanelBg!: Phaser.GameObjects.Rectangle;
  private audioPanelTitle!: Phaser.GameObjects.Text;
  private audioMuteBtn!: Phaser.GameObjects.Text;
  private audioSliders!: Record<AudioSliderKind, AudioSlider>;
  private audioPanelObjects: Array<Phaser.GameObjects.Rectangle | Phaser.GameObjects.Text> = [];
  private activeAudioSlider: AudioSliderKind | null = null;
  private comboText!: Phaser.GameObjects.Text;
  private bossBarBg!: Phaser.GameObjects.Rectangle;
  private bossBar!: Phaser.GameObjects.Rectangle;
  private bossNameText!: Phaser.GameObjects.Text;
  private bossHintText!: Phaser.GameObjects.Text;
  private chainIcon!: Phaser.GameObjects.Image;
  private chainText!: Phaser.GameObjects.Text;
  private ultimateBg!: Phaser.GameObjects.Rectangle;
  private ultimateBarBack!: Phaser.GameObjects.Rectangle;
  private ultimateBar!: Phaser.GameObjects.Rectangle;
  private ultimateIconText!: Phaser.GameObjects.Text;
  private ultimateText!: Phaser.GameObjects.Text;
  private clutchOverlay!: Phaser.GameObjects.Image;
  private nightlordMechanicText!: Phaser.GameObjects.Text;
  private transitionTitleText!: Phaser.GameObjects.Text;
  private transitionSubtitleText!: Phaser.GameObjects.Text;
  private transitionDetailText!: Phaser.GameObjects.Text;
  private recapPanelBg!: Phaser.GameObjects.Image;
  private recapGradeIcon!: Phaser.GameObjects.Image;
  private recapText!: Phaser.GameObjects.Text;
  private buffText!: Phaser.GameObjects.Text;
  private weaponText!: Phaser.GameObjects.Text;
  private buildIdentityText!: Phaser.GameObjects.Text;
  private safeZoneText!: Phaser.GameObjects.Text;
  private pursuitText!: Phaser.GameObjects.Text;
  private multiplayerText!: Phaser.GameObjects.Text;
  private multiplayerLobbyPanel?: Phaser.GameObjects.Container;
  private multiplayerLobbyPanelBg?: Phaser.GameObjects.Rectangle;
  private multiplayerLobbyTitle?: Phaser.GameObjects.Text;
  private multiplayerLobbyStatus?: Phaser.GameObjects.Text;
  private multiplayerLobbyRefresh?: Phaser.GameObjects.Text;
  private multiplayerLobbyCreate?: Phaser.GameObjects.Text;
  private multiplayerLobbyReady?: Phaser.GameObjects.Text;
  private multiplayerLobbyStart?: Phaser.GameObjects.Text;
  private multiplayerLobbyRoomButtons: MultiplayerLobbyRoomButton[] = [];
  private multiplayerLobbyReadyEnabled = false;
  private multiplayerLobbyStartEnabled = false;
  private multiplayerRewardPanel?: Phaser.GameObjects.Container;
  private multiplayerRewardPanelBg?: Phaser.GameObjects.Rectangle;
  private multiplayerRewardTitle?: Phaser.GameObjects.Text;
  private multiplayerRewardHint?: Phaser.GameObjects.Text;
  private multiplayerRewardCards: MultiplayerRewardCard[] = [];
  private multiplayerRewardReplacementButtons: MultiplayerRewardReplacementButton[] = [];
  private multiplayerRewardReplacementOfferId: string | null = null;
  private multiplayerRewardReplacementOptionId: string | null = null;
  private simulationText!: Phaser.GameObjects.Text;
  private routeChoiceText!: Phaser.GameObjects.Text;
  private mapPingText!: Phaser.GameObjects.Text;
  private tuningText!: Phaser.GameObjects.Text;
  private tuningToggleText?: Phaser.GameObjects.Text;
  private tuningPanel?: Phaser.GameObjects.Container;
  private tuningPanelBg?: Phaser.GameObjects.Rectangle;
  private tuningPanelTitle?: Phaser.GameObjects.Text;
  private tuningPanelBody?: Phaser.GameObjects.Text;
  private tuningPanelTempoBody?: Phaser.GameObjects.Text;
  private tuningPanelCopy?: Phaser.GameObjects.Text;
  private tuningPanelCompare?: Phaser.GameObjects.Text;
  private tuningPanelTempoCopy?: Phaser.GameObjects.Text;
  private tuningPanelReset?: Phaser.GameObjects.Text;
  private tuningPanelClear?: Phaser.GameObjects.Text;
  private tuningPresetButtons: TuningPresetButton[] = [];
  private tuningPressureLabel?: Phaser.GameObjects.Text;
  private tuningReplayLabel?: Phaser.GameObjects.Text;
  private tuningFeedbackStatus?: Phaser.GameObjects.Text;
  private tuningPressureButtons: TuningFeedbackButton[] = [];
  private tuningReplayButtons: TuningFeedbackButton[] = [];
  private tuningPanelVisible = false;
  private tuningPanelCopyLocked = false;
  private tuningPanelCompareLocked = false;
  private tuningPanelTempoCopyLocked = false;
  private tuningPanelResetConfirm = false;
  private tuningPanelClearConfirm = false;
  private soundAuditionToggleText?: Phaser.GameObjects.Text;
  private soundAuditionPanel?: Phaser.GameObjects.Container;
  private soundAuditionPanelBg?: Phaser.GameObjects.Rectangle;
  private soundAuditionPanelTitle?: Phaser.GameObjects.Text;
  private soundAuditionSkillLabel?: Phaser.GameObjects.Text;
  private soundAuditionReferenceLabel?: Phaser.GameObjects.Text;
  private soundAuditionVoiceLabel?: Phaser.GameObjects.Text;
  private soundAuditionStatus?: Phaser.GameObjects.Text;
  private soundAuditionSkillButtons: SoundAuditionButton[] = [];
  private soundAuditionReferenceButtons: SoundAuditionButton[] = [];
  private soundAuditionVoiceButtons: SoundAuditionButton[] = [];
  private soundAuditionPanelVisible = false;
  // 技能栏和物品栏
  private skillSlots: Phaser.GameObjects.Rectangle[] = [];
  private skillLabels: Phaser.GameObjects.Text[] = [];
  private skillIcons: Phaser.GameObjects.Image[] = [];
  private skillCooldownOverlays: Phaser.GameObjects.Rectangle[] = [];
  private skillCooldownDials: CooldownDialGraphics[] = [];
  private skillCooldownTexts: Phaser.GameObjects.Text[] = [];
  private skillQiOverlays: Phaser.GameObjects.Rectangle[] = [];
  private skillKeyLabels: Phaser.GameObjects.Text[] = [];
  private skillSealIcons: Phaser.GameObjects.Sprite[] = [];
  private previousSealedSkillSlots = new Set<number>();
  private skillTooltip!: Phaser.GameObjects.Container;
  private skillTooltipBg!: Phaser.GameObjects.Rectangle;
  private skillTooltipAccent!: Phaser.GameObjects.Rectangle;
  private skillTooltipTitle!: Phaser.GameObjects.Text;
  private skillTooltipBody!: Phaser.GameObjects.Text;
  private hoveredSkillSlot: number | null = null;
  private latestHudState: HudState | null = null;
  private itemSlots: Phaser.GameObjects.Rectangle[] = [];
  private itemIcons: Phaser.GameObjects.Image[] = [];
  private itemLabels: Phaser.GameObjects.Text[] = [];
  private itemCounts: Phaser.GameObjects.Text[] = [];
  private itemKeyLabels: Phaser.GameObjects.Text[] = [];
  private itemCooldownOverlays: Phaser.GameObjects.Rectangle[] = [];
  private itemTimerDials: CooldownDialGraphics[] = [];
  private itemTimerTexts: Phaser.GameObjects.Text[] = [];
  private hoveredItemSlot: number | null = null;
  private treasureToggleText?: Phaser.GameObjects.Text;
  private treasurePanel?: Phaser.GameObjects.Container;
  private treasurePanelBg?: Phaser.GameObjects.Rectangle;
  private treasurePanelTitle?: Phaser.GameObjects.Text;
  private treasurePanelBody?: Phaser.GameObjects.Text;
  private treasureCompendiumIcons: TreasureCompendiumIcon[] = [];
  private treasurePanelVisible = false;
  private hoveredTreasureId: RunTreasureId | null = null;

  constructor() {
    super("UIScene");
  }

  create() {
    this.createHud();
    this.scale.on("resize", this.layout, this);
    this.game.events.on("hud:update", this.updateHud, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
  }

  private shutdown() {
    this.scale.off("resize", this.layout, this);
    this.game.events.off("hud:update", this.updateHud, this);
    this.inputEvents().off("pointermove", this.handleAudioPointerMove, this);
    this.inputEvents().off("pointerup", this.handleAudioPointerUp, this);
    this.resourceHudObjects.length = 0;
    this.skillSlots.length = 0;
    this.skillLabels.length = 0;
    this.skillIcons.length = 0;
    this.skillCooldownOverlays.length = 0;
    this.skillCooldownDials.length = 0;
    this.skillCooldownTexts.length = 0;
    this.skillQiOverlays.length = 0;
    this.skillKeyLabels.length = 0;
    this.skillSealIcons.length = 0;
    this.previousSealedSkillSlots.clear();
    this.hoveredSkillSlot = null;
    this.latestHudState = null;
    this.itemSlots.length = 0;
    this.itemIcons.length = 0;
    this.itemLabels.length = 0;
    this.itemCounts.length = 0;
    this.itemKeyLabels.length = 0;
    this.itemCooldownOverlays.length = 0;
    this.itemTimerDials.length = 0;
    this.itemTimerTexts.length = 0;
    this.hoveredItemSlot = null;
    this.treasureCompendiumIcons.length = 0;
    this.treasurePanelVisible = false;
    this.hoveredTreasureId = null;
    this.multiplayerLobbyRoomButtons.length = 0;
    this.multiplayerRewardCards.length = 0;
    this.multiplayerRewardReplacementButtons.length = 0;
    this.multiplayerRewardReplacementOfferId = null;
    this.multiplayerRewardReplacementOptionId = null;
  }

  private createHud() {
    const labelStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
      fontSize: "14px",
      color: "#2a211a",
    };

    const resourcePanelBg = this.add
      .rectangle(24, 24, 256, 78, 0xe5dcc6, 0.58)
      .setOrigin(0)
      .setStrokeStyle(1, 0x332a21, 0.28);
    const healthLabel = this.add.text(36, 31, "气血", labelStyle);
    const qiLabel = this.add.text(36, 55, "内力", labelStyle);
    const poiseLabel = this.add.text(36, 79, "架势", labelStyle);

    const healthBarBg = this.add.rectangle(84, 39, 178, 10, 0x3f342a, 0.35).setOrigin(0, 0.5);
    const qiBarBg = this.add.rectangle(84, 63, 178, 10, 0x3f342a, 0.35).setOrigin(0, 0.5);
    const poiseBarBg = this.add.rectangle(84, 87, 178, 10, 0x3f342a, 0.35).setOrigin(0, 0.5);
    this.healthBar = this.add.rectangle(84, 39, 178, 10, 0x8d1f1f).setOrigin(0, 0.5);
    this.qiBar = this.add.rectangle(84, 63, 178, 10, 0x2b6d78).setOrigin(0, 0.5);
    this.poiseBar = this.add.rectangle(84, 87, 178, 10, 0x8a6d2e).setOrigin(0, 0.5);
    const valueStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
      fontSize: "11px",
      color: "#f8efdc",
      stroke: "#231a15",
      strokeThickness: 2,
    };
    this.healthValueText = this.add.text(173, 39, "", valueStyle).setOrigin(0.5);
    this.qiValueText = this.add.text(173, 63, "", valueStyle).setOrigin(0.5);
    this.poiseValueText = this.add.text(173, 87, "", valueStyle).setOrigin(0.5);
    this.resourceHudObjects = [
      resourcePanelBg,
      healthLabel,
      qiLabel,
      poiseLabel,
      healthBarBg,
      qiBarBg,
      poiseBarBg,
      this.healthBar,
      this.qiBar,
      this.poiseBar,
      this.healthValueText,
      this.qiValueText,
      this.poiseValueText,
    ];

    this.waveText = this.add.text(24, 118, "", {
      ...labelStyle,
      fontSize: "16px",
      color: "#211913",
    });

    this.comboText = this.add
      .text(0, 0, "", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "24px",
        color: "#8d1f1f",
        stroke: "#e5dcc6",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.messageText = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "30px",
        color: "#231a15",
        align: "center",
        stroke: "#e5dcc6",
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    this.openingHookText = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "13px",
        color: "#f3dfab",
        align: "left",
        lineSpacing: 2,
        backgroundColor: "rgba(28, 24, 19, 0.68)",
        padding: { x: 10, y: 7 },
        wordWrap: { width: 420 },
      })
      .setOrigin(0.5, 0)
      .setDepth(206)
      .setVisible(false);

    this.onboardingText = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "13px",
        color: "#f4ead5",
        align: "left",
        lineSpacing: 3,
        backgroundColor: "rgba(25, 21, 17, 0.72)",
        padding: { x: 11, y: 8 },
        wordWrap: { width: 300 },
      })
      .setOrigin(1, 0)
      .setDepth(231)
      .setVisible(false);
    this.onboardingSkipText = this.add
      .text(0, 0, "跳过", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#1a1714",
        backgroundColor: "#f0d9a5",
        padding: { x: 8, y: 4 },
      })
      .setOrigin(1, 0)
      .setDepth(232)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", (_pointer: unknown, _localX: unknown, _localY: unknown, event: unknown) => {
        this.consumeHudPointer(event as HudPointerEvent);
        this.game.events.emit("hud:onboarding-skip");
      })
      .setVisible(false);

    this.helpText = this.add
      .text(0, 0, "WASD移动 左键轻击 F重击 Space身法 Shift格挡 1-6技能 物品栏左击使用", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "14px",
        color: "#e9dfc9",
        backgroundColor: "rgba(28, 24, 19, 0.45)",
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0.5, 1);

    this.muteBtn = this.add
      .text(0, 0, "♪", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "18px",
        color: "#e9dfc9",
        backgroundColor: "rgba(28, 24, 19, 0.45)",
        padding: { x: 6, y: 4 },
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        this.setAudioPanelOpen(!this.audioPanelOpen);
      });

    this.createAudioPanel();

    // Boss 血条（屏幕顶部居中）
    this.bossBarBg = this.add.rectangle(0, 0, 320, 12, 0x3f342a, 0.5).setOrigin(0.5).setVisible(false);
    this.bossBar = this.add.rectangle(0, 0, 320, 12, 0x8b1a1a).setOrigin(0.5).setVisible(false);
    this.bossNameText = this.add
      .text(0, 0, "", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "16px",
        color: "#8b1a1a",
        stroke: "#e5dcc6",
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setVisible(false);
    this.bossHintText = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#f3dfab",
        align: "center",
        backgroundColor: "rgba(28, 24, 19, 0.38)",
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5, 0)
      .setVisible(false);

    this.chainIcon = this.add
      .image(0, 0, TaskImages.ChainIron.key)
      .setOrigin(0.5)
      .setVisible(false)
      .setDepth(205)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.chainText = this.add
      .text(0, 0, "", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "13px",
        color: "#f3dfab",
        align: "left",
        backgroundColor: "rgba(28, 24, 19, 0.36)",
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0, 0.5)
      .setDepth(205)
      .setVisible(false);

    this.ultimateBg = this.add
      .rectangle(0, 0, 250, 42, 0x1a1714, 0.72)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0xe5dcc6, 0.28)
      .setVisible(false);
    this.ultimateBarBack = this.add.rectangle(0, 0, 178, 8, 0x3f342a, 0.65).setOrigin(0, 0.5).setVisible(false);
    this.ultimateBar = this.add.rectangle(0, 0, 0, 8, 0xd8bd83, 0.92).setOrigin(0, 0.5).setVisible(false);
    this.ultimateIconText = this.add
      .text(0, 0, "", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "22px",
        color: "#f3dfab",
        stroke: "#1a1714",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setVisible(false);
    this.ultimateText = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "11px",
        color: "#e9dfc9",
      })
      .setOrigin(0, 0.5)
      .setVisible(false);

    this.clutchOverlay = this.add
      .image(0, 0, TaskImages.ClutchVignette.key)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(210)
      .setVisible(false);

    this.nightlordMechanicText = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#f3dfab",
        align: "center",
        backgroundColor: "rgba(28, 24, 19, 0.48)",
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5, 0)
      .setVisible(false);
    this.transitionTitleText = this.add
      .text(0, 0, "", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "34px",
        color: "#f3dfab",
        align: "center",
        stroke: "#1a1714",
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(205)
      .setVisible(false);
    this.transitionSubtitleText = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "14px",
        color: "#e9dfc9",
        align: "center",
        stroke: "#1a1714",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(205)
      .setVisible(false);
    this.transitionDetailText = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#f0d9a5",
        align: "center",
        stroke: "#1a1714",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(205)
      .setVisible(false);
    this.recapPanelBg = this.add
      .image(0, 0, TaskImages.RunRecapPanelBg.key)
      .setOrigin(0.5, 0.5)
      .setDepth(203)
      .setVisible(false);
    this.recapGradeIcon = this.add.image(0, 0, TaskImages.GradeS.key).setOrigin(0.5).setDepth(204).setVisible(false);
    this.recapText = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "11px",
        color: "#2a2117",
        align: "left",
        lineSpacing: 2,
        stroke: "#f5ecd6",
        strokeThickness: 1,
        wordWrap: { width: 420 },
      })
      .setOrigin(0.5, 0)
      .setDepth(205)
      .setVisible(false);

    // 增益显示
    this.buffText = this.add.text(24, 140, "", {
      fontFamily: "KaiTi, STKaiti, serif",
      fontSize: "13px",
      color: "#8a6d2e",
    });

    // 武器显示
    this.weaponText = this.add.text(24, 158, "", {
      fontFamily: "KaiTi, STKaiti, serif",
      fontSize: "13px",
      color: "#e5dcc6",
      backgroundColor: "rgba(28, 24, 19, 0.45)",
      padding: { x: 6, y: 3 },
    });

    this.buildIdentityText = this.add.text(24, 184, "", {
      fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
      fontSize: "12px",
      color: "#f3dfab",
      backgroundColor: "rgba(28, 24, 19, 0.5)",
      padding: { x: 6, y: 3 },
      lineSpacing: 2,
    });

    this.safeZoneText = this.add.text(24, 184, "", {
      fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
      fontSize: "12px",
      color: "#e9dfc9",
      backgroundColor: "rgba(28, 24, 19, 0.45)",
      padding: { x: 6, y: 3 },
      lineSpacing: 2,
      wordWrap: { width: 360 },
    });

    this.pursuitText = this.add.text(24, 208, "", {
      fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
      fontSize: "12px",
      color: "#f3dfab",
      backgroundColor: "rgba(28, 24, 19, 0.45)",
      padding: { x: 6, y: 3 },
      lineSpacing: 2,
    });

    this.multiplayerText = this.add
      .text(0, 0, "", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "12px",
        color: "#d8edf0",
        align: "right",
        backgroundColor: "rgba(14, 22, 24, 0.62)",
        padding: { x: 8, y: 6 },
        wordWrap: { width: 300 },
      })
      .setOrigin(1, 0)
      .setVisible(false);

    this.createMultiplayerLobbyPanel();
    this.createMultiplayerRewardPanel();

    this.simulationText = this.add.text(24, 212, "", {
      fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
      fontSize: "12px",
      color: "#d6e6d8",
      backgroundColor: "rgba(28, 24, 19, 0.45)",
      padding: { x: 8, y: 4 },
      lineSpacing: 3,
      wordWrap: { width: 360 },
    });

    this.routeChoiceText = this.add.text(24, 240, "", {
      fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
      fontSize: "12px",
      color: "#f2e8d2",
      backgroundColor: "rgba(28, 24, 19, 0.5)",
      padding: { x: 8, y: 6 },
      lineSpacing: 3,
      wordWrap: { width: 360 },
    });

    this.mapPingText = this.add.text(24, 332, "", {
      fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
      fontSize: "12px",
      color: "#e9dfc9",
      backgroundColor: "rgba(28, 24, 19, 0.45)",
      padding: { x: 8, y: 6 },
      lineSpacing: 3,
      wordWrap: { width: 360 },
    });

    this.tuningText = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#e9dfc9",
        align: "right",
        backgroundColor: "rgba(28, 24, 19, 0.5)",
        padding: { x: 8, y: 6 },
        wordWrap: { width: 260 },
      })
      .setOrigin(1, 0)
      .setVisible(false);
    if (import.meta.env.DEV && isExplicitDebugMode()) {
      this.createSoundAuditionPanel();
      this.createTuningPanel();
    }

    // 技能栏（6格，底部偏左）
    const skillKeyNames = ["1", "2", "3", "4", "5", "6"];
    for (let i = 0; i < 6; i++) {
      const sx = 24 + i * SkillSlotStep;
      const sy = 0; // layout中定位
      const slot = this.add
        .rectangle(sx, sy, SkillSlotSize, SkillSlotSize, 0x1a1714, 0.8)
        .setStrokeStyle(1, 0xe5dcc6, 0.3)
        .setOrigin(0);
      slot
        .setInteractive({ useHandCursor: true })
        .on("pointerover", (pointer: unknown) => this.showSkillTooltip(i, pointer as Phaser.Input.Pointer))
        .on("pointermove", (pointer: unknown) => this.updateSkillTooltipPosition(pointer as Phaser.Input.Pointer))
        .on("pointerdown", (pointer: unknown, _localX: unknown, _localY: unknown, event: unknown) =>
          this.handleSkillSlotClick(i, pointer as Phaser.Input.Pointer, event as HudPointerEvent),
        )
        .on("pointerout", () => this.hideSkillTooltip());
      const icon = this.add
        .image(sx + SkillSlotSize / 2, sy + SkillSlotSize / 2, getSkillIconTextureKey("swordDash"))
        .setOrigin(0.5)
        .setScale(SkillIconScale)
        .setVisible(false);
      const label = this.add
        .text(sx + SkillSlotSize / 2, sy + SkillSlotSize / 2, "", {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "18px",
          color: "#e5dcc6",
        })
        .setOrigin(0.5);
      const cdOverlay = this.add
        .rectangle(sx, sy, SkillSlotSize, SkillSlotSize, 0x000000, 0.28)
        .setOrigin(0)
        .setVisible(false);
      const cdDial = this.add.graphics().setVisible(false) as CooldownDialGraphics;
      const cdText = this.add
        .text(sx + SkillSlotSize / 2, sy + SkillSlotSize / 2, "", {
          fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
          fontSize: "15px",
          color: "#f4e5bd",
          align: "center",
          stroke: "#130f0b",
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setVisible(false);
      const qiOverlay = this.add
        .rectangle(sx, sy, SkillSlotSize, SkillSlotSize, 0x050403, 0.5)
        .setOrigin(0)
        .setVisible(false);
      const keyLabel = this.add.text(sx + 3, sy + 2, skillKeyNames[i], {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "11px",
        color: "#a09882",
      });
      const sealIcon = this.add
        .sprite(sx + SkillSlotSize / 2, sy + SkillSlotSize / 2, TaskSpritesheets.SkillSealBell.key, 0)
        .setOrigin(0.5)
        .setScale(0.98)
        .setDepth(202)
        .setVisible(false)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.skillSlots.push(slot);
      this.skillIcons.push(icon);
      this.skillCooldownOverlays.push(cdOverlay);
      this.skillCooldownDials.push(cdDial);
      this.skillCooldownTexts.push(cdText);
      this.skillQiOverlays.push(qiOverlay);
      this.skillLabels.push(label);
      this.skillKeyLabels.push(keyLabel);
      this.skillSealIcons.push(sealIcon);
    }

    // 物品栏（6格，底部偏右）
    const itemKeyNames = ["点", "点", "点", "点", "点", "点"];
    for (let i = 0; i < 6; i++) {
      const ix = 0 + i * ItemSlotStep; // layout中定位
      const iy = 0;
      const slot = this.add
        .rectangle(ix, iy, ItemSlotSize, ItemSlotSize, 0x1a1714, 0.8)
        .setStrokeStyle(1, 0xe5dcc6, 0.3)
        .setOrigin(0);
      slot
        .setInteractive({ useHandCursor: true })
        .on("pointerover", (pointer: unknown) => this.showItemTooltip(i, pointer as Phaser.Input.Pointer))
        .on("pointermove", (pointer: unknown) => this.updateSkillTooltipPosition(pointer as Phaser.Input.Pointer))
        .on("pointerout", () => this.hideItemTooltip())
        .on("pointerdown", (pointer: unknown, _localX: unknown, _localY: unknown, event: unknown) => {
          this.handleItemSlotClick(i, pointer as Phaser.Input.Pointer, event as HudPointerEvent);
        });
      const icon = this.add
        .image(ix + ItemSlotSize / 2, iy + ItemSlotSize / 2, getItemIconTextureKey("healthPotion"))
        .setOrigin(0.5)
        .setScale(ItemIconScale)
        .setVisible(false);
      const label = this.add
        .text(ix + ItemSlotSize / 2, iy + ItemSlotSize / 2, "", {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "14px",
          color: "#e5dcc6",
          align: "center",
          wordWrap: { width: ItemSlotSize - 10 },
        })
        .setOrigin(0.5);
      const cooldownOverlay = this.add
        .rectangle(ix, iy, ItemSlotSize, ItemSlotSize, 0x000000, 0.32)
        .setOrigin(0)
        .setVisible(false);
      const timerDial = this.add.graphics().setVisible(false) as CooldownDialGraphics;
      const timerText = this.add
        .text(ix + ItemSlotSize / 2, iy + ItemSlotSize / 2, "", {
          fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
          fontSize: "14px",
          color: "#f4e5bd",
          align: "center",
          stroke: "#130f0b",
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setVisible(false);
      const count = this.add
        .text(ix + ItemSlotSize - 5, iy + ItemSlotSize - 5, "", {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "11px",
          color: "#a09882",
        })
        .setOrigin(1);
      const keyLabel = this.add.text(ix + 3, iy + 2, itemKeyNames[i], {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "11px",
        color: "#a09882",
      });
      this.itemSlots.push(slot);
      this.itemIcons.push(icon);
      this.itemLabels.push(label);
      this.itemCounts.push(count);
      this.itemKeyLabels.push(keyLabel);
      this.itemCooldownOverlays.push(cooldownOverlay);
      this.itemTimerDials.push(timerDial);
      this.itemTimerTexts.push(timerText);
    }

    this.createSkillTooltip();
    this.createTreasureCompendiumPanel();
    this.layout();
  }

  private createMultiplayerLobbyPanel() {
    const panel = this.add.container(0, 0).setDepth(232).setVisible(false);
    const bg = this.add
      .rectangle(0, 0, MultiplayerLobbyPanelWidth, MultiplayerLobbyPanelHeight, 0x101719, 0.86)
      .setOrigin(0)
      .setStrokeStyle(1, 0x7bc7d6, 0.3);
    const title = this.add.text(12, 10, "组队远征", {
      fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
      fontSize: "13px",
      color: "#d8edf0",
    });
    const status = this.add.text(12, 34, "", {
      fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
      fontSize: "11px",
      color: "#9fb9bd",
      wordWrap: { width: MultiplayerLobbyPanelWidth - 24 },
    });
    const refresh = this.add
      .text(0, 0, "刷新", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#d8edf0",
        backgroundColor: "rgba(123, 199, 214, 0.15)",
        padding: { x: 7, y: 3 },
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => this.game.events.emit("hud:lobby-refresh"));
    const ready = this.add
      .text(0, 0, "准备", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#d8edf0",
        backgroundColor: "rgba(123, 199, 214, 0.15)",
        padding: { x: 7, y: 3 },
      })
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        if (this.multiplayerLobbyReadyEnabled) this.game.events.emit("hud:lobby-ready");
      });
    const start = this.add
      .text(0, 0, "开始", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#f2e8d2",
        backgroundColor: "rgba(242, 232, 210, 0.14)",
        padding: { x: 7, y: 3 },
      })
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        if (this.multiplayerLobbyStartEnabled) this.game.events.emit("hud:lobby-start");
      });
    const create = this.add
      .text(0, 0, "新房", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#f2e8d2",
        backgroundColor: "rgba(242, 232, 210, 0.14)",
        padding: { x: 7, y: 3 },
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => this.game.events.emit("hud:lobby-create"));

    (panel as unknown as { add: (children: Phaser.GameObjects.GameObject[]) => void }).add([
      bg,
      title,
      status,
      ready,
      start,
      refresh,
      create,
    ]);
    this.multiplayerLobbyPanel = panel;
    this.multiplayerLobbyPanelBg = bg;
    this.multiplayerLobbyTitle = title;
    this.multiplayerLobbyStatus = status;
    this.multiplayerLobbyRefresh = refresh;
    this.multiplayerLobbyCreate = create;
    this.multiplayerLobbyReady = ready;
    this.multiplayerLobbyStart = start;

    for (let i = 0; i < MultiplayerLobbyMaxRooms; i++) {
      const rowBg = this.add
        .rectangle(
          12,
          MultiplayerLobbyRowsTop + i * MultiplayerLobbyRowHeight,
          MultiplayerLobbyPanelWidth - 24,
          21,
          0x18272b,
          0.78,
        )
        .setOrigin(0)
        .setStrokeStyle(1, 0x7bc7d6, 0.14)
        .setInteractive({ useHandCursor: true })
        .on("pointerdown", () => this.emitMultiplayerLobbyJoin(i));
      const label = this.add
        .text(20, 74 + i * MultiplayerLobbyRowHeight, "", {
          fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
          fontSize: "11px",
          color: "#d8edf0",
          wordWrap: { width: MultiplayerLobbyPanelWidth - 38 },
        })
        .setInteractive({ useHandCursor: true })
        .on("pointerdown", () => this.emitMultiplayerLobbyJoin(i));
      (panel as unknown as { add: (children: Phaser.GameObjects.GameObject[]) => void }).add([rowBg, label]);
      this.multiplayerLobbyRoomButtons.push({ bg: rowBg, label, roomId: null, url: null, joinable: false });
    }
  }

  private emitMultiplayerLobbyJoin(index: number) {
    const button = this.multiplayerLobbyRoomButtons[index];
    if (!button?.roomId || !button.url || !button.joinable) return;
    this.game.events.emit("hud:lobby-join", { roomId: button.roomId, url: button.url });
  }

  private createMultiplayerRewardPanel() {
    const panel = this.add.container(0, 0).setDepth(246).setVisible(false);
    const bg = this.add
      .rectangle(0, 0, MultiplayerRewardPanelWidth, MultiplayerRewardPanelHeight, 0x1a1714, 0.92)
      .setOrigin(0)
      .setStrokeStyle(2, 0xd8bd83, 0.55);
    const title = this.add
      .text(MultiplayerRewardPanelWidth / 2, 32, "选择奖励", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "24px",
        color: "#e5dcc6",
      })
      .setOrigin(0.5);
    const hint = this.add
      .text(MultiplayerRewardPanelWidth / 2, 66, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#a09882",
        align: "center",
        wordWrap: { width: MultiplayerRewardPanelWidth - 48 },
      })
      .setOrigin(0.5);

    (panel as unknown as { add: (children: Phaser.GameObjects.GameObject[]) => void }).add([bg, title, hint]);
    this.multiplayerRewardPanel = panel;
    this.multiplayerRewardPanelBg = bg;
    this.multiplayerRewardTitle = title;
    this.multiplayerRewardHint = hint;

    for (let i = 0; i < MultiplayerRewardMaxOptions; i++) {
      const container = this.add.container(0, 0).setDepth(247).setVisible(false);
      const cardWidth = MultiplayerRewardCardWidth;
      const cardHeight = MultiplayerRewardCardHeight;
      const cardBg = this.add
        .rectangle(0, 0, cardWidth, cardHeight, 0x2a241f, 0.92)
        .setStrokeStyle(1, 0xe5dcc6, 0.32)
        .setInteractive({ useHandCursor: true })
        .on("pointerover", () => cardBg.setFillStyle(0x3a342f, 0.92))
        .on("pointerout", () => cardBg.setFillStyle(0x2a241f, 0.92))
        .on("pointerdown", (_pointer: unknown, _localX: unknown, _localY: unknown, event: unknown) => {
          this.emitMultiplayerRewardClaim(i, event as HudPointerEvent);
        });
      const textWidth = cardWidth - 24;
      const cardTop = -cardHeight / 2;
      const badge = this.add
        .text(0, cardTop + 14, "", {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "11px",
          color: "#d8bd83",
          align: "center",
          wordWrap: { width: textWidth },
        })
        .setOrigin(0.5, 0);
      const cardTitle = this.add
        .text(0, cardTop + 54, "", {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "20px",
          color: "#e5dcc6",
          align: "center",
          wordWrap: { width: textWidth },
        })
        .setOrigin(0.5, 0);
      const cardDesc = this.add
        .text(0, cardTop + 94, "", {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "11px",
          color: "#a09882",
          align: "center",
          wordWrap: { width: textWidth },
        })
        .setOrigin(0.5, 0);
      const cardBody = this.add
        .text(0, cardTop + 140, "", {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "10px",
          color: "#c8b98d",
          align: "center",
          wordWrap: { width: textWidth },
        })
        .setOrigin(0.5, 0);
      (container as unknown as { add: (children: Phaser.GameObjects.GameObject[]) => void }).add([
        cardBg,
        badge,
        cardTitle,
        cardDesc,
        cardBody,
      ]);
      (panel as unknown as { add: (children: Phaser.GameObjects.GameObject[]) => void }).add([container]);
      this.multiplayerRewardCards.push({
        container,
        bg: cardBg,
        badge,
        title: cardTitle,
        description: cardDesc,
        body: cardBody,
        offerId: null,
        optionId: null,
      });
    }

    for (let i = 0; i < MultiplayerRewardMaxReplacementButtons; i++) {
      const container = this.add.container(0, 0).setDepth(247).setVisible(false);
      const bg = this.add
        .rectangle(
          0,
          0,
          MultiplayerRewardReplacementButtonWidth,
          MultiplayerRewardReplacementButtonHeight,
          0x2a241f,
          0.94,
        )
        .setStrokeStyle(1, 0xe5dcc6, 0.34)
        .setInteractive({ useHandCursor: true })
        .on("pointerover", () => {
          if (this.multiplayerRewardReplacementButtons[i]?.enabled) bg.setFillStyle(0x3a342f, 0.94);
        })
        .on("pointerout", () => bg.setFillStyle(0x2a241f, 0.94))
        .on("pointerdown", (_pointer: unknown, _localX: unknown, _localY: unknown, event: unknown) => {
          this.emitMultiplayerRewardReplacementChoice(i, event as HudPointerEvent);
        });
      const title = this.add
        .text(0, -17, "", {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "15px",
          color: "#e5dcc6",
          align: "center",
          wordWrap: { width: MultiplayerRewardReplacementButtonWidth - 16 },
        })
        .setOrigin(0.5);
      const subtitle = this.add
        .text(0, 12, "", {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "10px",
          color: "#a09882",
          align: "center",
          wordWrap: { width: MultiplayerRewardReplacementButtonWidth - 16 },
        })
        .setOrigin(0.5);
      (container as unknown as { add: (children: Phaser.GameObjects.GameObject[]) => void }).add([bg, title, subtitle]);
      (panel as unknown as { add: (children: Phaser.GameObjects.GameObject[]) => void }).add([container]);
      this.multiplayerRewardReplacementButtons.push({
        container,
        bg,
        title,
        subtitle,
        offerId: null,
        optionId: null,
        enabled: false,
      });
    }
  }

  private emitMultiplayerRewardClaim(index: number, event?: HudPointerEvent) {
    this.consumeHudPointer(event);
    const card = this.multiplayerRewardCards[index];
    if (!card?.offerId || !card.optionId) return;
    const offer = this.latestHudState?.multiplayer.pendingRewardOffer;
    const option = offer?.id === card.offerId ? offer.options.find((entry) => entry.id === card.optionId) : null;
    if (offer && option && this.shouldShowMultiplayerRewardReplacementChoice(option)) {
      this.showMultiplayerRewardReplacementChoice(offer, option);
      return;
    }
    this.game.events.emit("hud:multiplayer-reward-claim", {
      offerId: card.offerId,
      optionId: card.optionId,
    });
  }

  private emitMultiplayerRewardReplacementChoice(index: number, event?: HudPointerEvent) {
    this.consumeHudPointer(event);
    const button = this.multiplayerRewardReplacementButtons[index];
    if (!button?.enabled || !button.offerId || !button.optionId) return;
    this.game.events.emit("hud:multiplayer-reward-claim", {
      offerId: button.offerId,
      optionId: button.optionId,
      replaceSlot: button.replaceSlot,
    });
  }

  private shouldShowMultiplayerRewardReplacementChoice(
    option: NonNullable<HudState["multiplayer"]["pendingRewardOffer"]>["options"][number],
  ): boolean {
    if (option.kind === "newSkill") {
      return (this.latestHudState?.skills.slice(3).filter(Boolean).length ?? 0) >= 3;
    }
    if (option.kind === "runTreasure") {
      return option.replacementRequired;
    }
    return false;
  }

  private showMultiplayerRewardReplacementChoice(
    offer: NonNullable<HudState["multiplayer"]["pendingRewardOffer"]>,
    option: NonNullable<HudState["multiplayer"]["pendingRewardOffer"]>["options"][number],
  ) {
    this.multiplayerRewardReplacementOfferId = offer.id;
    this.multiplayerRewardReplacementOptionId = option.id;
    for (const card of this.multiplayerRewardCards) card.container.setVisible(false);
    this.clearMultiplayerRewardReplacementButtons();

    if (option.kind === "newSkill") {
      this.multiplayerRewardTitle?.setText("替换旧秘籍");
      this.multiplayerRewardHint?.setText(`新秘籍：${option.label} · 随机格已满，选择一个旧秘籍替换`);
      const randomSkills = (this.latestHudState?.skills ?? [])
        .map((skill, slot) => ({ skill, slot }))
        .filter((entry) => entry.slot >= 3 && entry.skill);
      randomSkills.forEach((entry, index) => {
        this.configureMultiplayerRewardReplacementButton(index, {
          offerId: offer.id,
          optionId: option.id,
          replaceSlot: entry.slot,
          title: `${entry.slot + 1}. ${entry.skill?.label ?? "旧秘籍"}`,
          subtitle: "替换此秘籍",
          enabled: true,
        });
      });
      this.layoutMultiplayerRewardPanel(this.scale.width, this.scale.height);
      return;
    }

    if (option.kind === "runTreasure") {
      this.multiplayerRewardTitle?.setText("宝物栏已满");
      this.multiplayerRewardHint?.setText(`新宝物：${option.label} · 选择替换旧宝物，或转成属性/共鸣`);
      const treasures = this.latestHudState?.runTreasureSlots ?? [];
      treasures.forEach((treasure, index) => {
        this.configureMultiplayerRewardReplacementButton(index, {
          offerId: offer.id,
          optionId: option.id,
          replaceSlot: index,
          title: `${index + 1}. ${treasure.label}`,
          subtitle: treasure.rarityLabel || "替换此宝物",
          enabled: true,
        });
      });
      this.configureMultiplayerRewardReplacementButton(treasures.length, {
        offerId: offer.id,
        optionId: option.id,
        title: "转化/共鸣",
        subtitle: "不替换旧宝物",
        enabled: true,
      });
      this.layoutMultiplayerRewardPanel(this.scale.width, this.scale.height);
    }
  }

  private configureMultiplayerRewardReplacementButton(
    index: number,
    config: {
      offerId: string;
      optionId: string;
      replaceSlot?: number;
      title: string;
      subtitle: string;
      enabled: boolean;
    },
  ) {
    const button = this.multiplayerRewardReplacementButtons[index];
    if (!button) return;
    button.offerId = config.offerId;
    button.optionId = config.optionId;
    button.replaceSlot = config.replaceSlot;
    button.enabled = config.enabled;
    button.title.setText(wrapMultiplayerRewardCardText(config.title, 9, 2));
    button.subtitle.setText(wrapMultiplayerRewardCardText(config.subtitle, 12, 2));
    button.bg.setAlpha(config.enabled ? 1 : 0.36);
    button.title.setAlpha(config.enabled ? 1 : 0.52);
    button.subtitle.setAlpha(config.enabled ? 1 : 0.44);
    button.container.setVisible(true);
  }

  private clearMultiplayerRewardReplacementButtons() {
    for (const button of this.multiplayerRewardReplacementButtons) {
      button.container.setVisible(false);
      button.offerId = null;
      button.optionId = null;
      button.replaceSlot = undefined;
      button.enabled = false;
      button.bg.setFillStyle(0x2a241f, 0.94);
    }
  }

  private createAudioPanel() {
    const settings = audio.getSettings();
    this.audioPanelBg = this.add
      .rectangle(0, 0, AudioPanelWidth, AudioPanelHeight, 0x1a1714, 0.88)
      .setOrigin(1, 0)
      .setStrokeStyle(1, 0xe5dcc6, 0.34)
      .setDepth(220);
    this.audioPanelTitle = this.add
      .text(0, 0, "音量", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "13px",
        color: "#e9dfc9",
      })
      .setDepth(221);
    this.audioMuteBtn = this.add
      .text(0, 0, settings.muted ? "✕" : "♪", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "16px",
        color: "#e9dfc9",
        backgroundColor: "rgba(229, 220, 198, 0.12)",
        padding: { x: 7, y: 3 },
      })
      .setOrigin(1, 0)
      .setDepth(221)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        audio.toggleMute();
        this.syncAudioMuteLabels();
      });

    this.audioSliders = {
      sfx: this.createAudioSlider("sfx", "音效", settings.sfxVolume),
      music: this.createAudioSlider("music", "音乐", settings.musicVolume),
    };
    this.audioPanelObjects = [
      this.audioPanelBg,
      this.audioPanelTitle,
      this.audioMuteBtn,
      ...this.getAudioSliderObjects(this.audioSliders.sfx),
      ...this.getAudioSliderObjects(this.audioSliders.music),
    ];
    this.audioPanelOpen = false;
    for (const object of this.audioPanelObjects) object.setVisible(false);
    this.syncAudioMuteLabels();
    this.inputEvents().on("pointermove", this.handleAudioPointerMove, this);
    this.inputEvents().on("pointerup", this.handleAudioPointerUp, this);
  }

  private createAudioSlider(kind: AudioSliderKind, labelText: string, value: number): AudioSlider {
    const label = this.add
      .text(0, 0, labelText, {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#c7b895",
      })
      .setOrigin(0, 0.5)
      .setDepth(221);
    const track = this.add
      .rectangle(0, 0, AudioSliderWidth, 6, 0x3f342a, 0.94)
      .setOrigin(0, 0.5)
      .setDepth(221)
      .setInteractive({ useHandCursor: true });
    const fill = this.add.rectangle(0, 0, AudioSliderWidth, 6, 0x2b6d78, 0.95).setOrigin(0, 0.5).setDepth(222);
    const knob = this.add
      .rectangle(0, 0, 8, 18, 0xe5dcc6, 0.95)
      .setOrigin(0.5)
      .setDepth(223)
      .setInteractive({ useHandCursor: true });
    const valueText = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "11px",
        color: "#a09882",
      })
      .setOrigin(1, 0.5)
      .setDepth(221);
    const hitArea = this.add
      .rectangle(0, 0, AudioSliderWidth + 14, 24, 0x000000, 0)
      .setOrigin(0, 0.5)
      .setDepth(224)
      .setInteractive({ useHandCursor: true });
    const slider: AudioSlider = {
      kind,
      label,
      track,
      fill,
      knob,
      valueText,
      hitArea,
      value: Phaser.Math.Clamp(value, 0, 1),
    };
    const beginDrag = (...args: unknown[]) => {
      const pointer = args[0] as Phaser.Input.Pointer | undefined;
      if (pointer) this.beginAudioSlide(kind, pointer);
    };
    track.on("pointerdown", beginDrag);
    knob.on("pointerdown", beginDrag);
    hitArea.on("pointerdown", beginDrag);
    this.updateAudioSliderVisual(slider);
    return slider;
  }

  private createSoundAuditionPanel() {
    this.soundAuditionToggleText = this.add
      .text(0, 0, "听音", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "13px",
        color: "#e9dfc9",
        backgroundColor: "rgba(28, 24, 19, 0.45)",
        padding: { x: 8, y: 5 },
      })
      .setOrigin(1, 0)
      .setDepth(230)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        this.soundAuditionPanelVisible = !this.soundAuditionPanelVisible;
        if (this.soundAuditionPanelVisible) {
          this.tuningPanelVisible = false;
          this.updateTuningPanel();
        }
        this.updateSoundAuditionPanel();
      });

    this.soundAuditionPanelBg = this.add
      .rectangle(0, 0, SoundAuditionPanelWidth, SoundAuditionPanelHeight, 0x1a1714, 0.92)
      .setOrigin(1, 0)
      .setStrokeStyle(1, 0xe5dcc6, 0.34);
    this.soundAuditionPanelTitle = this.add
      .text(0, 0, "技能音效", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "21px",
        color: "#e5dcc6",
      })
      .setOrigin(0, 0);
    this.soundAuditionStatus = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#a09882",
      })
      .setOrigin(1, 0);
    this.soundAuditionSkillLabel = this.add
      .text(0, 0, "技能", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#a09882",
      })
      .setOrigin(0, 0.5);
    this.soundAuditionReferenceLabel = this.add
      .text(0, 0, "参照", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#a09882",
      })
      .setOrigin(0, 0.5);
    this.soundAuditionVoiceLabel = this.add
      .text(0, 0, "呼声", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#a09882",
      })
      .setOrigin(0, 0.5);
    this.soundAuditionSkillButtons = SkillSoundAuditions.map((entry) => this.createSoundAuditionButton(entry));
    this.soundAuditionReferenceButtons = ReferenceSoundAuditions.map((entry) => this.createSoundAuditionButton(entry));
    this.soundAuditionVoiceButtons = VoiceSoundAuditions.map((entry) => this.createSoundAuditionButton(entry));

    this.soundAuditionPanel = this.add.container(0, 0, [
      this.soundAuditionPanelBg,
      this.soundAuditionPanelTitle,
      this.soundAuditionStatus,
      this.soundAuditionSkillLabel,
      this.soundAuditionReferenceLabel,
      this.soundAuditionVoiceLabel,
      ...this.soundAuditionSkillButtons.flatMap((button) => [button.bg, button.text]),
      ...this.soundAuditionReferenceButtons.flatMap((button) => [button.bg, button.text]),
      ...this.soundAuditionVoiceButtons.flatMap((button) => [button.bg, button.text]),
    ]);
    this.soundAuditionPanel.setDepth(210).setVisible(false);
  }

  private createSoundAuditionButton(entry: SoundAuditionEntry): SoundAuditionButton {
    const bg = this.add
      .rectangle(0, 0, SoundAuditionButtonWidth, SoundAuditionButtonHeight, 0x2a241f, 0.9)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0xe5dcc6, 0.26);
    const text = this.add
      .text(0, 0, entry.label, {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#c7b895",
      })
      .setOrigin(0.5);
    const play = () => this.playSoundAudition(entry);
    bg.setInteractive({ useHandCursor: true }).on("pointerdown", play);
    text.setInteractive({ useHandCursor: true }).on("pointerdown", play);
    return { ...entry, bg, text };
  }

  private layout() {
    const width = this.scale.width;
    const height = this.scale.height;
    const slotCount = 6;
    const skillBarWidth = (slotCount - 1) * SkillSlotStep + SkillSlotSize;
    const itemBarWidth = (slotCount - 1) * ItemSlotStep + ItemSlotSize;
    const shareBottomRow = width >= skillBarWidth + itemBarWidth + 96;
    const compactBottomHud = !shareBottomRow;
    const selectionMode = this.latestHudState ? !this.latestHudState.sectChosen : false;

    this.messageText.setPosition(width / 2, height * 0.35);
    this.openingHookText.setPosition(width / 2, Math.max(110, height * 0.16));
    this.openingHookText.setWordWrapWidth(Math.min(460, Math.max(300, width - 72)));
    this.onboardingText.setPosition(width - 18, this.audioPanelOpen ? 184 : 58);
    this.onboardingText.setWordWrapWidth(Math.min(310, Math.max(230, width * 0.32)));
    this.onboardingSkipText.setPosition(width - 28, (this.audioPanelOpen ? 184 : 58) + 10);
    this.clutchOverlay.setPosition(0, 0);
    this.clutchOverlay.setDisplaySize(width, height);
    this.helpText.setVisible(!compactBottomHud && !selectionMode);
    this.helpText.setPosition(width / 2, height - 18);
    this.helpText.setWordWrapWidth(Math.max(280, width - 36));
    this.muteBtn.setPosition(width - 18, 18);
    this.layoutAudioPanel(width);
    this.multiplayerText.setPosition(width - 18, this.audioPanelOpen ? 184 : 58);
    this.multiplayerText.setWordWrapWidth(Math.min(300, Math.max(220, width * 0.32)));
    this.layoutMultiplayerLobbyPanel(width, height);
    this.layoutMultiplayerRewardPanel(width, height);
    this.tuningText.setPosition(width - 18, this.audioPanelOpen ? 184 : 58);
    this.tuningText.setWordWrapWidth(Math.min(300, Math.max(220, width * 0.32)));
    this.simulationText.setWordWrapWidth(Math.min(360, Math.max(240, width - 48)));
    this.routeChoiceText.setWordWrapWidth(Math.min(360, Math.max(240, width - 48)));
    this.mapPingText.setWordWrapWidth(Math.min(360, Math.max(240, width - 48)));
    this.buildIdentityText.setWordWrapWidth(Math.min(420, Math.max(240, width - 48)));
    this.pursuitText.setWordWrapWidth(Math.min(360, Math.max(240, width - 48)));
    this.layoutRuntimeInfoStack();
    this.treasureToggleText?.setPosition(24, 112);
    this.tuningToggleText?.setPosition(width - 62, 18);
    this.soundAuditionToggleText?.setPosition(width - 112, 18);
    this.layoutSoundAuditionPanel();
    this.layoutTuningPanel();
    this.layoutTreasureCompendiumPanel();
    this.comboText.setPosition(width / 2, height * 0.45);
    this.transitionTitleText.setPosition(width / 2, height * 0.28);
    this.transitionSubtitleText.setPosition(width / 2, height * 0.28 + 42);
    this.transitionDetailText.setPosition(width / 2, height * 0.28 + 68);
    this.transitionDetailText.setWordWrapWidth(Math.min(540, Math.max(280, width - 56)));
    this.recapPanelBg.setPosition(width / 2, height * 0.55);
    this.recapPanelBg.setDisplaySize(
      Math.min(600, Math.max(420, width - 48)),
      Math.min(800, Math.max(540, height - 48)),
    );
    this.recapGradeIcon.setPosition(width / 2 - 210, height * 0.55 - 280);
    this.recapText.setPosition(width / 2, height * 0.55 - 270);
    this.recapText.setWordWrapWidth(Math.min(500, Math.max(300, width - 120)));
    // Boss 血条定位
    this.bossBarBg.setPosition(width / 2, 50);
    this.bossBar.setPosition(width / 2 - 160, 50).setOrigin(0, 0.5);
    this.bossNameText.setPosition(width / 2, 34);
    this.bossHintText.setPosition(width / 2, 62);
    this.bossHintText.setWordWrapWidth(Math.min(560, Math.max(280, width - 36)));
    this.chainIcon.setPosition(24, 13);
    this.chainText.setPosition(42, 13);
    this.chainText.setWordWrapWidth(Math.min(320, Math.max(200, width * 0.28)));
    this.nightlordMechanicText.setPosition(width / 2, 92);
    this.nightlordMechanicText.setWordWrapWidth(Math.min(560, Math.max(280, width - 36)));
    // 技能栏定位（宽屏左右分布，窄屏上下堆叠）
    const bottomHudY = height - SkillSlotSize - 32;
    const itemBarY = shareBottomRow ? bottomHudY : height - ItemSlotSize - 18;
    const skillBarX = shareBottomRow ? 24 : Math.max(12, (width - skillBarWidth) / 2);
    const skillBarY = shareBottomRow ? bottomHudY : itemBarY - SkillSlotSize - 14;
    const ultimateX = skillBarX;
    const ultimateY = Math.max(116, skillBarY - 52);
    this.ultimateBg.setPosition(ultimateX, ultimateY);
    this.ultimateIconText.setPosition(ultimateX + 20, ultimateY + 21);
    this.ultimateText.setPosition(ultimateX + 42, ultimateY + 15);
    this.ultimateBarBack.setPosition(ultimateX + 42, ultimateY + 30);
    this.ultimateBar.setPosition(ultimateX + 42, ultimateY + 30);
    for (let i = 0; i < slotCount; i++) {
      const sx = skillBarX + i * SkillSlotStep;
      this.skillSlots[i].setPosition(sx, skillBarY);
      this.skillCooldownOverlays[i].setPosition(sx, skillBarY);
      this.skillCooldownDials[i].setPosition(sx, skillBarY);
      this.skillCooldownTexts[i].setPosition(sx + SkillSlotSize / 2, skillBarY + SkillSlotSize / 2);
      this.skillQiOverlays[i].setPosition(sx, skillBarY);
      this.skillIcons[i].setPosition(sx + SkillSlotSize / 2, skillBarY + SkillSlotSize / 2);
      this.skillLabels[i].setPosition(sx + SkillSlotSize / 2, skillBarY + SkillSlotSize / 2);
      this.skillKeyLabels[i].setPosition(sx + 5, skillBarY + 4);
      this.skillSealIcons[i].setPosition(sx + SkillSlotSize / 2, skillBarY + SkillSlotSize / 2);
    }
    // 物品栏定位（宽屏靠右，窄屏在技能栏下方）
    const itemBarX = shareBottomRow ? width - 24 - itemBarWidth : Math.max(12, (width - itemBarWidth) / 2);
    for (let i = 0; i < slotCount; i++) {
      const ix = itemBarX + i * ItemSlotStep;
      this.itemSlots[i].setPosition(ix, itemBarY);
      this.itemCooldownOverlays[i].setPosition(ix, itemBarY);
      this.itemTimerDials[i].setPosition(ix, itemBarY);
      this.itemTimerTexts[i].setPosition(ix + ItemSlotSize / 2, itemBarY + ItemSlotSize / 2);
      this.itemIcons[i].setPosition(ix + ItemSlotSize / 2, itemBarY + ItemSlotSize / 2);
      this.itemLabels[i].setPosition(ix + ItemSlotSize / 2, itemBarY + ItemSlotSize / 2);
      this.itemCounts[i].setPosition(ix + ItemSlotSize - 5, itemBarY + ItemSlotSize - 5);
      this.itemKeyLabels[i].setPosition(ix + 5, itemBarY + 4);
    }
  }

  private layoutAudioPanel(width: number) {
    const right = width - 18;
    const top = 52;
    this.audioPanelBg.setPosition(right, top);
    this.audioPanelTitle.setPosition(right - AudioPanelWidth + 14, top + 13);
    this.audioMuteBtn.setPosition(right - 12, top + 10);
    this.layoutAudioSlider(this.audioSliders.sfx, right - AudioPanelWidth + 14, top + 48, right - 14);
    this.layoutAudioSlider(this.audioSliders.music, right - AudioPanelWidth + 14, top + 82, right - 14);
  }

  private layoutAudioSlider(slider: AudioSlider, left: number, y: number, right: number) {
    const trackX = left + 44;
    slider.label.setPosition(left, y);
    slider.track.setPosition(trackX, y);
    slider.fill.setPosition(trackX, y);
    slider.knob.setPosition(trackX + AudioSliderWidth * slider.value, y);
    slider.valueText.setPosition(right, y);
    slider.hitArea.setPosition(trackX - 7, y);
    this.updateAudioSliderVisual(slider);
  }

  private layoutMultiplayerLobbyPanel(width: number, height: number) {
    if (
      !this.multiplayerLobbyPanel ||
      !this.multiplayerLobbyPanelBg ||
      !this.multiplayerLobbyTitle ||
      !this.multiplayerLobbyStatus ||
      !this.multiplayerLobbyRefresh ||
      !this.multiplayerLobbyCreate ||
      !this.multiplayerLobbyReady ||
      !this.multiplayerLobbyStart
    ) {
      return;
    }

    const panelWidth = Math.min(MultiplayerLobbyPanelWidth, Math.max(244, width - 36));
    const panelHeight = MultiplayerLobbyPanelHeight;
    const left = Math.max(12, width - panelWidth - 18);
    const preferredTop = this.audioPanelOpen ? 318 : 236;
    const top = Math.max(72, Math.min(preferredTop, height - panelHeight - 88));
    this.multiplayerLobbyPanel.setPosition(left, top);
    this.multiplayerLobbyPanelBg.width = panelWidth;
    this.multiplayerLobbyPanelBg.height = panelHeight;
    this.multiplayerLobbyTitle.setPosition(12, 10);
    this.multiplayerLobbyReady.setPosition(84, 8);
    this.multiplayerLobbyStart.setPosition(158, 8);
    this.multiplayerLobbyRefresh.setPosition(panelWidth - 68, 8);
    this.multiplayerLobbyCreate.setPosition(panelWidth - 12, 8);
    this.multiplayerLobbyStatus.setPosition(12, 34);
    this.multiplayerLobbyStatus.setWordWrapWidth(panelWidth - 24);

    const rowWidth = panelWidth - 24;
    this.multiplayerLobbyRoomButtons.forEach((button, index) => {
      const y = MultiplayerLobbyRowsTop + index * MultiplayerLobbyRowHeight;
      button.bg.setPosition(12, y);
      button.bg.width = rowWidth;
      button.label.setPosition(20, y + 4);
      button.label.setWordWrapWidth(panelWidth - 38);
    });
  }

  private layoutMultiplayerRewardPanel(width: number, height: number) {
    if (
      !this.multiplayerRewardPanel ||
      !this.multiplayerRewardPanelBg ||
      !this.multiplayerRewardTitle ||
      !this.multiplayerRewardHint
    ) {
      return;
    }

    const optionCount = this.multiplayerRewardCards.filter((c) => c.offerId !== null).length || 1;
    const panelWidth = Math.min(
      MultiplayerRewardPanelWidth,
      Math.max(560, 64 + optionCount * MultiplayerRewardCardWidth + (optionCount - 1) * 16),
    );
    const panelHeight = MultiplayerRewardPanelHeight;
    const left = Math.max(12, (width - panelWidth) / 2);
    const top = Math.max(76, Math.min(height * 0.18, height - panelHeight - 112));
    this.multiplayerRewardPanel.setPosition(left, top);
    this.multiplayerRewardPanelBg.setSize(panelWidth, panelHeight);
    this.multiplayerRewardTitle.setPosition(panelWidth / 2, 32);
    this.multiplayerRewardHint.setPosition(panelWidth / 2, 66);
    this.multiplayerRewardHint.setWordWrapWidth(panelWidth - 48);

    const visibleCards = this.multiplayerRewardCards.filter((c) => c.container.visible);
    const cardGap = Math.max(
      16,
      visibleCards.length > 0
        ? (panelWidth - visibleCards.length * MultiplayerRewardCardWidth) / (visibleCards.length + 1)
        : 16,
    );
    const totalCardWidth =
      visibleCards.length * MultiplayerRewardCardWidth + Math.max(0, visibleCards.length - 1) * cardGap;
    const cardStartX = panelWidth / 2 - totalCardWidth / 2 + MultiplayerRewardCardWidth / 2;

    for (let i = 0; i < this.multiplayerRewardCards.length; i++) {
      const card = this.multiplayerRewardCards[i];
      if (!card.container.visible) continue;
      const visibleIndex = visibleCards.indexOf(card);
      const cx = cardStartX + visibleIndex * (MultiplayerRewardCardWidth + cardGap);
      card.container.setPosition(cx, 100 + MultiplayerRewardCardHeight / 2);
    }

    const replacementButtons = this.multiplayerRewardReplacementButtons.filter((button) => button.container.visible);
    const replacementColumns = Math.min(3, Math.max(1, replacementButtons.length));
    const replacementGapX = 18;
    const replacementGapY = 14;
    const replacementTotalWidth =
      replacementColumns * MultiplayerRewardReplacementButtonWidth + (replacementColumns - 1) * replacementGapX;
    const replacementStartX = panelWidth / 2 - replacementTotalWidth / 2 + MultiplayerRewardReplacementButtonWidth / 2;
    for (let i = 0; i < replacementButtons.length; i++) {
      const button = replacementButtons[i];
      const column = i % replacementColumns;
      const row = Math.floor(i / replacementColumns);
      button.container.setPosition(
        replacementStartX + column * (MultiplayerRewardReplacementButtonWidth + replacementGapX),
        132 + row * (MultiplayerRewardReplacementButtonHeight + replacementGapY),
      );
    }
  }

  private layoutTreasureCompendiumPanel() {
    if (!this.treasurePanel || !this.treasurePanelBg || !this.treasurePanelTitle || !this.treasurePanelBody) {
      return;
    }

    const width = this.scale.width;
    const height = this.scale.height;
    const panelWidth = Math.min(TreasurePanelWidth, Math.max(360, width - 24));
    const compact = panelWidth < 460;
    const panelHeight = TreasurePanelHeight + (compact ? 36 : 0);
    const left = Math.max(12, Math.min(24, width - panelWidth - 12));
    const top = Math.min(146, Math.max(74, height - panelHeight - 18));
    this.treasurePanel.setPosition(left, top);
    this.treasurePanelBg.width = panelWidth;
    this.treasurePanelBg.height = panelHeight;
    this.treasurePanelTitle.setPosition(16, 14);
    this.treasurePanelBody.setPosition(16, 44);
    this.treasurePanelBody.setWordWrapWidth(panelWidth - 32);

    const stepX = Math.min(TreasureCompendiumIconStepX, (panelWidth - 72) / 5);
    const gridTop = compact ? 188 : 178;
    this.treasureCompendiumIcons.forEach((entry, index) => {
      const col = index % 6;
      const row = Math.floor(index / 6);
      const x = 36 + col * stepX;
      const y = gridTop + row * TreasureCompendiumIconStepY;
      entry.bg.setPosition(x, y);
      entry.icon.setPosition(x, y);
      entry.label.setPosition(x, y + 33);
    });
  }

  private updateTreasureCompendiumPanel() {
    if (!this.treasurePanel || !this.treasureToggleText || !this.treasurePanelTitle || !this.treasurePanelBody) return;

    const state = this.latestHudState;
    this.treasureToggleText.setAlpha(this.treasurePanelVisible ? 1 : 0.86);
    this.treasurePanel.setVisible(this.treasurePanelVisible);
    if (!this.treasurePanelVisible || !state) return;

    const ownedTreasureIds = state.runTreasureSlots.flatMap((slot) => {
      const id = getKnownRunTreasureId(slot.id);
      return id ? [id] : [];
    });
    const ownedIds = new Set(ownedTreasureIds);
    this.treasurePanelTitle.setText(`宝物图鉴 ${state.runTreasureSlots.length}/${state.runTreasureCapacity}`);
    const ownedLine =
      state.runTreasureSlots.length > 0
        ? `已装：${state.runTreasureSlots.map((slot) => slot.label).join(" ")}`
        : "已装：无";
    const playstyleSummary = uniqueHudLines(
      state.runTreasureSlots.map((slot) => slot.playstyleLabel.split(":")[0]).filter((label) => label.length > 0),
    )
      .slice(0, 3)
      .join(" / ");
    const affinityLine = uniqueHudLines(state.runTreasureSlots.flatMap((slot) => slot.routeAffinityLabels))
      .slice(0, 4)
      .join(" / ");
    const routeLines = uniqueHudLines([...state.runTreasureSynergyDetails, ...state.runTreasureSetHints])
      .slice(0, 2)
      .map((line) => `联动：${formatCompactHudText(line, 70)}`);
    const bodyLines = [
      formatCompactHudText(ownedLine, 72),
      playstyleSummary ? `打法：${formatCompactHudText(playstyleSummary, 70)}` : "",
      affinityLine ? `路线：${formatCompactHudText(affinityLine, 70)}` : "",
      ...(routeLines.length > 0 ? routeLines : ["套装预览：先拿两件同类宝物成套，指定宝物会触发联动"]),
    ].filter((line) => line.length > 0);
    this.treasurePanelBody.setText(bodyLines.join("\n"));

    this.treasureCompendiumIcons.forEach((entry) => {
      const owned = ownedIds.has(entry.id);
      const incomingHints = owned ? [] : getRunTreasureIncomingBuildHints(entry.id, ownedTreasureIds);
      const targeted = incomingHints.some((hint) => hint.startsWith("激活联动") || hint.startsWith("补齐套装"));
      const rarity = getRunTreasureRarityPresentation(entry.id);
      const textureKey = getRunTreasureIconTextureKey(entry.id);
      entry.bg.setFillStyle(owned ? 0x2a241f : targeted ? 0x19130d : 0x080706, owned ? 0.92 : targeted ? 0.72 : 0.48);
      entry.bg.setStrokeStyle(owned || targeted ? 2 : 1, rarity.color, owned ? 0.72 : targeted ? 0.62 : 0.22);
      entry.icon.setVisible(this.textures.exists(textureKey));
      const icon = entry.icon as TintableImage;
      icon.clearTint();
      if (!owned) icon.setTint(0x15110d);
      entry.icon.setAlpha(owned ? 1 : targeted ? 0.34 : 0.2);
      entry.label.setAlpha(owned ? 1 : targeted ? 0.62 : 0.36);
    });
  }

  showTreasureCompendiumForTest(): string {
    if (!import.meta.env.DEV) return "debug tool unavailable";
    if (!this.treasurePanel) return "treasure compendium unavailable";
    this.treasurePanelVisible = true;
    this.updateTreasureCompendiumPanel();
    this.layout();
    return "treasure compendium shown";
  }

  private createSkillTooltip() {
    this.skillTooltipBg = this.add
      .rectangle(0, 0, SkillTooltipWidth, 112, 0x1a1714, 0.94)
      .setOrigin(0)
      .setStrokeStyle(1, 0xe5dcc6, 0.44);
    this.skillTooltipAccent = this.add.rectangle(0, 0, 4, 112, 0xe5dcc6, 0.95).setOrigin(0);
    this.skillTooltipTitle = this.add
      .text(12, 10, "", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "18px",
        color: "#f4e5bd",
      })
      .setOrigin(0);
    this.skillTooltipBody = this.add
      .text(12, 36, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#d9cba9",
        wordWrap: { width: SkillTooltipWidth - 24 },
      })
      .setOrigin(0);
    this.skillTooltip = this.add
      .container(0, 0, [this.skillTooltipBg, this.skillTooltipAccent, this.skillTooltipTitle, this.skillTooltipBody])
      .setDepth(260)
      .setVisible(false);
  }

  private createTreasureCompendiumPanel() {
    this.treasureToggleText = this.add
      .text(0, 0, "宝物", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "13px",
        color: "#e9dfc9",
        backgroundColor: "rgba(28, 24, 19, 0.55)",
        padding: { x: 8, y: 5 },
      })
      .setOrigin(0, 0)
      .setDepth(230)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        this.treasurePanelVisible = !this.treasurePanelVisible;
        if (this.treasurePanelVisible) {
          this.tuningPanelVisible = false;
          this.soundAuditionPanelVisible = false;
          this.updateSoundAuditionPanel();
          this.updateTuningPanel();
        }
        this.updateTreasureCompendiumPanel();
        this.layout();
      });

    this.treasurePanelBg = this.add
      .rectangle(0, 0, TreasurePanelWidth, TreasurePanelHeight, 0x1a1714, 0.94)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0xe5dcc6, 0.36);
    this.treasurePanelTitle = this.add
      .text(16, 14, "宝物图鉴", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "21px",
        color: "#e5dcc6",
      })
      .setOrigin(0, 0);
    this.treasurePanelBody = this.add
      .text(150, 16, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#c7b895",
        wordWrap: { width: TreasurePanelWidth - 166 },
      })
      .setOrigin(0, 0);

    this.treasureCompendiumIcons = RunTreasureList.map((id, index) => {
      const col = index % 6;
      const row = Math.floor(index / 6);
      const x = 36 + col * TreasureCompendiumIconStepX;
      const y = 82 + row * TreasureCompendiumIconStepY;
      const rarity = getRunTreasureRarityPresentation(id);
      const bg = this.add
        .rectangle(x, y, TreasureCompendiumIconSize + 8, TreasureCompendiumIconSize + 8, 0x080706, 0.72)
        .setStrokeStyle(1, rarity.color, 0.26)
        .setInteractive({ useHandCursor: true });
      const icon = this.add
        .image(x, y, getRunTreasureIconTextureKey(id))
        .setScale(TreasureCompendiumIconSize / 128)
        .setAlpha(0.28);
      const label = this.add
        .text(x, y + 33, RunTreasureConfigs[id].shortLabel, {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: "11px",
          color: rarity.textColor,
          align: "center",
          wordWrap: { width: 58 },
        })
        .setOrigin(0.5, 0);

      bg.on("pointerover", (pointer: unknown) => this.showTreasureTooltip(id, pointer as Phaser.Input.Pointer));
      bg.on("pointermove", (pointer: unknown) => this.updateSkillTooltipPosition(pointer as Phaser.Input.Pointer));
      bg.on("pointerout", () => this.hideTreasureTooltip());
      return { id, bg, icon, label };
    });

    this.treasurePanel = this.add.container(0, 0, [
      this.treasurePanelBg,
      this.treasurePanelTitle,
      this.treasurePanelBody,
      ...this.treasureCompendiumIcons.flatMap((entry) => [entry.bg, entry.icon, entry.label]),
    ]);
    this.treasurePanel.setDepth(210).setVisible(false);
    this.updateTreasureCompendiumPanel();
  }

  private showSkillTooltip(slot: number, pointer: Phaser.Input.Pointer) {
    this.hoveredSkillSlot = slot;
    this.hoveredItemSlot = null;
    this.hoveredTreasureId = null;
    this.refreshSkillTooltip(pointer);
  }

  private hideSkillTooltip() {
    this.hoveredSkillSlot = null;
    this.skillTooltip.setVisible(false);
  }

  private showItemTooltip(slot: number, pointer: Phaser.Input.Pointer) {
    this.hoveredItemSlot = slot;
    this.hoveredSkillSlot = null;
    this.hoveredTreasureId = null;
    this.refreshItemTooltip(pointer);
  }

  private hideItemTooltip() {
    this.hoveredItemSlot = null;
    this.skillTooltip.setVisible(false);
  }

  private showTreasureTooltip(treasureId: RunTreasureId, pointer: Phaser.Input.Pointer) {
    this.hoveredTreasureId = treasureId;
    this.hoveredSkillSlot = null;
    this.hoveredItemSlot = null;
    this.refreshTreasureTooltip(pointer);
  }

  private hideTreasureTooltip() {
    this.hoveredTreasureId = null;
    this.skillTooltip.setVisible(false);
  }

  private refreshSkillTooltip(pointer: Phaser.Input.Pointer = this.input.activePointer) {
    if (this.hoveredSkillSlot === null || !this.latestHudState) {
      this.hideSkillTooltip();
      return;
    }

    const skill = this.latestHudState.skills[this.hoveredSkillSlot];
    if (!skill) {
      this.hideSkillTooltip();
      return;
    }

    const skillId = getKnownSkillId(skill.id);
    if (!skillId) {
      this.skillTooltipTitle.setText(skill.label);
      const bodyText = "技能资料暂不可用";
      this.skillTooltipBody.setText(bodyText);
      this.skillTooltipAccent.setFillStyle(skill.color, 0.95);
      this.resizeSkillTooltip(bodyText);
    } else {
      const cfg = SkillConfigs[skillId];
      const bodyText = this.formatSkillTooltipBody(skill, skillId);
      this.skillTooltipTitle.setText(`${skill.label}${skill.fixed ? "  固定招式" : ""}`);
      this.skillTooltipBody.setText(bodyText);
      this.skillTooltipAccent.setFillStyle(cfg.color, 0.95);
      this.resizeSkillTooltip(bodyText);
    }

    this.skillTooltip.setVisible(true);
    this.updateSkillTooltipPosition(pointer);
  }

  private refreshItemTooltip(pointer: Phaser.Input.Pointer = this.input.activePointer) {
    if (this.hoveredItemSlot === null || !this.latestHudState) {
      this.hideItemTooltip();
      return;
    }

    const item = this.latestHudState.items[this.hoveredItemSlot];
    if (!item || item.count <= 0) {
      this.hideItemTooltip();
      return;
    }

    const itemId = getKnownItemId(item.id);
    if (!itemId) {
      this.skillTooltipTitle.setText(item.label);
      const bodyText = `数量：${item.count}`;
      this.skillTooltipBody.setText(bodyText);
      this.skillTooltipAccent.setFillStyle(item.color, 0.95);
      this.resizeSkillTooltip(bodyText);
    } else {
      const cfg = ItemConfigs[itemId];
      const bodyText = this.formatItemTooltipBody(item, itemId);
      this.skillTooltipTitle.setText(cfg.label);
      this.skillTooltipBody.setText(bodyText);
      this.skillTooltipAccent.setFillStyle(cfg.color, 0.95);
      this.resizeSkillTooltip(bodyText);
    }

    this.skillTooltip.setVisible(true);
    this.updateSkillTooltipPosition(pointer);
  }

  private refreshTreasureTooltip(pointer: Phaser.Input.Pointer = this.input.activePointer) {
    if (this.hoveredTreasureId === null) {
      this.hideTreasureTooltip();
      return;
    }

    const treasureId = this.hoveredTreasureId;
    const cfg = RunTreasureConfigs[treasureId];
    const rarity = getRunTreasureRarityPresentation(treasureId);
    const owned = this.latestHudState?.runTreasureSlots.some((slot) => slot.id === treasureId) ?? false;
    const bodyText = this.formatTreasureTooltipBody(treasureId, owned);
    this.skillTooltipTitle.setText(`${cfg.label}  ${rarity.label}`);
    this.skillTooltipBody.setText(bodyText);
    this.skillTooltipAccent.setFillStyle(rarity.color, 0.95);
    this.resizeSkillTooltip(bodyText);
    this.skillTooltip.setVisible(true);
    this.updateSkillTooltipPosition(pointer);
  }

  private resizeSkillTooltip(bodyText: string) {
    const bodyHeight = estimateWrappedTextHeight(bodyText);
    const tooltipHeight = Math.max(112, Math.ceil(48 + bodyHeight));
    this.skillTooltipBg.width = SkillTooltipWidth;
    this.skillTooltipBg.height = tooltipHeight;
    this.skillTooltipAccent.width = 4;
    this.skillTooltipAccent.height = tooltipHeight;
  }

  private updateSkillTooltipPosition(pointer: Phaser.Input.Pointer, tooltipHeight = this.skillTooltipBg.height) {
    if (!this.skillTooltip.visible) return;

    const margin = 12;
    let x = pointer.x + 16;
    let y = pointer.y - tooltipHeight - 14;
    if (x + SkillTooltipWidth > this.scale.width - margin) {
      x = pointer.x - SkillTooltipWidth - 16;
    }
    if (y < margin) {
      y = pointer.y + 18;
    }
    x = Phaser.Math.Clamp(x, margin, Math.max(margin, this.scale.width - SkillTooltipWidth - margin));
    y = Phaser.Math.Clamp(y, margin, Math.max(margin, this.scale.height - tooltipHeight - margin));
    this.skillTooltip.setPosition(Math.round(x), Math.round(y));
  }

  private formatSkillTooltipBody(skill: SkillHudEntry, skillId: SkillId): string {
    const cfg = SkillConfigs[skillId];
    const lines: string[] = [];
    const cooldownRemainingMs = Math.max(0, skill.cooldownRatio * cfg.cooldownMs);
    const lacksQi = this.latestHudState ? this.latestHudState.qi < skill.qiCost : false;

    if (cooldownRemainingMs > 0) {
      lines.push(`状态：冷却中，还需 ${formatSeconds(cooldownRemainingMs)}`);
    } else if (lacksQi) {
      lines.push(`状态：内力不足，还差 ${formatHudValue(skill.qiCost - (this.latestHudState?.qi ?? 0))}`);
    } else {
      lines.push("状态：可释放");
    }

    lines.push(`内力 ${skill.qiCost} / 冷却 ${formatSeconds(cfg.cooldownMs)}`);
    lines.push(cfg.desc);

    if (cfg.attack) {
      lines.push(`伤害 ${cfg.attack.damage}  破势 ${cfg.attack.poiseDamage}  范围 ${cfg.attack.range}`);
      lines.push(`击退 ${cfg.attack.knockback}  出手 ${formatSeconds(cfg.attack.duration)}`);
    }
    if (cfg.damageReduction) {
      lines.push(`减伤 ${Math.round(cfg.damageReduction * 100)}%${cfg.superArmor ? " / 霸体" : ""}`);
    } else if (cfg.superArmor) {
      lines.push("霸体");
    }

    if (skill.level > 0) {
      lines.push(`当前强化：${getSkillUpgradeDescription(skillId, skill.level)}`);
    }
    if (!skill.fixed && skill.level < MaxSkillUpgradeLevel) {
      lines.push(`下级强化：${getSkillUpgradeDescription(skillId, skill.level + 1)}`);
    }

    return lines.join("\n");
  }

  private formatItemTooltipBody(item: HudState["items"][number], itemId: ItemId): string {
    const cfg = ItemConfigs[itemId];
    const lines = [`数量：${item.count}/${cfg.stackMax}`, cfg.desc];
    if (isCoreSupplyItem(itemId)) {
      lines.push("栏位：基础补给固定格");
    } else if (isTacticalItem(itemId)) {
      lines.push("栏位：战术道具随机格");
    }

    if (cfg.instant) {
      lines.push("类型：立即使用");
    } else {
      lines.push(`类型：持续 ${formatSeconds(cfg.durationMs)}`);
    }
    if (item.activeRemainingMs > 0) {
      lines.push(`正在生效：还剩 ${formatSeconds(item.activeRemainingMs)}`);
    } else if (item.cooldownRemainingMs > 0) {
      lines.push(`使用冷却：还剩 ${formatSeconds(item.cooldownRemainingMs)}`);
    }

    lines.push("左击使用");
    return lines.join("\n");
  }

  private formatTreasureTooltipBody(treasureId: RunTreasureId, owned: boolean): string {
    const cfg = RunTreasureConfigs[treasureId];
    const ownedTreasureIds =
      this.latestHudState?.runTreasureSlots.flatMap((slot) => {
        const id = getKnownRunTreasureId(slot.id);
        return id ? [id] : [];
      }) ?? [];
    return [
      owned ? "状态：已获得" : "状态：未获得（图鉴剪影）",
      cfg.effectLabel,
      cfg.description,
      ...getRunTreasureCompendiumHintLabels(treasureId, ownedTreasureIds).slice(0, 5),
    ].join("\n");
  }

  private handleItemSlotClick(slot: number, pointer: Phaser.Input.Pointer, event?: HudPointerEvent) {
    this.consumeHudPointer(event);
    if (!pointer.leftButtonDown()) return;
    const item = this.latestHudState?.items[slot];
    if (!item || item.count <= 0) return;
    this.game.events.emit("hud:item-click", slot);
  }

  private handleSkillSlotClick(slot: number, pointer: Phaser.Input.Pointer, event?: HudPointerEvent) {
    this.consumeHudPointer(event);
    if (!pointer.leftButtonDown()) return;
    const skill = this.latestHudState?.skills[slot];
    if (!skill) return;
    this.game.events.emit("hud:skill-click", slot);
  }

  private consumeHudPointer(event?: HudPointerEvent) {
    event?.stopPropagation?.();
    this.game.events.emit("hud:pointer-consumed");
  }

  private layoutSoundAuditionPanel() {
    if (
      !this.soundAuditionToggleText ||
      !this.soundAuditionPanel ||
      !this.soundAuditionPanelBg ||
      !this.soundAuditionPanelTitle ||
      !this.soundAuditionSkillLabel ||
      !this.soundAuditionReferenceLabel ||
      !this.soundAuditionVoiceLabel ||
      !this.soundAuditionStatus
    ) {
      return;
    }

    const width = this.scale.width;
    const available = import.meta.env.DEV && isExplicitDebugMode() && width >= 520;
    this.soundAuditionToggleText.setVisible(available);
    this.soundAuditionToggleText.setAlpha(this.soundAuditionPanelVisible ? 1 : 0.86);

    const visible = available && this.soundAuditionPanelVisible;
    this.soundAuditionPanel.setVisible(visible);
    if (!visible) return;

    const panelWidth = SoundAuditionPanelWidth;
    const x = width - 18;
    const y = this.audioPanelOpen ? 184 : 52;
    const left = -panelWidth + 16;

    this.soundAuditionPanel.setPosition(x, y);
    this.soundAuditionPanelBg.width = panelWidth;
    this.soundAuditionPanelBg.height = SoundAuditionPanelHeight;
    this.soundAuditionPanelTitle.setPosition(left, 15);
    this.soundAuditionStatus.setPosition(-16, 18);
    this.soundAuditionSkillLabel.setPosition(left, 56);
    this.soundAuditionReferenceLabel.setPosition(left, 148);
    this.soundAuditionVoiceLabel.setPosition(left, 240);
    this.soundAuditionSkillButtons.forEach((button, index) => {
      this.layoutSoundAuditionButton(button, left + (index % 3) * 80, 70 + Math.floor(index / 3) * 36);
    });
    this.soundAuditionReferenceButtons.forEach((button, index) => {
      this.layoutSoundAuditionButton(button, left + (index % 3) * 80, 162 + Math.floor(index / 3) * 36);
    });
    this.soundAuditionVoiceButtons.forEach((button, index) => {
      this.layoutSoundAuditionButton(button, left + (index % 3) * 80, 254 + Math.floor(index / 3) * 36);
    });
  }

  private layoutSoundAuditionButton(button: SoundAuditionButton, x: number, y: number) {
    button.bg.setPosition(x, y);
    button.text.setPosition(x + SoundAuditionButtonWidth / 2, y + SoundAuditionButtonHeight / 2);
  }

  private updateHud(state: HudState) {
    this.latestHudState = state;
    const ratio = (value: number, max: number) => Phaser.Math.Clamp(value / max, 0, 1);
    const qiSuppressed =
      state.isNightlord &&
      (state.nightlordBattlefieldId === "qiSeal" || state.nightlordBattlefieldLabel === "无相封息");
    this.healthBar.width = 178 * ratio(state.health, state.maxHealth);
    this.qiBar.width = 178 * ratio(state.qi, state.maxQi);
    this.poiseBar.width = 178 * ratio(state.poise, state.maxPoise);
    this.qiBar.setFillStyle(qiSuppressed ? 0x5d746f : 0x2b6d78, qiSuppressed ? 0.82 : 1);
    this.qiValueText.setStyle({ color: qiSuppressed ? "#f3dfab" : "#f8efdc" });
    this.healthValueText.setText(`${formatHudValue(state.health)}/${formatHudValue(state.maxHealth)}`);
    this.qiValueText.setText(`${formatHudValue(state.qi)}/${formatHudValue(state.maxQi)}${qiSuppressed ? " 封" : ""}`);
    this.poiseValueText.setText(`${formatHudValue(state.poise)}/${formatHudValue(state.maxPoise)}`);
    const showRuntimeHud = state.sectChosen;
    this.setRuntimeHudVisibility(showRuntimeHud);
    if (!showRuntimeHud) {
      this.updateOnboardingPanel(state.onboarding, false);
      this.updateMultiplayerText(state.multiplayer);
      this.updateMultiplayerLobbyPanel(state.multiplayerLobby);
      this.updateMultiplayerRewardPanel(state.multiplayer);
      this.updateTuningText(state.runTuning);
      this.updateTuningPanel();
      this.updateTreasureCompendiumPanel();
      return;
    }
    const routeText = state.routeName ? ` · ${state.routeName}` : "";
    const progressText = state.isNightlord
      ? `${state.wave}/${state.totalWaves}`
      : `${state.runEncounter}/${state.runTotalEncounters}`;
    const tideText = state.nightTideLevel > 0 ? `  ${state.nightTideLabel}` : "";
    const challengeText = state.dailyChallenge.active ? `  ${state.dailyChallenge.label}` : "";
    this.waveText.setText(
      `${state.levelName}  ${state.runStage}${routeText}  ${progressText}${tideText}${challengeText}  敌人 ${state.enemies}`,
    );
    this.messageText.setText(state.message);
    const compactRuntimeInfo = this.shouldUseCompactRuntimeInfo();
    this.pursuitText.setText(
      compactRuntimeInfo
        ? `节奏 ${formatCompactHudText(state.retention.tension.nextAction, 22)} · 长期 ${
            state.asyncSocial.longTermPursuit.progress
          }`
        : [
            `节奏 ${state.retention.tension.title} · ${formatCompactHudText(state.retention.tension.nextAction, 28)}`,
            `长期 ${state.asyncSocial.longTermPursuit.label} · ${state.asyncSocial.longTermPursuit.progress}`,
            `再开 ${formatCompactHudText(state.asyncSocial.longTermPursuit.nextGoal, 34)}`,
          ].join("\n"),
    );
    this.pursuitText.setStyle({ color: state.retention.tension.color });
    this.updateIntegrationHud(state);
    if (state.runRecap && state.runScore) {
      this.updateOnboardingPanel(state.onboarding, false);
      this.setRuntimeHudVisibility(false);
      return;
    }
    this.updateOnboardingPanel(state.onboarding, showRuntimeHud && !state.multiplayer.active);

    // 架势条低值闪烁预警
    const poiseRatio = ratio(state.poise, state.maxPoise);
    if (poiseRatio < 0.3 && poiseRatio > 0) {
      const flash = Math.sin(this.time.now * 0.008) > 0;
      this.poiseBar.setFillStyle(flash ? 0xd44a2e : 0x8a6d2e);
    } else {
      this.poiseBar.setFillStyle(0x8a6d2e);
    }

    // 连招显示
    if (state.combo >= 2) {
      this.comboText.setText(`${state.combo} 连斩`);
      this.comboText.setStyle({ color: "#8d1f1f", stroke: "#e5dcc6", strokeThickness: 3 });
      this.comboText.setAlpha(1);
    } else if (state.retention.combatCue.active) {
      this.comboText.setText(`${state.retention.combatCue.label}\n${state.retention.combatCue.detail}`);
      this.comboText.setStyle({
        color: state.retention.combatCue.color,
        stroke: "#1a1714",
        strokeThickness: 4,
      });
      this.comboText.setAlpha(Math.min(1, 0.72 + state.retention.combatCue.remainingMs / 2200));
    } else {
      this.comboText.setAlpha(0);
    }

    // Boss 血条
    const hasBoss = state.bossMaxHealth > 0;
    this.bossBarBg.setVisible(hasBoss);
    this.bossBar.setVisible(hasBoss);
    this.bossNameText.setVisible(hasBoss);
    this.bossHintText.setVisible(hasBoss && state.isNightlord);
    if (hasBoss) {
      this.bossBar.width = 320 * ratio(state.bossHealth, state.bossMaxHealth);
      const statusLabel = state.bossStatus ? formatBossStatusHudLabel(state.bossStatus) : "";
      const status = statusLabel ? ` [${statusLabel}]` : "";
      this.bossNameText.setText(
        `${state.bossName}${status} ${formatHudValue(state.bossHealth)}/${formatHudValue(state.bossMaxHealth)}`,
      );
      this.bossNameText.setStyle({ color: getBossStatusHudColor(state.bossStatus) });
      const phaseLine = state.nightlordBossPhaseLabel;
      const pressureLine = state.nightlordMechanic.label;
      const counterLine = [state.nightlordCounterplayLabel, state.nightlordPunishLabel]
        .filter((label) => label.length > 0)
        .join(" · ");
      const echoLine = this.shouldUseCompactRuntimeInfo() ? "" : state.nightlordRouteEchoLabel;
      this.bossHintText.setText(
        [
          phaseLine,
          pressureLine ? `机制 ${formatCompactHudText(pressureLine, 34)}` : "",
          counterLine ? `应对 ${formatCompactHudText(counterLine, 34)}` : "",
          echoLine ? `回响 ${formatCompactHudText(echoLine, 34)}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      );
    } else {
      this.bossHintText.setText("");
    }

    // 增益显示
    if (state.skillSynergies.length > 0) {
      this.buffText.setText("\u6d41\u6d3e: " + state.skillSynergies.slice(0, 2).join("  "));
    } else if (state.runTreasures.length > 0) {
      const hiddenCount = Math.max(0, state.runTreasures.length - 4);
      const hiddenText = hiddenCount > 0 ? ` +${hiddenCount}` : "";
      const synergyText =
        state.runTreasureSynergyDetails.length > 0
          ? ` · ${state.runTreasureSynergyDetails.slice(0, 1).join(" ")}`
          : state.runTreasureSetHints.length > 0
            ? ` · ${state.runTreasureSetHints.slice(0, 1).join(" ")}`
            : "";
      this.buffText.setText(
        `宝物 ${state.runTreasures.length}/${state.runTreasureCapacity}: ${state.runTreasures
          .slice(0, 4)
          .join(" ")}${hiddenText}${synergyText}`,
      );
    } else if (state.hybridLabels.length > 0 || state.triggerLabels.length > 0 || state.insights.length > 0) {
      const hybridText = state.hybridLabels.length > 0 ? `杂交: ${state.hybridLabels.slice(0, 2).join(" ")}` : "";
      const triggerText = state.triggerLabels.length > 0 ? `触发: ${state.triggerLabels.slice(0, 2).join(" ")}` : "";
      const insightText = state.insights.length > 0 ? `顿悟: ${state.insights.slice(0, 3).join(" ")}` : "";
      this.buffText.setText([hybridText, triggerText, insightText].filter((line) => line.length > 0).join(" · "));
    } else if (state.relics.length > 0) {
      const legacyText =
        state.legacyTreasureLabels.length > 0 ? ` · 遗宝: ${state.legacyTreasureLabels.slice(0, 2).join(" ")}` : "";
      this.buffText.setText(
        `信物: ${state.relics.join(" ")}${legacyText} · 残页 ${state.relicFragments} · 玄尘 ${state.legacyDust}`,
      );
    } else if (state.buffs.length > 0) {
      this.buffText.setText("墨印: " + state.buffs.join(" "));
    } else {
      this.buffText.setText("");
    }

    // 武器显示
    const calamityText = state.calamityLabel !== "无劫" ? ` · ${state.calamityLabel}` : "";
    const mutationText = state.mapMutationLabel ? ` · ${state.mapMutationLabel}` : "";
    const challengeModifierText = state.dailyChallenge.active ? ` · 挑战: ${state.dailyChallenge.modifierLabel}` : "";
    const battlefieldText =
      state.isNightlord && state.nightlordBattlefieldLabel ? ` · 终局: ${state.nightlordBattlefieldLabel}` : "";
    const ultimateText = state.ultimate.label ? ` · 绝学: ${state.ultimate.label}` : "";
    this.weaponText.setText(
      compactRuntimeInfo
        ? `身份: ${state.sectName} · ${state.weapon} · 夜主 ${state.nightlordName}${battlefieldText}${calamityText}`
        : `门派: ${state.sectName} · 定位: ${state.sectRole} · 武器: ${state.weapon}${ultimateText} · 夜主: ${state.nightlordName}${battlefieldText}${calamityText}${mutationText}${challengeModifierText}`,
    );
    this.buildIdentityText.setText(
      compactRuntimeInfo
        ? `打法: ${state.buildIdentity.title} · ${formatCompactHudText(state.buildIdentity.nextDecisionLine, 28)}`
        : [
            formatCompactHudText(`${state.buildIdentity.shortLine} · ${state.buildIdentity.archetypeLabel}`, 84),
            formatCompactHudText(state.buildIdentity.behaviorLine, 84),
          ].join("\n"),
    );
    this.buildIdentityText.setStyle({ color: state.buildIdentity.accentColor });

    const edgeDistance = Math.round(Math.abs(state.safeZone.edgeDistance));
    const safeZoneStatus = state.safeZone.pressureLabel || (state.safeZone.inside ? "圈内" : "圈外");
    const pressureDetail = state.safeZone.pressureDetail || `${edgeDistance}m`;
    const densityText = this.formatMapDensityHudText(state.mapDensity);
    this.safeZoneText.setText(
      `夜圈 ${state.safeZone.phase} · ${formatDuration(state.safeZone.remainingMs)} · 半径${Math.round(
        state.safeZone.radius,
      )} · ${safeZoneStatus} ${pressureDetail} · ${densityText}`,
    );
    this.safeZoneText.setStyle({ color: this.getSafeZonePressureColor(state.safeZone.pressureSeverity) });
    const showRuntimeInfo = state.sectChosen;
    this.waveText.setVisible(showRuntimeInfo);
    this.buffText.setVisible(showRuntimeInfo);
    this.weaponText.setVisible(showRuntimeInfo);
    this.buildIdentityText.setVisible(showRuntimeInfo);
    this.safeZoneText.setVisible(showRuntimeInfo);
    this.pursuitText.setVisible(showRuntimeInfo);
    if (showRuntimeInfo) {
      this.updateMapChoiceText(
        state.routeChoices,
        state.rewardChoices,
        state.routeOpportunities,
        state.nightlordObjective,
      );
    } else {
      this.routeChoiceText.setVisible(false);
    }
    this.updateMultiplayerText(state.multiplayer);
    this.updateMultiplayerLobbyPanel(state.multiplayerLobby);
    this.updateMultiplayerRewardPanel(state.multiplayer);
    if (showRuntimeInfo) {
      this.updateSimulationText(state.simulation);
      this.updateMapPingText(state.mapPings);
    } else {
      this.simulationText.setVisible(false);
      this.mapPingText.setVisible(false);
    }
    this.layoutRuntimeInfoStack();

    this.updateTuningText(state.runTuning);
    this.updateTuningPanel();
    this.updateTreasureCompendiumPanel();

    // 技能栏更新
    const nextSealedSkillSlots = new Set(state.sealedSkillSlots);
    for (let i = 0; i < 6; i++) {
      const skill = state.skills[i];
      if (skill) {
        const coolingDown = skill.cooldownRatio > 0;
        const lacksQi = state.qi < skill.qiCost;
        const dimForQi = lacksQi && !coolingDown;
        const sealed = state.sealedSkillSlots.includes(i);
        this.skillSlots[i].setFillStyle(
          sealed ? 0x171412 : dimForQi ? 0x24201b : skill.color,
          sealed ? 0.82 : dimForQi ? 0.48 : 0.6,
        );
        this.skillSlots[i].setStrokeStyle(
          skill.fixed ? 2 : 1,
          sealed ? 0xd44a2e : dimForQi ? 0x776b5a : skill.fixed ? 0xf3dfab : 0xe5dcc6,
          sealed ? 0.82 : dimForQi ? 0.52 : skill.fixed ? 0.7 : 0.35,
        );
        const skillId = getKnownSkillId(skill.id);
        const iconReady = skillId !== null && this.textures.exists(getSkillIconTextureKey(skillId));
        this.skillIcons[i].setVisible(iconReady);
        if (skillId) {
          this.skillIcons[i].setTexture(getSkillIconTextureKey(skillId));
          this.skillIcons[i].setAlpha(sealed ? 0.28 : this.getSkillIconAlpha(skill.cooldownRatio, dimForQi));
        }
        this.skillLabels[i].setText(sealed ? "封" : iconReady ? "" : skill.label.slice(0, 1));
        this.skillLabels[i].setAlpha(coolingDown ? 0.62 : 1);
        this.skillSealIcons[i].setVisible(sealed);
        if (sealed) {
          this.skillSealIcons[i].setFrame(0).setAlpha(0.92);
        } else if (this.previousSealedSkillSlots.has(i)) {
          this.playSkillSealBreakAt(i);
        }
        this.skillKeyLabels[i].setAlpha(dimForQi ? 0.55 : 1);
        this.skillQiOverlays[i].setVisible(dimForQi);
        if (coolingDown) {
          this.skillCooldownOverlays[i].setVisible(true);
          this.skillCooldownOverlays[i].setAlpha(0.18 + skill.cooldownRatio * 0.14);
          this.skillCooldownOverlays[i].width = SkillSlotSize;
          this.skillCooldownOverlays[i].height = SkillSlotSize;
          this.drawSkillCooldownDial(i, skill.cooldownRatio);
          const remainingMs = skillId ? skill.cooldownRatio * SkillConfigs[skillId].cooldownMs : 0;
          this.skillCooldownTexts[i].setText(skillId ? formatCooldownHudSeconds(remainingMs) : "");
          this.skillCooldownTexts[i].setVisible(Boolean(skillId));
        } else {
          this.skillCooldownOverlays[i].setVisible(false);
          this.clearSkillCooldownDial(i);
        }
      } else {
        this.skillSlots[i].setFillStyle(0x1a1714, 0.8);
        this.skillSlots[i].setStrokeStyle(1, i >= 3 ? 0xd8bd83 : 0xe5dcc6, i >= 3 ? 0.42 : 0.3);
        this.skillIcons[i].setVisible(false);
        this.skillLabels[i].setText(i >= 3 ? "+" : "");
        this.skillLabels[i].setAlpha(1);
        this.skillKeyLabels[i].setAlpha(1);
        this.skillSealIcons[i].setVisible(false);
        this.skillCooldownOverlays[i].setVisible(false);
        this.clearSkillCooldownDial(i);
        this.skillQiOverlays[i].setVisible(false);
      }
    }
    this.previousSealedSkillSlots = nextSealedSkillSlots;

    // 物品栏更新
    for (let i = 0; i < 6; i++) {
      const item = state.items[i];
      const itemVisible = item && (item.count > 0 || item.activeRemainingMs > 0 || item.cooldownRemainingMs > 0);
      if (itemVisible) {
        const active = item.activeRemainingMs > 0;
        const coolingDown = !active && item.cooldownRemainingMs > 0;
        this.itemSlots[i].setFillStyle(item.color, active ? 0.62 : coolingDown ? 0.34 : 0.5);
        this.itemSlots[i].setStrokeStyle(active ? 2 : 1, active ? item.color : 0xe5dcc6, active ? 0.82 : 0.3);
        const itemId = getKnownItemId(item.id);
        const iconReady = itemId !== null && this.textures.exists(getItemIconTextureKey(itemId));
        this.itemIcons[i].setVisible(iconReady);
        if (itemId) {
          this.itemIcons[i].setTexture(getItemIconTextureKey(itemId));
          this.itemIcons[i].setAlpha(this.getItemIconAlpha(active, coolingDown));
        }
        this.itemLabels[i].setText(iconReady ? "" : item.label);
        this.itemLabels[i].setAlpha(coolingDown ? 0.58 : 1);
        this.itemCounts[i].setText(String(item.count));
        this.itemCounts[i].setAlpha(item.count > 0 ? 1 : active ? 0.62 : 0.35);
        this.itemKeyLabels[i].setAlpha(coolingDown ? 0.56 : 0.92);
        if (active) {
          this.itemCooldownOverlays[i].setVisible(false);
          this.drawItemTimerDial(i, item.activeRatio, item.color, true);
          this.itemTimerTexts[i].setText(formatCooldownHudSeconds(item.activeRemainingMs));
          this.itemTimerTexts[i].setVisible(true);
        } else if (coolingDown) {
          this.itemCooldownOverlays[i].setVisible(true).setAlpha(0.2 + item.cooldownRatio * 0.18);
          this.drawItemTimerDial(i, item.cooldownRatio, 0xf4e5bd, false);
          this.itemTimerTexts[i].setText(formatCooldownHudSeconds(item.cooldownRemainingMs));
          this.itemTimerTexts[i].setVisible(true);
        } else {
          this.itemCooldownOverlays[i].setVisible(false);
          this.clearItemTimerDial(i);
        }
      } else {
        this.itemSlots[i].setFillStyle(0x1a1714, 0.8);
        this.itemSlots[i].setStrokeStyle(1, 0xe5dcc6, 0.3);
        this.itemIcons[i].setVisible(false);
        this.itemLabels[i].setText("");
        this.itemCounts[i].setText("");
        this.itemKeyLabels[i].setAlpha(0.35);
        this.itemCooldownOverlays[i].setVisible(false);
        this.clearItemTimerDial(i);
      }
    }

    if (this.hoveredSkillSlot !== null) {
      this.refreshSkillTooltip();
    } else if (this.hoveredItemSlot !== null) {
      this.refreshItemTooltip();
    } else if (this.hoveredTreasureId !== null) {
      this.refreshTreasureTooltip();
    }
  }

  private getSkillIconAlpha(cooldownRatio: number, dimForQi: boolean): number {
    if (dimForQi) return 0.42;
    if (cooldownRatio <= 0) return 1;
    return 0.38 + (1 - Phaser.Math.Clamp(cooldownRatio, 0, 1)) * 0.42;
  }

  private drawSkillCooldownDial(slot: number, cooldownRatio: number) {
    const dial = this.skillCooldownDials[slot];
    const ratio = Phaser.Math.Clamp(cooldownRatio, 0, 1);
    const radius = SkillSlotSize / 2 - 4;
    const cx = SkillSlotSize / 2;
    const cy = SkillSlotSize / 2;
    const startAngle = -Math.PI / 2;
    const progressAngle = startAngle - (1 - ratio) * Math.PI * 2;

    dial.clear().setVisible(true);
    dial.fillStyle(0x050403, 0.68);
    if (ratio >= 0.995) {
      dial.fillCircle(cx, cy, radius);
    } else {
      dial.beginPath();
      dial.moveTo(cx, cy);
      dial.arc(cx, cy, radius, progressAngle, startAngle, true);
      dial.lineTo(cx, cy);
      dial.closePath();
      dial.fillPath();
    }

    const handX = cx + Math.cos(progressAngle) * radius;
    const handY = cy + Math.sin(progressAngle) * radius;
    dial.lineStyle(2, 0xf4e5bd, 0.74);
    dial.lineBetween(cx, cy, handX, handY);
    dial.lineStyle(1, 0xf4e5bd, 0.28);
    dial.strokeCircle(cx, cy, radius);
  }

  private clearSkillCooldownDial(slot: number) {
    this.skillCooldownDials[slot].clear().setVisible(false);
    this.skillCooldownTexts[slot].setVisible(false);
  }

  private getItemIconAlpha(active: boolean, coolingDown: boolean): number {
    if (active) return 1;
    if (coolingDown) return 0.42;
    return 1;
  }

  private updateIntegrationHud(state: HudState) {
    this.clutchOverlay.setVisible(state.clutch.active || state.clutch.intensity > 0.02);
    this.clutchOverlay.setAlpha(Math.min(0.28, state.clutch.intensity * 0.28));

    const hasChain = state.chains.parryCount > 0 || state.chains.dodgeCount > 0;
    this.chainText.setVisible(hasChain);
    this.chainIcon.setVisible(hasChain);
    if (hasChain) {
      const warning =
        (state.chains.parryRemainingMs > 0 && state.chains.parryRemainingMs < 900) ||
        (state.chains.dodgeRemainingMs > 0 && state.chains.dodgeRemainingMs < 900);
      const chainTier =
        state.chains.parryTier === "diamond" || state.chains.dodgeTier === "diamond"
          ? "diamond"
          : state.chains.parryTier === "steel" || state.chains.dodgeTier === "steel"
            ? "steel"
            : "iron";
      this.chainIcon.setTexture(
        chainTier === "diamond"
          ? TaskImages.ChainDiamond.key
          : chainTier === "steel"
            ? TaskImages.ChainSteel.key
            : TaskImages.ChainIron.key,
      );
      this.chainIcon.setScale(chainTier === "diamond" ? 1.05 : 0.95);
      const effectText = uniqueHudLines([state.chains.parryEffectLabel, state.chains.dodgeEffectLabel])
        .slice(0, 2)
        .join(" / ");
      const chainParts = [
        state.chains.parryCount > 0 ? `弹反 ${state.chains.parryCount}` : "",
        state.chains.dodgeCount > 0 ? `闪避 ${state.chains.dodgeCount}` : "",
        state.chains.label,
        effectText,
      ].filter((line) => line.length > 0);
      this.chainText.setText(chainParts.join("  ·  "));
      this.chainText.setStyle({ color: warning ? "#ffb08a" : state.chains.specialActive ? "#f3dfab" : "#e9dfc9" });
    }
    this.chainIcon.setAlpha(state.chains.specialActive ? 1 : 0.92);

    const ultimateActive = state.ultimate.active;
    this.ultimateBg.setVisible(ultimateActive);
    this.ultimateBarBack.setVisible(ultimateActive);
    this.ultimateBar.setVisible(ultimateActive);
    this.ultimateIconText.setVisible(ultimateActive);
    this.ultimateText.setVisible(ultimateActive);
    if (ultimateActive) {
      const barRatio =
        state.ultimate.cooldownRemainingMs > 0 ? 1 - state.ultimate.cooldownRatio : state.ultimate.chargeRatio;
      this.ultimateBar.width = 178 * Phaser.Math.Clamp(barRatio, 0, 1);
      this.ultimateBar.setFillStyle(
        state.ultimate.ready ? 0xf3dfab : state.ultimate.cooldownRemainingMs > 0 ? 0x776b5a : 0xd8bd83,
      );
      this.ultimateIconText.setText(state.ultimate.iconLabel);
      const status =
        state.ultimate.cooldownRemainingMs > 0
          ? `调息 ${formatCooldownHudSeconds(state.ultimate.cooldownRemainingMs)}`
          : state.ultimate.ready
            ? `${state.ultimate.keyLabel} 可释放`
            : state.ultimate.chargeText;
      this.ultimateText.setText(`${state.ultimate.label}  ${status}\n${formatCompactHudText(state.ultimate.hint, 18)}`);
    }

    const showTransition = state.nightlordMechanic.transitionTitle.length > 0;
    const showMechanic = state.nightlordMechanic.label.length > 0 && state.isNightlord && !showTransition;
    this.nightlordMechanicText.setVisible(showMechanic);
    this.nightlordMechanicText.setText(formatCompactHudText(state.nightlordMechanic.label, 28));

    this.transitionTitleText.setVisible(showTransition);
    this.transitionSubtitleText.setVisible(showTransition);
    this.transitionDetailText.setVisible(showTransition);
    if (showTransition) {
      this.transitionTitleText.setText(state.nightlordMechanic.transitionTitle);
      this.transitionSubtitleText.setText(state.nightlordMechanic.transitionSubtitle);
      this.transitionDetailText.setText(this.createNightlordTransitionDetail(state));
      const pulse = 0.82 + Math.sin(this.time.now * 0.008) * 0.18;
      this.transitionTitleText.setAlpha(pulse);
      this.transitionSubtitleText.setAlpha(Math.min(1, pulse + 0.08));
      this.transitionDetailText.setAlpha(Math.min(0.96, pulse + 0.02));
    }

    const showOpeningHook = state.retention.openingHook.active && !showTransition;
    this.openingHookText.setVisible(showOpeningHook);
    if (showOpeningHook) {
      const openingLines = this.shouldUseCompactRuntimeInfo()
        ? [
            `${state.retention.openingHook.title}  ${state.retention.openingHook.countdown}`,
            state.retention.openingHook.objective,
            state.retention.openingHook.nextStep,
          ]
        : [
            `${state.retention.openingHook.title}  ${state.retention.openingHook.countdown}`,
            state.retention.openingHook.objective,
            state.retention.openingHook.payoff,
            state.retention.openingHook.nextStep,
          ];
      this.openingHookText.setText(openingLines.filter((line) => line.length > 0).join("\n"));
    }

    const showRecap = Boolean(state.runRecap && state.runScore);
    this.recapPanelBg.setVisible(showRecap);
    this.recapGradeIcon.setVisible(showRecap);
    this.recapText.setVisible(showRecap);
    if (showRecap && state.runRecap && state.runScore) {
      const grade = state.runScore.overall.grade;
      this.recapGradeIcon.setTexture(
        grade === "S"
          ? TaskImages.GradeS.key
          : grade === "A"
            ? TaskImages.GradeA.key
            : grade === "B"
              ? TaskImages.GradeB.key
              : TaskImages.GradeC.key,
      );
      this.recapGradeIcon.setScale(1);
      this.recapText.setText(this.createRunRecapPanelText(state));
    } else {
      this.recapPanelBg.setVisible(false);
      this.recapGradeIcon.setVisible(false);
    }
  }

  private createRunRecapPanelText(state: HudState): string {
    const recap = state.runRecap;
    const score = state.runScore;
    if (!recap || !score) return "";

    const insightLine = this.formatRecapList(recap.insightLabels, "暂无顿悟", 4);
    const buildFantasyLine = this.formatRecapList(recap.buildFantasyLabels, "未定型", 4);
    const triggerLine = this.formatRecapList(recap.triggerLabels, "无触发词条", 3);
    const hybridLine = this.formatRecapList(recap.hybridLabels, "未成型", 3);
    const echoLine = this.formatRecapList(recap.routeEchoes, "暂无路线回声", 3);
    const digest = state.asyncSocial.historyDigest;
    const relicLine =
      recap.earnedRelics.length > 0
        ? `局外收获: ${recap.relicProgress || "残页已结算"} · ${this.formatRecapList(recap.earnedRelics, "无信物", 3)}`
        : `局外收获: ${recap.relicProgress || "暂无新增"}`;
    const weekly = state.asyncSocial.weeklyStatusLine;
    const coopLines = state.coopSummary.slice(0, 2).map((line) => this.trimRecapLine(line, 58));

    return [
      `${recap.title}  ${score.overall.grade} ${score.overall.score}  ${recap.gradeTitle}`,
      `评分: 输出${score.offense.grade} 生存${score.survival.grade} 机动${score.mobility.grade} 构筑${score.build.grade}`,
      `身份: ${recap.sectLabel} · ${recap.sectRole} · ${recap.weaponLabel} · 绝学 ${recap.ultimateLabel}`,
      `构筑: ${recap.buildName} · 打法 ${buildFantasyLine} · 顿悟 ${insightLine}`,
      `成型: ${recap.buildIdentityLine} · ${this.trimRecapLine(recap.buildIdentityBehaviorLine, 56)}`,
      `压力: ${this.trimRecapLine(recap.buildIdentityPressureLine, 56)} · ${this.trimRecapLine(recap.buildIdentityNextDecisionLine, 48)}`,
      `触发: ${triggerLine} · 杂交 ${hybridLine}`,
      `路线: ${recap.routeLine || "未记录路线"}`,
      `夜主: ${recap.nightlordLabel} · ${recap.nightlordMechanic}`,
      `记忆: ${this.trimRecapLine(recap.nightlordMemoryLine, 58)}`,
      `破法: ${this.trimRecapLine(recap.nightlordCounterLine, 58)} · 回声 ${echoLine}`,
      ...this.formatRecapHighlights(recap.highlightMoments),
      relicLine,
      recap.deathNarrative ? `败因: ${this.trimRecapLine(recap.deathNarrative, 58)}` : "",
      recap.nextRunSuggestion ? `下一把: ${this.trimRecapLine(recap.nextRunSuggestion, 58)}` : "",
      `长期: ${state.asyncSocial.longTermPursuit.label} · ${state.asyncSocial.longTermPursuit.progress} · ${this.trimRecapLine(state.asyncSocial.longTermPursuit.nextGoal, 48)}`,
      `履历: ${this.trimRecapLine(digest.summaryLine, 48)} · ${this.trimRecapLine(digest.recentRunLine, 54)}`,
      `榜首: ${this.trimRecapLine(digest.rivalryLine, 58)}`,
      weekly,
      ...coopLines,
      "再来一局: 点击画面重新开始",
    ]
      .filter((line) => line.length > 0)
      .join("\n");
  }

  private createNightlordTransitionDetail(state: HudState): string {
    const detail = formatCompactHudText(state.nightlordMechanic.transitionDetail, 34);
    const counter = [state.nightlordCounterplayLabel, state.nightlordPunishLabel]
      .filter((line) => line.length > 0)
      .join(" · ");
    const action = counter || state.nightlordMechanic.label;
    return [detail, action ? `应对 ${formatCompactHudText(action, 28)}` : ""].filter(Boolean).join("\n");
  }

  private formatRecapList(labels: readonly string[], fallback: string, limit: number): string {
    if (labels.length === 0) return fallback;
    const visible = labels.slice(0, limit).join(" / ");
    return labels.length > limit ? `${visible} +${labels.length - limit}` : visible;
  }

  private formatRecapHighlights(moments: RunRecapData["highlightMoments"]): string[] {
    if (moments.length === 0) return ["高光: 暂无"];
    return moments
      .slice(0, 4)
      .map((moment) => `高光: ${moment.icon} ${moment.label} - ${this.trimRecapLine(moment.description, 48)}`);
  }

  private trimRecapLine(text: string, maxChars: number): string {
    const compact = text.replace(/\s+/g, " ").trim();
    return compact.length > maxChars ? `${compact.slice(0, maxChars)}...` : compact;
  }

  private playSkillSealBreakAt(slot: number) {
    const anchor = this.skillSealIcons[slot];
    if (!anchor) return;
    const bell = this.add
      .sprite(anchor.x, anchor.y, TaskSpritesheets.SkillSealBell.key, 0)
      .setOrigin(0.5)
      .setDepth(225)
      .setScale(1.1)
      .setBlendMode(Phaser.BlendModes.ADD);
    if (this.anims.exists(TaskSpritesheets.SkillSealBell.animationKey)) {
      bell.play(TaskSpritesheets.SkillSealBell.animationKey);
    }
    this.tweens.add({
      targets: bell,
      y: bell.y - 18,
      alpha: 0,
      duration: 420,
      delay: 90,
      onComplete: () => bell.destroy(),
    });
  }

  private drawItemTimerDial(slot: number, ratioValue: number, color: number, active: boolean) {
    const dial = this.itemTimerDials[slot];
    const ratio = Phaser.Math.Clamp(ratioValue, 0, 1);
    const radius = ItemSlotSize / 2 - 4;
    const cx = ItemSlotSize / 2;
    const cy = ItemSlotSize / 2;
    const startAngle = -Math.PI / 2;
    const progressAngle = startAngle - (1 - ratio) * Math.PI * 2;

    dial.clear().setVisible(true);
    dial.fillStyle(0x050403, active ? 0.24 : 0.66);
    if (ratio >= 0.995) {
      dial.fillCircle(cx, cy, radius);
    } else {
      dial.beginPath();
      dial.moveTo(cx, cy);
      dial.arc(cx, cy, radius, progressAngle, startAngle, true);
      dial.lineTo(cx, cy);
      dial.closePath();
      dial.fillPath();
    }

    const handX = cx + Math.cos(progressAngle) * radius;
    const handY = cy + Math.sin(progressAngle) * radius;
    dial.lineStyle(active ? 3 : 2, color, active ? 0.88 : 0.74);
    dial.lineBetween(cx, cy, handX, handY);
    dial.lineStyle(active ? 2 : 1, color, active ? 0.5 : 0.28);
    dial.strokeCircle(cx, cy, radius);
  }

  private clearItemTimerDial(slot: number) {
    this.itemTimerDials[slot].clear().setVisible(false);
    this.itemTimerTexts[slot].setVisible(false);
  }

  private updateOnboardingPanel(state: HudState["onboarding"], runtimeVisible: boolean) {
    const visible = runtimeVisible && state.active;
    this.onboardingText.setVisible(visible);
    this.onboardingSkipText.setVisible(visible);
    if (!visible) return;

    this.onboardingText.setText(
      [`入门 ${state.progressLabel} · ${state.title}`, state.detail, "不影响操作，可随时跳过。"].join("\n"),
    );
    this.onboardingSkipText.setText(state.skipLabel || "跳过");
  }

  private updateTuningText(state: HudState["runTuning"]) {
    if (
      !import.meta.env.DEV ||
      !isExplicitDebugMode() ||
      this.tuningPanelVisible ||
      this.multiplayerText.visible ||
      state.sampleCount <= 0 ||
      this.scale.width < 600
    ) {
      this.tuningText.setVisible(false);
      return;
    }

    const clearRate = state.clearRate === null ? "--" : `${Math.round(state.clearRate * 100)}%`;
    const recommendation = state.recommendations[0] ?? "";
    const action = state.actions[0];
    const change = action?.suggestedChanges[0];
    const fallbackPath = action?.balancePaths[0] ?? "";
    const changeText = change
      ? `旋钮 ${change.path} ${formatNumber(change.currentValue)} -> ${formatNumber(change.suggestedValue)}`
      : fallbackPath
        ? `旋钮 ${fallbackPath}`
        : "";
    this.tuningText
      .setVisible(true)
      .setText(
        [
          `调参样本 ${state.sampleCount}  通关 ${clearRate}`,
          `局长 ${formatDuration(state.averageElapsedMs)}  节点 ${formatDuration(state.averageRouteDurationMs)}  夜主 ${formatDuration(state.averageNightlordDurationMs)}`,
          recommendation,
          changeText,
        ]
          .filter(Boolean)
          .join("\n"),
      );
  }

  private updateSimulationText(state: HudState["simulation"]) {
    if (
      !state.active ||
      state.totalCount <= 0 ||
      !this.shouldShowRuntimeNavigationText() ||
      (this.shouldUseCompactRuntimeInfo() && this.routeChoiceText.visible)
    ) {
      this.simulationText.setVisible(false);
      return;
    }

    this.simulationText.setVisible(true);
    this.simulationText.setText(
      [
        `局势 ${state.aliveCount}/${state.totalCount} 存活 · 盟${state.alliedAliveCount} / 敌${state.rivalAliveCount}`,
        `交战 ${formatMeters(state.averageDistanceToNextFight)} · 目标 ${formatMeters(state.averageDistanceToObjective)}`,
        `据点 争${state.contestedPoiCount} / 敌${state.rivalControlledPoiCount} / 我${state.allyControlledPoiCount}${state.circlePressureDeaths > 0 ? ` · 圈杀 ${state.circlePressureDeaths}` : ""}`,
      ].join("\n"),
    );
  }

  private updateMultiplayerText(state: HudState["multiplayer"]) {
    if (!state.active) {
      this.multiplayerText.setVisible(false);
      return;
    }

    if (state.matchStatus === "waiting") {
      this.multiplayerText.setVisible(false);
      return;
    }

    const status = formatNetworkStatusLabel(state.status);
    const mode = state.playtestMode ? "组队远征" : "联机";
    const lifecycle = state.matchStatus ? ` ${formatMatchStatusLabel(state.matchStatus)}` : "";
    const match = state.matchId ? `${state.matchId} #${state.tick ?? "--"}${lifecycle}` : "等待同步快照";
    const zone = state.safeZonePhase
      ? `${formatNetworkPhaseLabel(state.safeZonePhase)} 半径${Math.round(state.safeZoneRadius ?? 0)}`
      : "安全区 --";
    const ping = state.lastPongLatencyMs === null ? "" : ` 延迟 ${Math.round(state.lastPongLatencyMs)}ms`;
    const networkReport = state.networkReport.visible ? formatNetworkReportLine(state.networkReport) : "";
    const inventory =
      state.localInventory.length > 0
        ? `背包 ${state.localInventory.map((item) => `${item.label}x${item.count}`).join(" ")}`
        : "背包 --";
    const resources = state.localResources
      ? `资源 气血 ${Math.round(state.localResources.health)}/${Math.round(state.localResources.maxHealth)} 内力 ${Math.round(
          state.localResources.qi,
        )}/${Math.round(state.localResources.maxQi)} 架势 ${Math.round(state.localResources.poise)}/${Math.round(
          state.localResources.maxPoise,
        )}${state.localResources.activeBuffs.length > 0 ? ` 增益 ${state.localResources.activeBuffs.join("/")}` : ""}`
      : "";
    const reject =
      state.lastAttackRejectReason && state.lastRejectedAttackSequence !== null
        ? ` 拒绝 #${state.lastRejectedAttackSequence} ${state.lastAttackRejectReason}${
            state.lastAttackRejectCooldownUntilMs !== null
              ? ` 冷却 ${Math.max(0, Math.round((state.lastAttackRejectCooldownUntilMs - (state.serverTimeMs ?? 0)) / 100) / 10)}秒`
              : ""
          }`
        : "";
    const showSequenceDiagnostics = state.lastError !== null || state.lastAttackRejectReason !== null;
    const prediction =
      state.playtestMode && state.status === "joined" && showSequenceDiagnostics
        ? `输入 ${state.lastProcessedInputSequence}/${state.lastSentInputSequence} 待处理 ${state.pendingInputCount} 校正 ${
            state.correctionCount
          } 攻击 ${state.lastProcessedAttackSequence}/${state.lastSentAttackSequence} 待处理 ${
            state.pendingAttackCount
          }${reject} 拾取 ${
            state.lastProcessedLootSequence
          }/${state.lastSentLootSequence} 道具 ${state.lastProcessedItemSequence}/${
            state.lastSentItemSequence
          } 救援 ${state.lastProcessedReviveSequence}/${state.lastSentReviveSequence} 奖励 ${
            state.lastProcessedRewardSequence
          }/${state.lastSentRewardSequence} 误差 ${formatMeters(
            state.lastPredictionErrorDistance,
          )} ${formatCorrectionModeLabel(state.lastCorrectionMode)} 阈值 ${Math.round(state.effectiveCorrectionThreshold)}`
        : "";
    const teammateLines = state.teammates
      .slice(0, 2)
      .map((teammate) => `队友 ${formatMultiplayerTeammateLine(teammate)}`);
    const revivePressure =
      state.revivePressure.downedCount > 0 ? `救援 ${formatRevivePressureLine(state.revivePressure)}` : "";
    const coopScaling =
      state.nightlordCoopScaling.extraPlayers > 0
        ? `夜主协作 血量x${state.nightlordCoopScaling.bossHealthMultiplier.toFixed(2)} 架势x${state.nightlordCoopScaling.bossPoiseMultiplier.toFixed(2)}`
        : "";
    const rewardLines = formatTeamRewardLines(state.teamReward);
    const detail = state.lastError ?? state.lastEvent ?? "";
    this.multiplayerText
      .setVisible(true)
      .setText(
        [
          `${mode} ${status}${ping}`,
          `${state.playerId ?? "未入队"}  ${match}`,
          networkReport,
          `玩家 ${state.aliveCount}/${state.playerCount} 准备 ${state.readyCount}${
            state.localReady ? " 你已准备" : ""
          }  ${zone}`,
          ...teammateLines,
          revivePressure,
          coopScaling,
          `据点 已占 ${state.claimedPoiCount} 争夺 ${state.contestedPoiCount}`,
          ...rewardLines,
          resources,
          inventory,
          prediction,
          state.lastError ? "" : detail,
        ]
          .filter(Boolean)
          .join("\n"),
      );
  }

  private updateMultiplayerRewardPanel(state: HudState["multiplayer"]) {
    if (!this.multiplayerRewardPanel || !this.multiplayerRewardTitle || !this.multiplayerRewardHint) return;

    const offer = state.active ? state.pendingRewardOffer : null;
    this.multiplayerRewardPanel.setVisible(offer !== null);
    if (!offer) {
      for (const card of this.multiplayerRewardCards) {
        card.container.setVisible(false);
        card.offerId = null;
        card.optionId = null;
      }
      this.clearMultiplayerRewardReplacementButtons();
      this.multiplayerRewardReplacementOfferId = null;
      this.multiplayerRewardReplacementOptionId = null;
      return;
    }

    this.hideSkillTooltip();
    this.hideItemTooltip();
    this.hideTreasureTooltip();
    if (this.multiplayerRewardReplacementOfferId === offer.id) {
      this.layoutMultiplayerRewardPanel(this.scale.width, this.scale.height);
      return;
    }

    this.clearMultiplayerRewardReplacementButtons();
    this.multiplayerRewardReplacementOfferId = null;
    this.multiplayerRewardReplacementOptionId = null;
    this.multiplayerRewardTitle.setText(this.formatRewardOfferTitle(offer));
    this.multiplayerRewardHint.setText(this.formatRewardOfferHint(offer));
    for (let i = 0; i < this.multiplayerRewardCards.length; i++) {
      const card = this.multiplayerRewardCards[i];
      const option = offer.options[i];
      const visible = option !== undefined;
      card.container.setVisible(visible);
      card.offerId = visible ? offer.id : null;
      card.optionId = visible ? option.id : null;
      if (!option) continue;

      card.badge.setText(this.formatRewardCardBadge(option));
      card.badge.setStyle({ color: this.getRewardCardBadgeColor(option) });
      card.title.setText(this.formatRewardCardTitle(option));
      card.title.setStyle({ fontSize: option.label.length > 4 ? "17px" : "20px" });
      card.description.setText(this.formatRewardCardDescription(option));
      card.body.setText(this.formatRewardCardBody(option));
    }

    this.layoutMultiplayerRewardPanel(this.scale.width, this.scale.height);
  }

  private formatRewardOfferTitle(offer: NonNullable<HudState["multiplayer"]["pendingRewardOffer"]>): string {
    switch (offer.kind) {
      case "skill":
        return "选择秘籍";
      case "insight":
        return "选择顿悟";
      case "treasure":
        return "选择宝物";
    }
  }

  private formatRewardOfferHint(offer: NonNullable<HudState["multiplayer"]["pendingRewardOffer"]>): string {
    if (offer.kind === "skill") {
      const randomSkillCount = this.latestHudState?.skills.slice(3).filter(Boolean).length ?? 0;
      const hasNewSkill = offer.options.some((option) => option.kind === "newSkill");
      if (hasNewSkill) {
        return randomSkillCount >= 3
          ? `随机格 ${randomSkillCount}/3：新秘籍需要替换旧秘籍 · ${offer.label}`
          : `随机格 ${randomSkillCount}/3：新秘籍会直接填入后三格 · ${offer.label}`;
      }
    }
    if (
      offer.kind === "treasure" &&
      offer.options.some((option) => option.kind === "runTreasure" && option.replacementRequired)
    ) {
      return `宝物格已满：选择后由服务器结算替换或转化 · ${offer.label}`;
    }
    return `${this.formatRewardOfferKind(offer.kind)} · ${offer.label} · 服务器权威结算`;
  }

  private formatRewardOfferKind(kind: NonNullable<HudState["multiplayer"]["pendingRewardOffer"]>["kind"]): string {
    switch (kind) {
      case "skill":
        return "秘籍";
      case "insight":
        return "顿悟";
      case "treasure":
        return "宝物";
    }
  }

  private formatRewardCardBadge(
    option: NonNullable<HudState["multiplayer"]["pendingRewardOffer"]>["options"][number],
  ): string {
    switch (option.kind) {
      case "newSkill":
        return wrapMultiplayerRewardCardText(`${option.categoryLabel} · 新秘籍`, 9, 2);
      case "upgradeSkill":
        return wrapMultiplayerRewardCardText(`${option.categoryLabel} · 已有秘籍升级`, 9, 2);
      case "skillStat":
        return wrapMultiplayerRewardCardText(`${option.categoryLabel} · 转为属性`, 9, 2);
      case "martialInsight":
        return wrapMultiplayerRewardCardText(option.rarity, 9, 2);
      case "runTreasure":
        return wrapMultiplayerRewardCardText(
          `${option.rarity} · 宝物${option.replacementRequired ? " · 满格" : ""}`,
          9,
          2,
        );
    }
  }

  private formatRewardCardTitle(
    option: NonNullable<HudState["multiplayer"]["pendingRewardOffer"]>["options"][number],
  ): string {
    return wrapMultiplayerRewardCardText(option.label, 5, 2);
  }

  private formatRewardCardDescription(
    option: NonNullable<HudState["multiplayer"]["pendingRewardOffer"]>["options"][number],
  ): string {
    switch (option.kind) {
      case "newSkill":
      case "upgradeSkill":
        return wrapMultiplayerRewardCardText(option.description, 11, 2);
      case "skillStat":
        return wrapMultiplayerRewardCardText(option.description, 11, 2);
      case "martialInsight":
        return wrapMultiplayerRewardCardText(option.description, 11, 2);
      case "runTreasure":
        return wrapMultiplayerRewardCardText(option.description, 11, 2);
    }
  }

  private formatRewardCardBody(
    option: NonNullable<HudState["multiplayer"]["pendingRewardOffer"]>["options"][number],
  ): string {
    switch (option.kind) {
      case "newSkill":
        return wrapMultiplayerRewardCardText(option.recommendation || `新招式 · ${option.categoryLabel}`, 12, 4);
      case "upgradeSkill":
        return wrapMultiplayerRewardCardText(option.recommendation || `升到 +${option.nextLevel}`, 12, 4);
      case "skillStat":
        return wrapMultiplayerRewardCardText(option.recommendation || "", 12, 4);
      case "martialInsight":
        return wrapMultiplayerRewardCardText(option.rarity ? `稀有度: ${option.rarity}` : "", 12, 4);
      case "runTreasure": {
        const lines: string[] = [];
        if (option.effectLabel) lines.push(option.effectLabel);
        if (option.replacementRequired) lines.push("宝物格已满，选择后将自动转化或替换");
        return wrapMultiplayerRewardCardText(lines.join("\n"), 12, 4);
      }
    }
  }

  private getRewardCardBadgeColor(
    option: NonNullable<HudState["multiplayer"]["pendingRewardOffer"]>["options"][number],
  ): string {
    switch (option.kind) {
      case "newSkill":
      case "upgradeSkill":
      case "skillStat":
        return this.getSkillRewardCategoryColor(option.category);
      case "martialInsight":
        return "#d8a4d6";
      case "runTreasure":
        return option.replacementRequired ? "#f3dfab" : "#d8bd83";
    }
  }

  private getSkillRewardCategoryColor(category: string): string {
    switch (category) {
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
      default:
        return "#d8bd83";
    }
  }

  private updateMultiplayerLobbyPanel(state: HudState["multiplayerLobby"]) {
    if (
      !this.multiplayerLobbyPanel ||
      !this.multiplayerLobbyStatus ||
      !this.multiplayerLobbyRefresh ||
      !this.multiplayerLobbyCreate ||
      !this.multiplayerLobbyReady ||
      !this.multiplayerLobbyStart
    ) {
      return;
    }

    if (!state.active) {
      this.multiplayerLobbyReadyEnabled = false;
      this.multiplayerLobbyStartEnabled = false;
      this.multiplayerLobbyPanel.setVisible(false);
      return;
    }

    this.multiplayerLobbyTitle?.setText("组队远征");
    const currentRoom = state.currentRoomId ? this.formatLobbyRoomId(state.currentRoomId, 18) : "--";
    const age =
      state.lastUpdatedAtMs === null
        ? ""
        : `${Math.max(0, Math.round((Date.now() - state.lastUpdatedAtMs) / 1000))}秒前更新`;
    const busy = state.creating ? "创建房间中" : state.loading ? "同步房间中" : "";
    const currentSummary = state.rooms.find(
      (room) => room.roomId === state.currentRoomId || room.url === state.currentRoomUrl,
    );
    const matchStatus = state.matchStatus ?? currentSummary?.matchStatus ?? null;
    if (matchStatus === "running") {
      this.multiplayerLobbyReadyEnabled = false;
      this.multiplayerLobbyStartEnabled = false;
      this.multiplayerLobbyPanel.setVisible(false);
      return;
    }

    this.multiplayerLobbyPanel.setVisible(true);
    const connectionStatus = this.formatLobbyConnectionStatus(state.connectionStatus, state.joined);
    const matchStatusLabel = this.formatLobbyMatchStatus(matchStatus);
    const readyCount = currentSummary?.readyCount ?? (state.localReady ? 1 : 0);
    const playerCount = currentSummary?.playerCount ?? (state.joined ? 1 : 0);
    const maxPlayers = currentSummary?.maxPlayers ?? 0;
    const hostPlayerId = state.hostPlayerId ?? currentSummary?.hostPlayerId ?? null;
    const hostStatus = hostPlayerId
      ? `队长 ${state.isHost ? "你" : this.formatLobbyRoomId(hostPlayerId, 10)}`
      : state.joined
        ? "等待队长"
        : "未加入";
    const readyStatus =
      currentSummary || state.joined
        ? `队伍 ${playerCount}/${maxPlayers || "?"} · 已准备 ${readyCount}/${Math.max(1, playerCount)}`
        : "选择房间或新建远征";
    const offlineReleaseInMs = currentSummary?.offlinePlayerReleaseInMs ?? null;
    const offlineStatus =
      currentSummary && currentSummary.offlinePlayerCount > 0
        ? `离线席位 ${currentSummary.offlinePlayerCount}${
            offlineReleaseInMs === null ? "" : ` ${Math.ceil(offlineReleaseInMs / 1000)}秒释放`
          }`
        : "";
    this.multiplayerLobbyStatus.setText(
      [
        `${connectionStatus} · ${currentRoom} · ${matchStatusLabel}`,
        `${readyStatus} · ${hostStatus}`,
        state.error ? `错误 ${state.error}` : offlineStatus || busy || age,
      ]
        .filter(Boolean)
        .join("\n"),
    );
    this.multiplayerLobbyRefresh.setText(state.loading ? "..." : "刷新");
    this.multiplayerLobbyCreate.setText(state.creating ? "..." : "新房");
    const readyEnabled = state.joined && matchStatus === "waiting";
    this.multiplayerLobbyReadyEnabled = readyEnabled;
    this.multiplayerLobbyReady.setText(state.localReady ? "取消准备" : "我已准备").setStyle({
      color: readyEnabled ? (state.localReady ? "#f2e8d2" : "#d8edf0") : "#86a0a4",
      backgroundColor: readyEnabled
        ? state.localReady
          ? "rgba(242, 232, 210, 0.18)"
          : "rgba(123, 199, 214, 0.15)"
        : "rgba(123, 199, 214, 0.08)",
    });
    const startEnabled =
      state.joined &&
      state.isHost &&
      (state.canStart || currentSummary?.canStart === true) &&
      (matchStatus ?? currentSummary?.matchStatus) === "waiting";
    this.multiplayerLobbyStartEnabled = startEnabled;
    this.multiplayerLobbyStart.setText("出发").setStyle({
      color: startEnabled ? "#f2e8d2" : "#86a0a4",
      backgroundColor: startEnabled ? "rgba(242, 232, 210, 0.18)" : "rgba(123, 199, 214, 0.08)",
    });

    const rooms = state.rooms.slice(0, MultiplayerLobbyMaxRooms);
    for (let i = 0; i < this.multiplayerLobbyRoomButtons.length; i++) {
      const button = this.multiplayerLobbyRoomButtons[i];
      const room = rooms[i];
      if (!room) {
        button.roomId = null;
        button.url = null;
        button.joinable = false;
        button.bg.setVisible(i === 0 && !state.loading);
        button.label.setVisible(i === 0 && !state.loading);
        button.bg.setFillStyle(0x18272b, 0.46).setStrokeStyle(1, 0x7bc7d6, 0.1);
        button.label.setStyle({ color: "#7f989d" }).setText(i === 0 ? "暂无房间" : "");
        continue;
      }

      const isCurrent = room.roomId === state.currentRoomId || room.url === state.currentRoomUrl;
      const isSelected = room.roomId === state.selectedRoomId;
      const joinable = room.joinable || isCurrent;
      button.roomId = room.roomId;
      button.url = room.url;
      button.joinable = joinable;
      button.bg
        .setVisible(true)
        .setFillStyle(isCurrent ? 0x254853 : isSelected ? 0x26363d : 0x18272b, isCurrent ? 0.9 : joinable ? 0.78 : 0.46)
        .setStrokeStyle(1, isCurrent ? 0x9ce1ef : 0x7bc7d6, isCurrent ? 0.42 : joinable ? 0.16 : 0.08);
      button.label
        .setVisible(true)
        .setStyle({
          color: !joinable ? "#86a0a4" : room.status === "full" ? "#d9a8a8" : isCurrent ? "#f2e8d2" : "#d8edf0",
        })
        .setText(this.formatLobbyRoomLabel(room, isCurrent, isSelected));
    }
  }

  private formatLobbyRoomLabel(
    room: HudState["multiplayerLobby"]["rooms"][number],
    isCurrent: boolean,
    isSelected: boolean,
  ): string {
    const marker = isCurrent ? "当前" : isSelected ? "选中" : "远征";
    const status = this.formatLobbyRoomStatus(room.status);
    const matchStatus = this.formatLobbyMatchStatus(room.matchStatus ?? "waiting");
    const ready = `准备${room.readyCount ?? 0}/${room.playerCount}`;
    const offline =
      room.offlinePlayerCount > 0
        ? ` 离线${room.offlinePlayerCount}${
            room.offlinePlayerReleaseInMs === null ? "" : `:${Math.ceil(room.offlinePlayerReleaseInMs / 1000)}秒`
          }`
        : "";
    const host = room.hostPlayerId ? ` 队长${this.formatLobbyRoomId(room.hostPlayerId, 6)}` : "";
    const lock = room.joinable || isCurrent ? "" : " 已锁";
    return `${marker} ${this.formatLobbyRoomId(room.roomId, 12)} ${room.playerCount}/${room.maxPlayers} ${ready}${offline}${host} ${status}/${matchStatus}${
      room.canStart ? " 可开" : lock
    }`;
  }

  private formatLobbyRoomId(roomId: string, maxLength: number): string {
    if (roomId.length <= maxLength) return roomId;
    return `${roomId.slice(0, Math.max(1, maxLength - 3))}...`;
  }

  private formatLobbyConnectionStatus(status: string, joined: boolean): string {
    if (joined) return "已加入";
    switch (status) {
      case "connecting":
      case "open":
        return "连接中";
      case "reconnecting":
        return "重连中";
      case "error":
        return "连接错误";
      case "closed":
        return "未连接";
      default:
        return "未启用";
    }
  }

  private formatLobbyMatchStatus(status: HudState["multiplayerLobby"]["matchStatus"]): string {
    switch (status) {
      case "waiting":
        return "待开局";
      case "running":
        return "战斗中";
      case "ended":
        return "已结束";
      default:
        return "未同步";
    }
  }

  private formatLobbyRoomStatus(status: HudState["multiplayerLobby"]["rooms"][number]["status"]): string {
    switch (status) {
      case "empty":
        return "空房";
      case "open":
        return "可加入";
      case "full":
        return "已满";
    }
  }

  private formatMapDensityHudText(density: MapDensityTelemetry): string {
    const cadence = density.targetCadencePassed ? "达标" : "空档";
    const risk = density.emptyStretchRisk === "low" ? "低" : density.emptyStretchRisk === "medium" ? "中" : "高";
    const timer = density.nextTimedSignalMs === null ? "常驻" : `${Math.ceil(density.nextTimedSignalMs / 1000)}s`;
    return `密度 ${density.activeSignalCount}/${density.decisionSignalCount} · ${cadence} · 空档${risk} · ${timer}`;
  }

  private getSafeZonePressureColor(severity: SafeZonePressureSeverity): string {
    switch (severity) {
      case "critical":
        return "#ff6a4a";
      case "outside":
        return "#f0a66a";
      case "edge":
        return "#f3dfab";
      case "safe":
      default:
        return "#e9dfc9";
    }
  }

  private updateMapChoiceText(
    routeState: HudState["routeChoices"],
    rewardState: HudState["rewardChoices"],
    opportunityState: HudState["routeOpportunities"],
    nightlordObjective: HudState["nightlordObjective"],
  ) {
    if (rewardState.active && rewardState.choices.length > 0) {
      const nearest = this.getNearestChoice(rewardState.choices);
      const compact = this.shouldUseCompactRuntimeInfo();
      this.routeChoiceText.setVisible(true);
      this.routeChoiceText.setText(
        [
          nearest ? `最近顿悟: ${nearest.label} ${this.formatChoiceDistance(nearest)}` : rewardState.instruction,
          ...(!compact && rewardState.echoLabel ? [rewardState.echoLabel] : []),
          ...rewardState.choices.map((choice, index) => {
            const marker = choice === nearest ? ">" : " ";
            if (compact) {
              return `${marker}${index + 1}. ${choice.label} ${this.formatChoiceDistance(choice)}`;
            }
            return `${marker}${index + 1}. ${choice.label} ${choice.rewardLabel}/${choice.badgeLabel} @ ${
              choice.anchorLabel
            } ${this.formatChoiceDistance(choice)}`;
          }),
        ].join("\n"),
      );
      return;
    }

    if (opportunityState.active && opportunityState.points.length > 0) {
      const nearest = this.getNearestChoice(opportunityState.points);
      const compact = this.shouldUseCompactRuntimeInfo();
      this.routeChoiceText.setVisible(true);
      this.routeChoiceText.setText(
        [
          nearest ? `最近机会: ${nearest.label} ${this.formatChoiceDistance(nearest)}` : opportunityState.summaryLabel,
          ...(!compact && opportunityState.summaryLabel ? [opportunityState.summaryLabel] : []),
          ...opportunityState.points.map((point, index) => {
            const marker = point === nearest ? ">" : " ";
            const timer = point.expiresInMs === null ? "" : ` ${Math.ceil(point.expiresInMs / 1000)}s`;
            if (compact) {
              return `${marker}${index + 1}. ${point.typeLabel}: ${point.label}${timer} ${this.formatChoiceDistance(
                point,
              )}`;
            }
            return `${marker}${index + 1}. ${point.typeLabel}: ${point.label} ${point.costLabel}${timer} @ ${
              point.detailLabel
            } ${this.formatChoiceDistance(point)}`;
          }),
        ].join("\n"),
      );
      return;
    }

    if (nightlordObjective.active) {
      const compact = this.shouldUseCompactRuntimeInfo();
      this.routeChoiceText.setVisible(true);
      this.routeChoiceText.setText(
        compact
          ? [
              `夜主目标: ${nightlordObjective.label}`,
              `${this.formatChoiceDistance(nightlordObjective)} @ ${nightlordObjective.anchorLabel}`,
            ].join("\n")
          : [
              `夜主目标: ${nightlordObjective.label} ${this.formatChoiceDistance(nightlordObjective)}`,
              `> ${nightlordObjective.anchorLabel} ${nightlordObjective.triggerHint}`,
              ...(nightlordObjective.rewriteSummaryLabel
                ? [`夜封改写: ${nightlordObjective.rewriteSummaryLabel}`]
                : []),
              ...(nightlordObjective.rewriteHighlightLabels.length > 0
                ? [this.formatNightlordRewriteHighlights(nightlordObjective.rewriteHighlightLabels)]
                : []),
              ...nightlordObjective.rewriteLabels.map(
                (label, index) => `${index + 1}. ${this.compactNightlordRewriteLabel(label)}`,
              ),
              ...(nightlordObjective.echoLabel ? [nightlordObjective.echoLabel] : []),
            ].join("\n"),
      );
      return;
    }

    if (!routeState.active || routeState.choices.length === 0) {
      this.routeChoiceText.setVisible(false);
      return;
    }

    const nearest = this.getNearestChoice(routeState.choices);
    const compact = this.shouldUseCompactRuntimeInfo();
    this.routeChoiceText.setVisible(true);
    this.routeChoiceText.setText(
      [
        nearest ? `最近路线: ${nearest.label} ${this.formatChoiceDistance(nearest)}` : routeState.instruction,
        ...routeState.choices.map((choice, index) => {
          const marker = choice === nearest ? ">" : " ";
          if (compact) {
            const biome = choice.biomeLabel ? `${choice.biomeLabel} ` : "";
            const chain = choice.eventChainLabel ? `${choice.eventChainLabel} ` : "";
            return `${marker}${index + 1}. ${choice.label} ${biome}${chain}${choice.compositionLabel} ${this.formatChoiceDistance(
              choice,
            )}`;
          }
          const eliteLine =
            choice.eliteVariantLabels.length > 0 ? ` · elite ${choice.eliteVariantLabels.slice(0, 2).join(", ")}` : "";
          const biomeLine = choice.biomeLabel ? `${choice.biomeLabel} · ` : "";
          const chainLine = choice.eventChainProgressLabel ? `${choice.eventChainProgressLabel} · ` : "";
          return `${marker}${index + 1}. ${choice.label} ${choice.riskLabel}/${choice.rewardLabel} ${
            choice.summaryLabel
          } · ${biomeLine}${chainLine}${choice.compositionLabel}/${choice.familyPreviewLabel}${eliteLine} · ${
            choice.counterplayLabel
          } · ${choice.buildDirectionLabel} @ ${choice.anchorLabel} ${this.formatChoiceDistance(choice)}`;
        }),
      ].join("\n"),
    );
  }

  private formatNightlordRewriteHighlights(labels: readonly string[]): string {
    return labels.map((label) => `【${label}】`).join(" ");
  }

  private compactNightlordRewriteLabel(label: string): string {
    const [routeLabel, effectText = ""] = label.split(": ");
    const modifierLabel = effectText.split("（")[0] || effectText;
    return modifierLabel ? `${routeLabel}: ${modifierLabel}` : label;
  }

  private getNearestChoice<TChoice extends { distance: number }>(choices: TChoice[]): TChoice | null {
    return choices.reduce<TChoice | null>(
      (best, choice) => (!best || choice.distance < best.distance ? choice : best),
      null,
    );
  }

  private formatChoiceDistance(choice: {
    distance: number;
    direction: string;
    inRange: boolean;
    reachable?: boolean;
  }): string {
    if (choice.inRange) return "可进入";
    const reachable = "reachable" in choice ? choice.reachable !== false : true;
    return `${Math.round(choice.distance)}m ${choice.direction}${reachable ? "" : " 受阻"}`;
  }

  private layoutRuntimeInfoStack() {
    this.buildIdentityText.setPosition(LeftHudX, RuntimeInfoStartY);
    this.safeZoneText.setPosition(LeftHudX, this.getTextBottomY(this.buildIdentityText) + RuntimeInfoGap);

    let y = this.getTextBottomY(this.safeZoneText) + RuntimeInfoGap;
    this.pursuitText.setPosition(LeftHudX, y);
    y = this.getTextBottomY(this.pursuitText) + RuntimeInfoGap;
    const blocks = [this.simulationText, this.routeChoiceText, this.mapPingText];
    for (const block of blocks) {
      if (!block.visible) continue;
      block.setPosition(LeftHudX, y);
      y = this.getTextBottomY(block) + RuntimeInfoGap;
    }
  }

  private getTextBottomY(text: Phaser.GameObjects.Text): number {
    const block = text as HudTextBlock;
    const height = block.displayHeight ?? block.height ?? 0;
    return text.y + (Number.isFinite(height) ? Math.max(0, height) : 0);
  }

  private shouldUseCompactRuntimeInfo(): boolean {
    return this.scale.height < 780 || this.scale.width < 1180;
  }

  private shouldShowRuntimeNavigationText(): boolean {
    const state = this.latestHudState;
    if (!state?.sectChosen) return false;
    return (
      state.enemies > 0 ||
      state.isNightlord ||
      state.routeChoices.active ||
      state.rewardChoices.active ||
      state.routeOpportunities.active ||
      state.nightlordObjective.active ||
      state.bossHealth > 0
    );
  }

  private shouldUseCompactBottomHud(): boolean {
    const slotCount = 6;
    const skillBarWidth = (slotCount - 1) * SkillSlotStep + SkillSlotSize;
    const itemBarWidth = (slotCount - 1) * ItemSlotStep + ItemSlotSize;
    return this.scale.width < skillBarWidth + itemBarWidth + 96;
  }

  private setRuntimeHudVisibility(visible: boolean) {
    for (const object of this.resourceHudObjects) object.setVisible(visible);
    this.messageText.setVisible(visible);
    this.waveText.setVisible(visible);
    this.buffText.setVisible(visible);
    this.weaponText.setVisible(visible);
    this.buildIdentityText.setVisible(visible);
    this.safeZoneText.setVisible(visible);
    this.pursuitText.setVisible(visible);
    this.simulationText.setVisible(visible);
    this.routeChoiceText.setVisible(visible);
    this.mapPingText.setVisible(visible);
    this.nightlordMechanicText.setVisible(visible);
    this.transitionTitleText.setVisible(visible);
    this.transitionSubtitleText.setVisible(visible);
    this.transitionDetailText.setVisible(visible);
    this.bossBarBg.setVisible(visible);
    this.bossBar.setVisible(visible);
    this.bossNameText.setVisible(visible);
    this.bossHintText.setVisible(visible);
    this.helpText.setVisible(visible && !this.shouldUseCompactBottomHud());
    this.clutchOverlay.setVisible(visible);
    this.chainIcon.setVisible(visible);
    this.chainText.setVisible(visible);
    this.ultimateBg.setVisible(visible);
    this.ultimateBarBack.setVisible(visible);
    this.ultimateBar.setVisible(visible);
    this.ultimateIconText.setVisible(visible);
    this.ultimateText.setVisible(visible);

    for (const skillSlot of this.skillSlots) skillSlot.setVisible(visible);
    for (const skillIcon of this.skillIcons) skillIcon.setVisible(visible);
    for (const skillLabel of this.skillLabels) skillLabel.setVisible(visible);
    for (const skillCooldownOverlay of this.skillCooldownOverlays) skillCooldownOverlay.setVisible(visible);
    for (const skillCooldownDial of this.skillCooldownDials) skillCooldownDial.setVisible(visible);
    for (const skillCooldownText of this.skillCooldownTexts) skillCooldownText.setVisible(visible);
    for (const skillQiOverlay of this.skillQiOverlays) skillQiOverlay.setVisible(visible);
    for (const skillKeyLabel of this.skillKeyLabels) skillKeyLabel.setVisible(visible);
    for (const skillSealIcon of this.skillSealIcons) skillSealIcon.setVisible(visible);

    for (const itemSlot of this.itemSlots) itemSlot.setVisible(visible);
    for (const itemIcon of this.itemIcons) itemIcon.setVisible(visible);
    for (const itemLabel of this.itemLabels) itemLabel.setVisible(visible);
    for (const itemCount of this.itemCounts) itemCount.setVisible(visible);
    for (const itemKeyLabel of this.itemKeyLabels) itemKeyLabel.setVisible(visible);
    for (const itemCooldownOverlay of this.itemCooldownOverlays) itemCooldownOverlay.setVisible(visible);
    for (const itemTimerDial of this.itemTimerDials) itemTimerDial.setVisible(visible);
    for (const itemTimerText of this.itemTimerTexts) itemTimerText.setVisible(visible);
  }

  private updateMapPingText(state: HudState["mapPings"]) {
    if (
      !state.active ||
      state.pings.length === 0 ||
      !this.shouldShowRuntimeNavigationText() ||
      (this.shouldUseCompactRuntimeInfo() && this.routeChoiceText.visible)
    ) {
      this.mapPingText.setVisible(false);
      return;
    }

    this.mapPingText.setVisible(true);
    const compact = this.routeChoiceText.visible && this.scale.height < 620;
    const pings = compact ? state.pings.slice(0, CompactMapPingCount) : state.pings;
    const hiddenCount = Math.max(0, state.pings.length - pings.length);
    this.mapPingText.setText(
      [
        "地图线索",
        ...pings.map((ping) => {
          const status = ping.status ? ` ${this.formatMapPingStatus(ping.status)}` : "";
          return `${this.getMapPingKindLabel(ping.kind)} ${ping.label} ${Math.round(ping.distance)}m ${ping.direction}${status}`;
        }),
        ...(hiddenCount > 0 ? [`+${hiddenCount} 处线索`] : []),
      ].join("\n"),
    );
  }

  private getMapPingKindLabel(kind: HudState["mapPings"]["pings"][number]["kind"]): string {
    switch (kind) {
      case "safeZone":
        return "圈";
      case "boss":
        return "主";
      case "route":
        return "路";
      case "reward":
        return "赏";
      case "opportunity":
        return "机";
      default:
        return "点";
    }
  }

  private formatMapPingStatus(status: string): string {
    const normalized = status.trim();
    if (!normalized) return "";
    const lower = normalized.toLowerCase();
    if (lower === "inside") return "圈内";
    if (lower === "open") return "可进";
    if (lower === "blocked") return "受阻";
    return normalized
      .replace(/\bOPEN\b/g, "可进")
      .replace(/\binside\b/gi, "圈内")
      .replace(/\boutside\b/gi, "圈外")
      .replace(/\bcritical\b/gi, "危急")
      .replace(/\bedge\b/gi, "圈边")
      .replace(/\bcost:\s*/gi, "代价:")
      .replace(/\bambush\b/gi, "伏击")
      .replace(/\bblocked\b/gi, "受阻");
  }

  private createTuningPanel() {
    this.tuningToggleText = this.add
      .text(0, 0, "调参", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "13px",
        color: "#e9dfc9",
        backgroundColor: "rgba(28, 24, 19, 0.45)",
        padding: { x: 8, y: 5 },
      })
      .setOrigin(1, 0)
      .setDepth(230)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        this.tuningPanelVisible = !this.tuningPanelVisible;
        if (this.tuningPanelVisible) {
          this.soundAuditionPanelVisible = false;
          this.tuningText.setVisible(false);
        }
        this.updateSoundAuditionPanel();
        this.updateTuningPanel();
      });

    this.tuningPanelBg = this.add
      .rectangle(0, 0, 420, 238, 0x1a1714, 0.92)
      .setOrigin(1, 0)
      .setStrokeStyle(1, 0xe5dcc6, 0.34);
    this.tuningPanelTitle = this.add
      .text(0, 0, "调参快照", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "21px",
        color: "#e5dcc6",
      })
      .setOrigin(0, 0);
    this.tuningPanelBody = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#c7b895",
        wordWrap: { width: 384 },
      })
      .setOrigin(0, 0);
    this.tuningPanelTempoBody = this.add
      .text(0, 0, "", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "11px",
        color: "#a09882",
        wordWrap: { width: 384 },
      })
      .setOrigin(0, 0);
    this.tuningPanelCopy = this.add
      .text(0, 0, "复制快照", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "13px",
        color: "#171512",
        backgroundColor: "#e5dcc6",
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        void this.copyTuningSnapshot();
      });
    this.tuningPanelCompare = this.add
      .text(0, 0, "复制对比", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "13px",
        color: "#171512",
        backgroundColor: "#c7b895",
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        void this.copyTuningComparison();
      });
    this.tuningPanelTempoCopy = this.add
      .text(0, 0, "节奏", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "13px",
        color: "#171512",
        backgroundColor: "#aeb9ad",
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        void this.copyTuningTempoEstimate();
      });
    this.tuningPanelReset = this.add
      .text(0, 0, "重测本组", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "13px",
        color: "#e9dfc9",
        backgroundColor: "rgba(229, 220, 198, 0.12)",
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        this.resetCurrentTuningPreset();
      });
    this.tuningPanelClear = this.add
      .text(0, 0, "清空全部", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "13px",
        color: "#e9dfc9",
        backgroundColor: "rgba(229, 220, 198, 0.12)",
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        this.clearTuningSamples();
      });
    this.tuningPresetButtons = (window.__inkWuxiaTuning?.getBalancePresets() ?? []).map((preset) => {
      const bg = this.add.rectangle(0, 0, 76, 28, 0x2a241f, 0.9).setOrigin(0, 0).setStrokeStyle(1, 0xe5dcc6, 0.28);
      const label = this.add
        .text(0, 0, preset.label, {
          fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
          fontSize: "12px",
          color: "#c7b895",
        })
        .setOrigin(0.5);
      const applyPreset = () => {
        window.__inkWuxiaTuning?.setBalancePreset(preset.id);
        this.updateTuningPresetButtons();
        this.updateTuningPanel();
      };
      bg.setInteractive({ useHandCursor: true }).on("pointerdown", applyPreset);
      label.setInteractive({ useHandCursor: true }).on("pointerdown", applyPreset);
      return { id: preset.id, bg, label };
    });
    this.tuningPressureLabel = this.add
      .text(0, 0, "压力", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#a09882",
      })
      .setOrigin(0, 0.5);
    this.tuningReplayLabel = this.add
      .text(0, 0, "再开", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#a09882",
      })
      .setOrigin(0, 0.5);
    this.tuningFeedbackStatus = this.add
      .text(0, 0, "", {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#c7b895",
      })
      .setOrigin(0, 0.5);
    this.tuningPressureButtons = [
      this.createTuningFeedbackButton("轻", () => this.markTuningFeedback({ pressureFeel: "light" })),
      this.createTuningFeedbackButton("合", () => this.markTuningFeedback({ pressureFeel: "right" })),
      this.createTuningFeedbackButton("重", () => this.markTuningFeedback({ pressureFeel: "heavy" })),
    ];
    this.tuningReplayButtons = [
      this.createTuningFeedbackButton("想再开", () => this.markTuningFeedback({ replayIntent: true })),
      this.createTuningFeedbackButton("不想", () => this.markTuningFeedback({ replayIntent: false })),
    ];

    this.tuningPanel = this.add.container(0, 0, [
      this.tuningPanelBg!,
      this.tuningPanelTitle!,
      this.tuningPanelBody!,
      this.tuningPanelTempoBody!,
      this.tuningPanelCopy!,
      this.tuningPanelCompare!,
      this.tuningPanelTempoCopy!,
      this.tuningPanelReset!,
      this.tuningPanelClear!,
      ...this.tuningPresetButtons.flatMap((button) => [button.bg, button.label]),
      this.tuningPressureLabel,
      this.tuningReplayLabel,
      this.tuningFeedbackStatus,
      ...this.tuningPressureButtons.flatMap((button) => [button.bg, button.label]),
      ...this.tuningReplayButtons.flatMap((button) => [button.bg, button.label]),
    ]);
    this.tuningPanel.setDepth(200).setVisible(false);
  }

  private createTuningFeedbackButton(labelText: string, onClick: () => void): TuningFeedbackButton {
    const bg = this.add.rectangle(0, 0, 52, 26, 0x2a241f, 0.9).setOrigin(0, 0).setStrokeStyle(1, 0xe5dcc6, 0.26);
    const label = this.add
      .text(0, 0, labelText, {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "12px",
        color: "#c7b895",
      })
      .setOrigin(0.5);
    bg.setInteractive({ useHandCursor: true }).on("pointerdown", onClick);
    label.setInteractive({ useHandCursor: true }).on("pointerdown", onClick);
    return { bg, label };
  }

  private layoutTuningPanel() {
    if (
      !this.tuningPanel ||
      !this.tuningPanelBg ||
      !this.tuningPanelTitle ||
      !this.tuningPanelBody ||
      !this.tuningPanelTempoBody ||
      !this.tuningPanelCopy ||
      !this.tuningPanelCompare ||
      !this.tuningPanelTempoCopy ||
      !this.tuningPanelReset ||
      !this.tuningPanelClear ||
      !this.tuningPressureLabel ||
      !this.tuningReplayLabel ||
      !this.tuningFeedbackStatus
    ) {
      return;
    }

    const width = this.scale.width;
    const panelWidth = Math.min(420, Math.max(300, width - 36));
    const panelHeight = 430;
    const x = width - 18;
    const y = this.audioPanelOpen ? 184 : 52;

    this.tuningPanel.setPosition(x, y);
    this.tuningPanelBg.width = panelWidth;
    this.tuningPanelBg.height = panelHeight;
    this.tuningPanelTitle.setPosition(-panelWidth + 18, 16);
    this.tuningPresetButtons.forEach((button, index) => {
      const bx = -panelWidth + 18 + index * 84;
      const by = 50;
      button.bg.setPosition(bx, by);
      button.label.setPosition(bx + 38, by + 14);
    });
    this.tuningPanelBody.setPosition(-panelWidth + 18, 88);
    this.tuningPanelBody.setWordWrapWidth(panelWidth - 36);
    this.tuningPanelTempoBody.setPosition(-panelWidth + 18, 194);
    this.tuningPanelTempoBody.setWordWrapWidth(panelWidth - 36);
    const pressureY = panelHeight - 116;
    const replayY = panelHeight - 84;
    this.tuningPressureLabel.setPosition(-panelWidth + 18, pressureY + 13);
    this.tuningPressureButtons.forEach((button, index) => {
      const bx = -panelWidth + 58 + index * 58;
      button.bg.setPosition(bx, pressureY);
      button.label.setPosition(bx + 26, pressureY + 13);
    });
    this.tuningReplayLabel.setPosition(-panelWidth + 18, replayY + 13);
    this.tuningReplayButtons.forEach((button, index) => {
      const bx = -panelWidth + 58 + index * 68;
      button.bg.width = index === 0 ? 62 : 52;
      button.bg.setPosition(bx, replayY);
      button.label.setPosition(bx + button.bg.width / 2, replayY + 13);
    });
    this.tuningFeedbackStatus.setPosition(-panelWidth + 208, replayY + 13);
    this.tuningPanelCopy.setPosition(-panelWidth + 18, panelHeight - 44);
    this.tuningPanelCompare.setPosition(-panelWidth + 96, panelHeight - 44);
    this.tuningPanelTempoCopy.setPosition(-panelWidth + 174, panelHeight - 44);
    this.tuningPanelReset.setPosition(-panelWidth + 238, panelHeight - 44);
    this.tuningPanelClear.setPosition(-panelWidth + 324, panelHeight - 44);
    this.updateTuningPresetButtons();
  }

  private updateTuningPanel() {
    if (!this.tuningPanel || !this.tuningPanelBody || !this.tuningPanelTempoBody || !this.tuningPanelCopy) return;

    const visible = import.meta.env.DEV && isExplicitDebugMode() && this.tuningPanelVisible && this.scale.width >= 520;
    this.tuningPanel.setVisible(visible);
    if (!visible) return;

    const summary = window.__inkWuxiaTuning?.getSummary() ?? "调参快照暂不可用。";
    const progress = window.__inkWuxiaTuning?.getProgressLine() ?? "";
    const playtestStep = window.__inkWuxiaTuning?.getPlaytestStepLine() ?? "";
    const tempo = window.__inkWuxiaTuning?.getTempoPanelSummary() ?? "";
    this.tuningPanelBody.setText([summary, progress, playtestStep].filter(Boolean).join("\n"));
    this.tuningPanelTempoBody.setText(tempo);
    this.updateTuningPresetButtons();
    if (!this.tuningPanelCopyLocked) {
      this.tuningPanelCopy.setText("复制快照");
    }
    if (!this.tuningPanelCompareLocked) {
      this.tuningPanelCompare?.setText("复制对比");
    }
    if (!this.tuningPanelTempoCopyLocked) {
      this.tuningPanelTempoCopy?.setText("节奏");
    }
    if (!this.tuningPanelResetConfirm) {
      this.tuningPanelReset?.setText("重测本组");
    }
    if (!this.tuningPanelClearConfirm) {
      this.tuningPanelClear?.setText("清空全部");
    }
  }

  private updateTuningPresetButtons() {
    const activePresetId = window.__inkWuxiaTuning?.getBalancePreset().id ?? "standard";
    for (const button of this.tuningPresetButtons) {
      const active = button.id === activePresetId;
      button.bg.setFillStyle(active ? 0x3a342f : 0x2a241f, active ? 0.98 : 0.9);
      button.bg.setStrokeStyle(1, active ? 0xe5dcc6 : 0xe5dcc6, active ? 0.75 : 0.28);
      button.label.setAlpha(active ? 1 : 0.78);
    }
  }

  private async copyTuningSnapshot() {
    if (!this.tuningPanelCopy) return;

    try {
      await window.__inkWuxiaTuning?.copySnapshot();
      this.tuningPanelCopyLocked = true;
      this.tuningPanelCopy.setText("已复制");
    } catch {
      this.tuningPanelCopyLocked = true;
      this.tuningPanelCopy.setText("复制失败");
    }
    this.time.delayedCall(900, () => {
      this.tuningPanelCopyLocked = false;
      this.tuningPanelCopy?.setText("复制快照");
    });
  }

  private async copyTuningComparison() {
    if (!this.tuningPanelCompare) return;

    try {
      await window.__inkWuxiaTuning?.copyComparison();
      this.tuningPanelCompareLocked = true;
      this.tuningPanelCompare.setText("已复制");
    } catch {
      this.tuningPanelCompareLocked = true;
      this.tuningPanelCompare.setText("复制失败");
    }
    this.time.delayedCall(900, () => {
      this.tuningPanelCompareLocked = false;
      this.tuningPanelCompare?.setText("复制对比");
    });
  }

  private async copyTuningTempoEstimate() {
    if (!this.tuningPanelTempoCopy) return;

    try {
      await window.__inkWuxiaTuning?.copyTempoEstimate();
      this.tuningPanelTempoCopyLocked = true;
      this.tuningPanelTempoCopy.setText("已复制");
    } catch {
      this.tuningPanelTempoCopyLocked = true;
      this.tuningPanelTempoCopy.setText("复制失败");
    }
    this.time.delayedCall(900, () => {
      this.tuningPanelTempoCopyLocked = false;
      this.tuningPanelTempoCopy?.setText("节奏");
    });
  }

  private markTuningFeedback(feedback: { pressureFeel?: "light" | "right" | "heavy"; replayIntent?: boolean }) {
    window.__inkWuxiaTuning?.markLatestSample(feedback);
    this.tuningFeedbackStatus?.setText("已记录体感");
    this.updateTuningPanel();
    this.time.delayedCall(900, () => {
      this.tuningFeedbackStatus?.setText("");
    });
  }

  private clearTuningSamples() {
    if (!this.tuningPanelClear) return;

    if (!this.tuningPanelClearConfirm) {
      this.tuningPanelClearConfirm = true;
      this.tuningPanelClear.setText("确认清空");
      this.time.delayedCall(1800, () => {
        this.tuningPanelClearConfirm = false;
        this.tuningPanelClear?.setText("清空全部");
      });
      return;
    }

    window.__inkWuxiaTuning?.clearSamples();
    this.tuningPanelClearConfirm = false;
    this.tuningPanelClear.setText("已清空");
    this.updateTuningPanel();
    this.time.delayedCall(900, () => {
      this.tuningPanelClear?.setText("清空全部");
    });
  }

  private resetCurrentTuningPreset() {
    if (!this.tuningPanelReset) return;

    if (!this.tuningPanelResetConfirm) {
      this.tuningPanelResetConfirm = true;
      this.tuningPanelReset.setText("确认重测");
      this.time.delayedCall(1800, () => {
        this.tuningPanelResetConfirm = false;
        this.tuningPanelReset?.setText("重测本组");
      });
      return;
    }

    window.__inkWuxiaTuning?.clearCurrentPresetSamples();
    this.tuningPanelResetConfirm = false;
    this.tuningPanelReset.setText("已重置");
    this.updateTuningPanel();
    this.time.delayedCall(900, () => {
      this.tuningPanelReset?.setText("重测本组");
    });
  }

  private updateSoundAuditionPanel() {
    this.layoutSoundAuditionPanel();
  }

  private playSoundAudition(entry: SoundAuditionEntry) {
    const muted = audio.getSettings().muted;
    audio.play(entry.sound, {
      volume: entry.volume ?? 1,
      pan: entry.pan ?? 0,
      ignoreThrottle: true,
    });
    this.soundAuditionStatus?.setText(muted ? "已静音" : entry.label);

    const buttons = [
      ...this.soundAuditionSkillButtons,
      ...this.soundAuditionReferenceButtons,
      ...this.soundAuditionVoiceButtons,
    ];
    for (const button of buttons) {
      const active = button.sound === entry.sound;
      button.bg.setFillStyle(active ? 0x3a342f : 0x2a241f, active ? 0.98 : 0.9);
      button.bg.setStrokeStyle(1, 0xe5dcc6, active ? 0.74 : 0.26);
      button.text.setAlpha(active ? 1 : 0.82);
    }

    this.time.delayedCall(360, () => {
      for (const button of buttons) {
        button.bg.setFillStyle(0x2a241f, 0.9);
        button.bg.setStrokeStyle(1, 0xe5dcc6, 0.26);
        button.text.setAlpha(1);
      }
    });
  }

  private beginAudioSlide(kind: AudioSliderKind, pointer: Phaser.Input.Pointer) {
    this.activeAudioSlider = kind;
    this.updateAudioSliderFromPointer(kind, pointer);
  }

  private handleAudioPointerMove(pointer: Phaser.Input.Pointer) {
    if (!this.activeAudioSlider) return;
    this.updateAudioSliderFromPointer(this.activeAudioSlider, pointer);
  }

  private handleAudioPointerUp(_pointer: Phaser.Input.Pointer) {
    if (!this.activeAudioSlider) return;
    const kind = this.activeAudioSlider;
    this.activeAudioSlider = null;
    if (kind === "sfx") audio.play("ui-confirm", { volume: 0.45, ignoreThrottle: true });
  }

  private updateAudioSliderFromPointer(kind: AudioSliderKind, pointer: Phaser.Input.Pointer) {
    const slider = this.audioSliders[kind];
    const value = Phaser.Math.Clamp((pointer.x - slider.track.x) / AudioSliderWidth, 0, 1);
    slider.value = value;
    if (kind === "sfx") {
      audio.setSfxVolume(value);
    } else {
      audio.setMusicVolume(value);
    }
    this.updateAudioSliderVisual(slider);
  }

  private updateAudioSliderVisual(slider: AudioSlider) {
    slider.fill.width = Math.max(1, AudioSliderWidth * slider.value);
    slider.knob.setPosition(slider.track.x + AudioSliderWidth * slider.value, slider.track.y);
    slider.valueText.setText(`${Math.round(slider.value * 100)}`);
  }

  private setAudioPanelOpen(open: boolean) {
    this.audioPanelOpen = open;
    for (const object of this.audioPanelObjects) object.setVisible(open);
    this.layout();
  }

  private syncAudioMuteLabels() {
    const settings = audio.getSettings();
    const icon = settings.muted ? "✕" : "♪";
    this.muteBtn.setText(icon);
    this.audioMuteBtn.setText(icon);
  }

  private getAudioSliderObjects(slider: AudioSlider): Array<Phaser.GameObjects.Rectangle | Phaser.GameObjects.Text> {
    return [slider.label, slider.track, slider.fill, slider.knob, slider.valueText, slider.hitArea];
  }

  private inputEvents(): InputEventBridge {
    return this.input as unknown as InputEventBridge;
  }
}

function formatDuration(ms: number | null): string {
  if (ms === null) return "--";
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function formatHudValue(value: number): string {
  return String(Math.ceil(Math.max(0, value)));
}

function getBossStatusHudColor(status: string): string {
  const normalized = status.toUpperCase();
  if (normalized.includes("OPEN") || normalized.includes("COUNTER")) return "#2b6d78";
  if (normalized.includes("BLOOD")) return "#8b1a1a";
  if (normalized.includes("SEALED")) return "#8a6d2e";
  if (normalized.includes("SHADOW")) return "#4f4a8f";
  if (status.includes("破绽") || status.includes("反制")) return "#2b6d78";
  if (status.includes("血")) return "#8b1a1a";
  if (status.includes("封")) return "#8a6d2e";
  if (status.includes("影")) return "#4f4a8f";

  switch (status) {
    case "OPEN":
    case "COUNTERED":
      return "#2b6d78";
    case "BLOOD PRESSURE":
      return "#8b1a1a";
    case "SEALED":
      return "#8a6d2e";
    case "SHADOWED":
    case "SHADOW CHAIN":
      return "#4f4a8f";
    default:
      return "#8b1a1a";
  }
}

function formatBossStatusHudLabel(status: string): string {
  return status
    .replace(/\bSHADOW CHAIN\b/g, "影链")
    .replace(/\bBLOOD PRESSURE\b/g, "血压")
    .replace(/\bCOUNTERED\b/g, "已反制")
    .replace(/\bCOUNTER\b/g, "反制")
    .replace(/\bOPEN\b/g, "破绽")
    .replace(/\bSEALED\b/g, "封脉")
    .replace(/\bSHADOWED\b/g, "影缠");
}

function formatSeconds(ms: number): string {
  const seconds = Math.max(0, ms) / 1000;
  return seconds >= 10 ? `${Math.round(seconds)}秒` : `${Math.round(seconds * 10) / 10}秒`;
}

function formatCooldownHudSeconds(ms: number): string {
  const seconds = Math.max(0.1, ms / 1000);
  if (seconds >= 10) return String(Math.ceil(seconds));
  const rounded = Math.ceil(seconds * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function estimateWrappedTextHeight(text: string): number {
  const lineHeight = 18;
  const approxCharsPerLine = 26;
  const lines = text
    .split("\n")
    .map((line) => Math.max(1, Math.ceil(line.length / approxCharsPerLine)))
    .reduce((sum, lineCount) => sum + lineCount, 0);
  return lines * lineHeight;
}

function wrapMultiplayerRewardCardText(text: string, maxCharsPerLine: number, maxLines: number): string {
  const lines = text
    .split("\n")
    .flatMap((segment) => wrapMultiplayerRewardCardLine(segment, maxCharsPerLine).split("\n"))
    .filter((line) => line.length > 0);
  if (lines.length <= maxLines) return lines.join("\n");

  const visible = lines.slice(0, maxLines);
  visible[maxLines - 1] = compactMultiplayerRewardUiText(lines.slice(maxLines - 1).join(""), maxCharsPerLine);
  return visible.join("\n");
}

function compactMultiplayerRewardUiText(text: string, maxChars: number): string {
  return text.length > maxChars ? `${text.slice(0, Math.max(1, maxChars - 1))}…` : text;
}

function formatCompactHudText(text: string, maxChars: number): string {
  return text.length > maxChars ? `${text.slice(0, Math.max(1, maxChars - 1))}…` : text;
}

function wrapMultiplayerRewardCardLine(text: string, maxCharsPerLine: number): string {
  const normalized = text.trim();
  if (normalized.length <= maxCharsPerLine) return normalized;

  const breakPunctuation = "，。、；；,.;: ";
  const lines: string[] = [];
  let current = "";
  const chars = Array.from(normalized);

  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    const nextChar = chars[i + 1] ?? "";
    current += char;
    const shouldBreak =
      current.length >= maxCharsPerLine && (breakPunctuation.includes(char) || !breakPunctuation.includes(nextChar));
    if (shouldBreak) {
      lines.push(current.trim());
      current = "";
    }
  }

  if (current.trim()) lines.push(current.trim());
  return lines.join("\n");
}

function formatNumber(value: number | null): string {
  if (value === null) return "--";
  return String(Math.round(value * 1000) / 1000);
}

function formatMeters(value: number | null): string {
  if (value === null) return "--m";
  return `${Math.round(value)}m`;
}

function formatNetworkStatusLabel(status: string): string {
  switch (status) {
    case "disabled":
      return "未启用";
    case "connecting":
      return "连接中";
    case "open":
      return "已连接";
    case "joined":
      return "已加入";
    case "reconnecting":
      return "重连中";
    case "closed":
      return "已断开";
    case "error":
      return "连接错误";
    default:
      return status;
  }
}

function formatMultiplayerTeammateLine(teammate: HudState["multiplayer"]["teammates"][number]): string {
  const health = `${Math.round(teammate.health)}/${Math.round(teammate.maxHealth)}`;
  const reward = teammate.pendingRewardLabel ? ` ${teammate.pendingRewardLabel}` : "";
  const downedBy = teammate.downedByLabel ? ` ${teammate.downedByLabel}` : "";
  const revive =
    teammate.status === "downed"
      ? teammate.reviveAvailable
        ? "可救援"
        : `${Math.max(1, Math.ceil((teammate.reviveAvailableInMs ?? 0) / 1000))}秒后可救`
      : teammate.statusLabel;
  const window =
    teammate.status === "downed" && teammate.reviveWindowRemainingMs !== null
      ? ` 窗口${Math.max(0, Math.ceil(teammate.reviveWindowRemainingMs / 1000))}秒`
      : "";
  return `${teammate.roleLabel} ${teammate.id} 气血${health} ${teammate.distanceLabel} ${revive}${downedBy}${window}${reward}`;
}

function formatRevivePressureLine(pressure: HudState["multiplayer"]["revivePressure"]): string {
  const window =
    pressure.shortestReviveWindowMs === null
      ? ""
      : ` 窗口${Math.max(0, Math.ceil(pressure.shortestReviveWindowMs / 1000))}秒`;
  const range =
    pressure.localNearestDownedDistance === null
      ? ""
      : ` 距离${Math.round(pressure.localNearestDownedDistance)}/${Math.round(pressure.reviveRadius)}`;
  const hint = pressure.localReviveHint ? ` ${pressure.localReviveHint}` : "";
  return `${formatRevivePressureLevelLabel(pressure.pressureLevel)} ${pressure.readyCount}/${pressure.downedCount}${range}${window}${hint}`;
}

function formatRevivePressureLevelLabel(level: HudState["multiplayer"]["revivePressure"]["pressureLevel"]): string {
  switch (level) {
    case "none":
      return "稳定";
    case "waiting":
      return "待救";
    case "ready":
      return "可救";
    case "urgent":
      return "急救";
    case "critical":
      return "濒危";
  }
}

function formatTeamRewardLines(teamReward: HudState["multiplayer"]["teamReward"]): string[] {
  const lines: string[] = [];
  if (teamReward.summaryLabel) lines.push(`奖励 ${teamReward.summaryLabel}`);
  if (teamReward.replacementDecisionLabel) {
    lines.push(`奖励决策 ${teamReward.replacementDecisionLabel}`);
  } else if (!teamReward.summaryLabel && teamReward.recentClaim) {
    lines.push(
      `奖励同步 ${teamReward.recentClaim.summaryLabel}${
        teamReward.recentClaim.replacementLabel ? ` · ${teamReward.recentClaim.replacementLabel}` : ""
      }`,
    );
  }
  return lines;
}

function formatNetworkReportLine(report: HudState["multiplayer"]["networkReport"]): string {
  const detail = report.detail ? ` · ${report.detail}` : "";
  const action = report.actionLabel ? ` · ${report.actionLabel}` : "";
  return `网络 ${report.label}${detail}${action}`;
}

function formatMatchStatusLabel(status: string): string {
  switch (status) {
    case "waiting":
      return "待开局";
    case "running":
      return "战斗中";
    case "ended":
      return "已结束";
    default:
      return status;
  }
}

function formatNetworkPhaseLabel(phase: string): string {
  switch (phase) {
    case "waiting":
      return "待开局";
    case "shrinking":
      return "收缩";
    case "holding":
      return "稳定";
    case "final":
      return "终圈";
    default:
      return phase;
  }
}

function formatCorrectionModeLabel(mode: string | null): string {
  switch (mode) {
    case "none":
      return "无校正";
    case "smooth":
      return "平滑";
    case "snap":
      return "拉回";
    default:
      return "--";
  }
}

function getKnownSkillId(id: string): SkillId | null {
  return Object.prototype.hasOwnProperty.call(SkillConfigs, id) ? (id as SkillId) : null;
}

function getKnownItemId(id: string): ItemId | null {
  return Object.prototype.hasOwnProperty.call(ItemConfigs, id) ? (id as ItemId) : null;
}

function getKnownRunTreasureId(id: string): RunTreasureId | null {
  return Object.prototype.hasOwnProperty.call(RunTreasureConfigs, id) ? (id as RunTreasureId) : null;
}

function uniqueHudLines(lines: readonly string[]): string[] {
  return [...new Set(lines.filter((line) => line.trim().length > 0))];
}
