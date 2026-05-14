import {
  createSafeZoneState,
  getDistanceFromSafeZoneEdge,
  getSafeZoneDamagePerSecond,
  getSafeZoneSnapshot,
  type SafeZoneConfig,
  type SafeZoneSnapshot,
} from "../game/SafeZone";
import type { PlayerArtVariantId } from "../assets/PlayerArt";
import { selectSpawnRegion, type SpawnRegion } from "../game/SpawnSelection";
import { isAttackGuarded } from "../combat/CombatMath";
import { getEnemyChaseMoveAngle, getEnemyPoiseAfterRegen, type BossPhase } from "../combat/EnemyAI";
import { getMartialInsightStats, MartialInsightConfigs, type MartialInsightId } from "../combat/MartialInsights";
import { getComboDamageBonus, getNextComboCount } from "../combat/PlayerAttack";
import { getActiveDamageMultiplier, getActiveDamageReduction, getActiveMoveSpeed } from "../combat/PlayerEffects";
import { applyPlayerRegeneration } from "../combat/PlayerResources";
import { castSkillState } from "../combat/PlayerSkills";
import { getSkillSynergyRuntime } from "../combat/SkillSynergies";
import {
  EmptySkillRewardOfferHistory,
  EmptySkillRewardStats,
  applySkillStatReward,
  applySectSkillLoadout,
  createInitialSkillBar,
  equipRandomSkill,
  getNextSkillRewardOfferHistory,
  getRandomSkillSlots,
  getSkillRewardMetadata,
  getSkillRewardOptions,
  getSkillStatRewardOption,
  getSkillUpgradeRuntime,
  replaceRandomSkill,
  upgradeSkillLevel,
  type SkillRewardOfferHistory,
  type SkillRewardOption,
  type SkillRewardStats,
  type SkillLevels,
  type SkillStatRewardId,
} from "../combat/SkillLoadout";
import {
  EncounterNodeList,
  EncounterNodes,
  type EncounterNodeId,
  type EncounterRewardKind,
  type EnemySpawn,
} from "../game/EncounterConfig";
import {
  getNightlordBossHealthMultiplierForRoutes,
  getNightlordBossPhase,
  getNightlordBossPhaseRuntime,
  NightlordList,
  type NightlordId,
} from "../game/NightlordConfig";
import {
  getCalamityTierConfig,
  scaleCalamityAttackDelayMs,
  scaleCalamityEnemyVitals,
  type CalamityTierConfig,
} from "../game/CalamityConfig";
import {
  createRunMapMutation,
  getMapMutationExtraSpawns,
  getPoiService,
  getTideEdgeOpportunity,
  getTideEdgeOpportunityRewardEffect,
  type ActiveMapMutation,
  type OpportunityRewardEffect,
} from "../game/WorldOpportunities";
import {
  EnemyConfigs,
  ItemConfigs,
  ItemEffects,
  ItemUseCooldownMs,
  PlayerConfig,
  QiAttack,
  SkillConfigs,
  DefaultItemBar,
  GuardConfig,
  WeaponConfigs,
  type AttackSpec,
  type EnemyKind,
  type ItemId,
  type SkillId,
  type SkillSlot,
  type WeaponKind,
} from "../config/GameConfig";
import { DefaultSectId, getSectBuildConfig, getSectBuildStats, isSectId, type SectId } from "../progression/SectBuilds";
import { RelicConfigs, getCombinedRelicStats, getRelicItemGrants, type RelicId } from "../progression/Relics";
import {
  RunTreasureConfigs,
  MaxRunTreasureSlots,
  addRunTreasureToLoadout,
  getRunTreasureConfig,
  getRunTreasureDistillReward,
  getRunTreasureRarityLabel,
  getRunTreasureResonanceReward,
  getRunTreasureRuntime,
  replaceRunTreasureInLoadout,
  type RunTreasureId,
} from "../progression/RunTreasures";
import {
  clampTileCollisionPointToBounds,
  findNearestTileCollisionWalkablePoint,
  resolveTileCollisionMovement,
  type TileCollisionGrid,
  type TileCollisionPoint,
} from "../game/TileCollision";

export type ServerPlayerStatus = "alive" | "downed" | "spectating";
export type ServerPoiStatus = "open" | "claimed" | "contested";
export type ServerOpportunityKind = "poiService" | "tideEdge" | "mapMutation";
export type ServerOpportunityStatus = "available" | "claimed" | "expired";
export type ServerEnemyStatus = "idle" | "chase" | "recover" | "dead";
export type ServerLootDropStatus = "available" | "claimed";
export type ServerActiveSkillEffectKind = "attackArea" | "healOverTime";
export type AuthoritativeAttackKind = "light" | "heavy" | "qi" | "skill";
export type AuthoritativeMatchLifecycleStatus = "waiting" | "running" | "ended";
export type AuthoritativeMatchEventType =
  | "playerJoined"
  | "joinRejected"
  | "playerLeft"
  | "playerReadyChanged"
  | "matchStarted"
  | "inputAccepted"
  | "inputRejected"
  | "playerDashed"
  | "playerDodged"
  | "playerGuarded"
  | "playerParried"
  | "qiUsed"
  | "skillUsed"
  | "skillTick"
  | "playerMoved"
  | "playerHealed"
  | "playerControlled"
  | "playerRevived"
  | "playerSpectating"
  | "reviveRejected"
  | "enemyControlled"
  | "attackRejected"
  | "enemyHit"
  | "enemyKilled"
  | "lootDropped"
  | "lootClaimed"
  | "lootRejected"
  | "itemUsed"
  | "itemUseRejected"
  | "rewardOffered"
  | "rewardClaimed"
  | "rewardRejected"
  | "playerHit"
  | "playerDowned"
  | "poiClaimed"
  | "poiContested"
  | "opportunityClaimed"
  | "opportunityExpired"
  | "opportunityRejected"
  | "nightlordPhaseChanged";

export interface ServerPoint {
  x: number;
  y: number;
}

export interface ServerBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ServerPoiAnchor extends ServerPoint {
  id: string;
  label: string;
}

export interface ServerEnemySpawnAnchor extends ServerPoint {
  id?: string;
  kind?: EnemyKind;
  poiId?: string | null;
}

export interface ServerNightlordState {
  id: NightlordId;
  label: string;
  selectedNodeIds: EncounterNodeId[];
}

export type AuthoritativeRevivePressureLevel = "none" | "waiting" | "ready" | "urgent" | "critical";

export interface AuthoritativeRevivePressureSummary {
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
  pressureLevel: AuthoritativeRevivePressureLevel;
  pressureLabel: string;
}

export interface AuthoritativeNightlordCoopScalingSummary {
  playerCount: number;
  extraPlayers: number;
  bossHealthMultiplier: number;
  bossPoiseMultiplier: number;
  bossAttackDelayMultiplier: number;
  appliedBossCount: number;
  label: string;
}

export interface AuthoritativeMatchConfig {
  tickRateHz: number;
  maxPlayers: number;
  playerSpeed: number;
  playerHealth: number;
  poiArrivalRadius: number;
  maxClientPositionError: number;
  maxQueuedInputsPerPlayer: number;
  circleDamageScale: number;
  enemySpawnCountPerPoi: number;
  enemyAggroRange: number;
  enemyLeashRange: number;
  enemyAttackCooldownMs: number;
  enemyDamageScale: number;
  enemyLootDropChance: number;
  lootClaimRadius: number;
  playerAttackDamageScale: number;
  pvpDamageScale: number;
  friendlyFireEnabled: boolean;
  reviveRadius: number;
  reviveHealthRatio: number;
  reviveDelayMs: number;
  downedSpectateAfterMs: number;
  coopBossHealthPerExtraPlayer: number;
  coopBossPoisePerExtraPlayer: number;
  coopBossAttackDelayReductionPerExtraPlayer: number;
}

export interface CreateAuthoritativeMatchOptions {
  matchId: string;
  seed?: number;
  startedAtMs?: number;
  arenaBounds: ServerBounds;
  spawnRegions: readonly SpawnRegion[];
  poiAnchors: readonly ServerPoiAnchor[];
  enemySpawns?: readonly ServerEnemySpawnAnchor[];
  navigationGrid?: TileCollisionGrid | null;
  safeZoneConfig: SafeZoneConfig;
  selectedNodeIds?: readonly EncounterNodeId[];
  nightlordId?: NightlordId;
  calamityTier?: number;
  config?: Partial<AuthoritativeMatchConfig>;
}

export interface JoinAuthoritativeMatchRequest {
  protocolVersion?: number;
  clientVersion?: string;
  clientId: string;
  sessionId?: string;
  playerId?: string;
  teamId?: string;
  preferredSpawnId?: string;
  playerVariantId?: PlayerArtVariantId;
  progression?: JoinAuthoritativeProgressionRequest;
}

export interface JoinAuthoritativeProgressionRequest {
  sectId?: SectId;
  martialInsights?: readonly MartialInsightId[];
  relics?: readonly RelicId[];
  runTreasures?: readonly RunTreasureId[];
}

export interface AuthoritativePlayerInput {
  playerId: string;
  sequence: number;
  moveX: number;
  moveY: number;
  dash?: boolean;
  guard?: boolean;
  aimAngle?: number;
  clientX?: number;
  clientY?: number;
  sentAtMs?: number;
}

export interface AuthoritativeAttackRequest {
  playerId: string;
  sequence: number;
  attackKind: AuthoritativeAttackKind;
  weaponKind?: WeaponKind;
  skillId?: SkillId;
  skillSlot?: number;
  facing?: number;
  sentAtMs?: number;
}

export interface AuthoritativeLootClaimRequest {
  playerId: string;
  lootDropId: string;
  sequence: number;
  sentAtMs?: number;
}

export interface AuthoritativeItemUseRequest {
  playerId: string;
  itemId: ItemId;
  sequence: number;
  sentAtMs?: number;
}

export interface AuthoritativeReviveRequest {
  playerId: string;
  targetPlayerId: string;
  sequence: number;
  sentAtMs?: number;
}

export interface AuthoritativePoiInteractionRequest {
  playerId: string;
  poiId: string;
  sequence: number;
  sentAtMs?: number;
}

export interface AuthoritativeRewardClaimRequest {
  playerId: string;
  offerId: string;
  optionId: string;
  sequence: number;
  replaceSlot?: number;
  sentAtMs?: number;
}

export interface AuthoritativePlayerReadyRequest {
  playerId: string;
  ready: boolean;
  sentAtMs?: number;
}

export type ServerRewardOfferKind = "skill" | "insight" | "treasure";
export type ServerRewardOfferSource = "opportunity";

export type ServerRewardOfferOption =
  | {
      id: string;
      kind: "newSkill";
      skillId: SkillId;
      label: string;
      description: string;
      category: string;
      categoryLabel: string;
      recommendation: string;
    }
  | {
      id: string;
      kind: "upgradeSkill";
      skillId: SkillId;
      nextLevel: number;
      label: string;
      description: string;
      category: string;
      categoryLabel: string;
      recommendation: string;
    }
  | {
      id: string;
      kind: "skillStat";
      statId: SkillStatRewardId;
      label: string;
      description: string;
      category: string;
      categoryLabel: string;
      recommendation: string;
    }
  | {
      id: string;
      kind: "martialInsight";
      insightId: MartialInsightId;
      label: string;
      description: string;
      rarity: string;
    }
  | {
      id: string;
      kind: "runTreasure";
      treasureId: RunTreasureId;
      label: string;
      description: string;
      effectLabel: string;
      rarity: string;
      replacementRequired: boolean;
    };

export interface ServerRewardOffer {
  id: string;
  kind: ServerRewardOfferKind;
  source: ServerRewardOfferSource;
  opportunityId?: string;
  rewardKind: EncounterRewardKind;
  label: string;
  createdAtMs: number;
  options: ServerRewardOfferOption[];
}

export interface AuthoritativeStartMatchRequest {
  playerId: string;
  sentAtMs?: number;
}

export interface ServerInventoryItem {
  id: ItemId;
  count: number;
  firstClaimedAtMs: number;
  updatedAtMs: number;
}

export interface ServerPlayerBuffState {
  attackDamageBonus: number;
  attackBonusUntilMs: number;
  speedBonus: number;
  speedBonusUntilMs: number;
  damageReduction: number;
  damageReductionUntilMs: number;
}

export interface ServerPlayerSkillEffectState {
  invulnerableUntilMs: number;
  ironWallUntilMs: number;
  damageReduction: number;
  damageReductionUntilMs: number;
  speedBonus: number;
  speedBonusUntilMs: number;
}

export interface ServerPlayerControlState {
  moveSpeedMultiplier: number;
  moveSpeedMultiplierUntilMs: number;
  immobilizedUntilMs: number;
  attackDisabledUntilMs: number;
}

export interface ServerPlayerActionState {
  dashX: number;
  dashY: number;
  dashUntilMs: number;
  dashSkillDamageUntilMs: number;
  isGuarding: boolean;
  guardStartedAtMs: number | null;
  parryWindowUntilMs: number;
  counterUntilMs: number;
}

export interface ServerPlayerProgressionState {
  sectId: SectId;
  martialInsights: MartialInsightId[];
  relics: RelicId[];
  runTreasures: RunTreasureId[];
  sectDamageBonus: number;
  sectQiRegenBonus: number;
  sectMoveSpeedBonus: number;
  sectMaxPoiseBonus: number;
  insightDamageBonus: number;
  insightMaxPoiseBonus: number;
  insightQiRegenBonus: number;
  insightMoveSpeedBonus: number;
  insightDamageReduction: number;
  insightHeavyPoiseBonus: number;
  insightSkillCooldownReduction: number;
  insightItemHealBonus: number;
  insightGuardCounterDamageBonus: number;
  relicDamageBonus: number;
  relicQiRegenBonus: number;
  relicMoveSpeedBonus: number;
  relicSkillCooldownReduction: number;
  relicItemHealBonus: number;
  relicPoiseDamageBonus: number;
  relicDamageReduction: number;
  runTreasureDamageBonus: number;
  runTreasureSkillDamageBonus: number;
  runTreasurePoiseDamageBonus: number;
  runTreasureDamageReduction: number;
  runTreasureMoveSpeedBonus: number;
  runTreasureItemHealBonus: number;
  runTreasureLowHealthDamageBonus: number;
  runTreasureLowHealthLifeStealRatio: number;
  runTreasureSkillCooldownReduction: number;
  runTreasureDashSkillDamageBonus: number;
  runTreasurePoiseBreakCooldownRefundMs: number;
  runTreasureFlawlessDamageBonus: number;
  runTreasureFlawlessWindowMs: number;
}

export interface ServerPlayerRewardStats {
  lootClaimed: number;
  itemsUsed: number;
  qiAttacksUsed: number;
  skillsUsed: number;
  qiSpent: number;
  healthRestored: number;
  qiRestored: number;
  poiseRestored: number;
  buffsApplied: number;
}

export type AuthoritativeMatchEndReason = "nightlord-defeated" | "party-wiped" | "empty-room" | "server-ended";

export interface AuthoritativePlayerRewardResult {
  playerId: string;
  teamId: string;
  status: ServerPlayerStatus;
  survivedMs: number;
  rewardStats: ServerPlayerRewardStats;
}

export interface AuthoritativeMatchRewardSummary {
  matchId: string;
  seed: number;
  status: "ended";
  cleared: boolean;
  reason: AuthoritativeMatchEndReason;
  serverTimeMs: number;
  elapsedMs: number;
  rewardSeed: number;
  routeDepth: number;
  calamityTier: number;
  nightlordId: NightlordId;
  selectedNodeIds: EncounterNodeId[];
  playerResults: AuthoritativePlayerRewardResult[];
}

export interface ServerPlayerState extends ServerPoint {
  id: string;
  clientId: string;
  teamId: string;
  spawnId: string;
  playerVariantId: PlayerArtVariantId;
  weaponKind: WeaponKind;
  maxHealth: number;
  health: number;
  maxQi: number;
  qi: number;
  maxPoise: number;
  poise: number;
  status: ServerPlayerStatus;
  moveX: number;
  moveY: number;
  aimAngle: number;
  lastProcessedInputSequence: number;
  lastProcessedAttackSequence: number;
  lastProcessedLootSequence: number;
  lastProcessedItemSequence: number;
  lastProcessedReviveSequence: number;
  lastProcessedPoiSequence: number;
  lastProcessedRewardSequence: number;
  nextLightAttackAtMs: number;
  nextHeavyAttackAtMs: number;
  nextQiAttackAtMs: number;
  nextItemUseAtMs: number;
  comboCount: number;
  comboWindowUntilMs: number;
  skillBar: SkillSlot[];
  skillLevels: SkillLevels;
  skillCooldowns: number[];
  inventory: ServerInventoryItem[];
  buffs: ServerPlayerBuffState;
  skillEffects: ServerPlayerSkillEffectState;
  control: ServerPlayerControlState;
  action: ServerPlayerActionState;
  progression: ServerPlayerProgressionState;
  skillRewardStats: SkillRewardStats;
  skillRewardOfferHistory: SkillRewardOfferHistory;
  pendingRewardOffer: ServerRewardOffer | null;
  lastDamageTakenAtMs: number;
  rewardStats: ServerPlayerRewardStats;
  downedBy: "circle" | "enemy" | "player" | null;
  downedAtMs: number | null;
  reviveAvailableAtMs: number | null;
  spectatingAtMs: number | null;
  joinedAtMs: number;
}

export interface ServerPoiState extends ServerPoint {
  id: string;
  label: string;
  status: ServerPoiStatus;
  ownerTeamId: string | null;
  ownerPlayerId: string | null;
  occupantPlayerIds: string[];
  firstClaimedAtMs: number | null;
  lastUpdatedAtMs: number;
}

export interface ServerOpportunityState extends ServerPoint {
  id: string;
  kind: ServerOpportunityKind;
  label: string;
  poiId: string | null;
  status: ServerOpportunityStatus;
  rewardEffect: OpportunityRewardEffect;
  ownerTeamId: string | null;
  ownerPlayerId: string | null;
  expiresAtMs: number | null;
  claimedByPlayerId: string | null;
  claimedAtMs: number | null;
  lastUpdatedAtMs: number;
}

export interface ServerEnemyControlState {
  moveSpeedMultiplier: number;
  moveSpeedMultiplierUntilMs: number;
  immobilizedUntilMs: number;
  attackDisabledUntilMs: number;
}

export interface ServerEnemyState extends ServerPoint {
  id: string;
  kind: EnemyKind;
  poiId: string | null;
  homeX: number;
  homeY: number;
  health: number;
  maxHealth: number;
  poise: number;
  maxPoise: number;
  bossPhase: BossPhase | null;
  status: ServerEnemyStatus;
  targetPlayerId: string | null;
  facing: number;
  lastHitByPlayerId: string | null;
  nextAttackAtMs: number;
  control: ServerEnemyControlState;
  lastUpdatedAtMs: number;
}

export interface ServerLootDropState extends ServerPoint {
  id: string;
  kind: ItemId;
  sourceEnemyId: string;
  ownerPlayerId: string | null;
  ownerTeamId: string | null;
  status: ServerLootDropStatus;
  createdAtMs: number;
  claimedByPlayerId: string | null;
  claimedAtMs: number | null;
}

export interface ServerActiveSkillEffectState extends ServerPoint {
  id: string;
  kind: ServerActiveSkillEffectKind;
  skillId: SkillId;
  ownerPlayerId: string;
  ownerTeamId: string;
  facing: number;
  startedAtMs: number;
  expiresAtMs: number;
  nextTickAtMs: number;
  tickIntervalMs: number;
  tickIndex: number;
  followOwner: boolean;
  attackSpec: AttackSpec | null;
  damageMultiplier: number;
  healPerTick: number;
}

export interface AuthoritativeMatchEvent {
  id: number;
  type: AuthoritativeMatchEventType;
  serverTimeMs: number;
  playerId?: string;
  ready?: boolean;
  enemyId?: string;
  attackerPlayerId?: string;
  targetPlayerId?: string;
  poiId?: string;
  opportunityId?: string;
  offerId?: string;
  optionId?: string;
  lootDropId?: string;
  itemId?: ItemId;
  skillId?: SkillId;
  skillSlot?: number;
  sequence?: number;
  rewardOfferKind?: ServerRewardOfferKind;
  rewardOfferLabel?: string;
  rewardOptionKind?: ServerRewardOfferOption["kind"];
  rewardOptionLabel?: string;
  replacementRequired?: boolean;
  replaceSlot?: number;
  damage?: number;
  effectId?: string;
  tickIndex?: number;
  x?: number;
  y?: number;
  qiSpent?: number;
  cooldownUntilMs?: number;
  healthRestored?: number;
  qiRestored?: number;
  poiseRestored?: number;
  nightlordId?: NightlordId;
  bossPhase?: BossPhase;
  durationMs?: number;
  reason?: string;
}

export interface AuthoritativeMatchTelemetry {
  playerCount: number;
  aliveCount: number;
  downedCount: number;
  claimedPoiCount: number;
  contestedPoiCount: number;
  circleDownCount: number;
  averageDistanceToSafeZoneEdge: number | null;
  averageDistanceToNearestOpponent: number | null;
  availableOpportunityCount: number;
}

export interface AuthoritativeMatchMapSummary {
  matchId: string;
  seed: number;
  status: AuthoritativeMatchLifecycleStatus;
  startedAtMs: number;
  serverTimeMs: number;
  elapsedMs: number;
  arenaBounds: ServerBounds;
  spawnRegions: SpawnRegion[];
  poiAnchors: ServerPoiAnchor[];
  selectedNodeIds: EncounterNodeId[];
  safeZone: SafeZoneSnapshot;
  safeZonePhaseCount: number;
  nightlord: ServerNightlordState;
  calamity: {
    tier: number;
    label: string;
    affixIds: string[];
  };
  mapMutation: {
    id: string;
    label: string;
    targetNodeId: EncounterNodeId;
  } | null;
  boss: {
    enemyId: string;
    poiId: string | null;
    x: number;
    y: number;
    health: number;
    maxHealth: number;
    phase: BossPhase | null;
  } | null;
  revivePressure: AuthoritativeRevivePressureSummary;
  nightlordCoopScaling: AuthoritativeNightlordCoopScalingSummary;
  enemyCount: number;
  aliveEnemyCount: number;
  lootDropCount: number;
  opportunityCount: number;
  rewardSummary: AuthoritativeMatchRewardSummary | null;
}

export interface AuthoritativeMatchReadySummary {
  readyPlayerIds: string[];
  readyCount: number;
  playerCount: number;
  canStart: boolean;
}

export interface AuthoritativeSnapshotInterestMeta {
  radius: number;
  nearRadius: number;
  distantSnapshotEveryTicks: number;
  partialCombatEntities: boolean;
  visibleEnemyIds: string[];
  visibleLootDropIds: string[];
  visibleActiveSkillEffectIds: string[];
}

export interface AuthoritativeMatchState {
  matchId: string;
  seed: number;
  status: AuthoritativeMatchLifecycleStatus;
  readyPlayerIds: string[];
  tick: number;
  serverTimeMs: number;
  startedAtMs: number;
  safeZoneStartedAtMs: number;
  arenaBounds: ServerBounds;
  spawnRegions: SpawnRegion[];
  poiAnchors: ServerPoiAnchor[];
  navigationGrid: TileCollisionGrid | null;
  nightlord: ServerNightlordState;
  calamity: CalamityTierConfig;
  mapMutation: ActiveMapMutation | null;
  safeZoneConfig: SafeZoneConfig;
  config: AuthoritativeMatchConfig;
  players: ServerPlayerState[];
  poiStates: ServerPoiState[];
  opportunityStates: ServerOpportunityState[];
  enemies: ServerEnemyState[];
  lootDrops: ServerLootDropState[];
  activeSkillEffects: ServerActiveSkillEffectState[];
  pendingInputs: AuthoritativePlayerInput[];
  events: AuthoritativeMatchEvent[];
  nextEventId: number;
  telemetry: AuthoritativeMatchTelemetry;
}

export interface AuthoritativeServerSnapshot {
  matchId: string;
  seed: number;
  status: AuthoritativeMatchLifecycleStatus;
  readyPlayerIds: string[];
  tick: number;
  serverTimeMs: number;
  players: ServerPlayerState[];
  enemies: ServerEnemyState[];
  lootDrops: ServerLootDropState[];
  activeSkillEffects: ServerActiveSkillEffectState[];
  safeZone: SafeZoneSnapshot;
  poiStates: ServerPoiState[];
  opportunityStates: ServerOpportunityState[];
  nightlord: ServerNightlordState;
  calamity: CalamityTierConfig;
  mapMutation: ActiveMapMutation | null;
  telemetry: AuthoritativeMatchTelemetry;
  revivePressure?: AuthoritativeRevivePressureSummary;
  nightlordCoopScaling: AuthoritativeNightlordCoopScalingSummary;
  rewardSummary: AuthoritativeMatchRewardSummary | null;
  interest?: AuthoritativeSnapshotInterestMeta;
}

export const DefaultAuthoritativeMatchConfig: AuthoritativeMatchConfig = {
  tickRateHz: 20,
  maxPlayers: 4,
  playerSpeed: 205,
  playerHealth: 120,
  poiArrivalRadius: 92,
  maxClientPositionError: 180,
  maxQueuedInputsPerPlayer: 8,
  circleDamageScale: 1,
  enemySpawnCountPerPoi: 1,
  enemyAggroRange: 560,
  enemyLeashRange: 900,
  enemyAttackCooldownMs: 650,
  enemyDamageScale: 1,
  enemyLootDropChance: 0.45,
  lootClaimRadius: 58,
  playerAttackDamageScale: 1,
  pvpDamageScale: 0.65,
  friendlyFireEnabled: false,
  reviveRadius: 72,
  reviveHealthRatio: 0.45,
  reviveDelayMs: 1200,
  downedSpectateAfterMs: 30000,
  coopBossHealthPerExtraPlayer: 0.32,
  coopBossPoisePerExtraPlayer: 0.2,
  coopBossAttackDelayReductionPerExtraPlayer: 0.04,
};

const DefaultEnemyKindOrder: readonly EnemyKind[] = ["raider", "archer", "brute", "assassin"];
const LootDropTable: readonly ItemId[] = [
  "healthPotion",
  "qiPotion",
  "poisePotion",
  "attackScroll",
  "speedScroll",
  "shieldScroll",
  "poisonDart",
  "thunderPellet",
  "smokeBomb",
  "caltrops",
  "poisonDart",
  "caltrops",
];

export function createAuthoritativeMatch(options: CreateAuthoritativeMatchOptions): AuthoritativeMatchState {
  const startedAtMs = finiteOr(options.startedAtMs, 0);
  const seed = finiteOr(options.seed, 0);
  const config = { ...DefaultAuthoritativeMatchConfig, ...(options.config ?? {}) };
  const selectedNodeIds = normalizeEncounterNodeIds(options.selectedNodeIds ?? []);
  const nightlordConfig = options.nightlordId
    ? NightlordList.find((nightlord) => nightlord.id === options.nightlordId)
    : NightlordList[positiveModulo(Math.round(seed), NightlordList.length)];
  const nightlord: ServerNightlordState = {
    id: nightlordConfig?.id ?? NightlordList[0].id,
    label: nightlordConfig?.label ?? NightlordList[0].label,
    selectedNodeIds,
  };
  const calamity = getCalamityTierConfig(options.calamityTier ?? 0);
  const mapMutation = selectedNodeIds.length > 0 ? createRunMapMutation(seed, selectedNodeIds) : null;
  const navigationGrid = options.navigationGrid ?? null;
  const baseEnemySpawns = options.enemySpawns ?? createDefaultEnemySpawnAnchors(options.poiAnchors, config, seed);
  const enemySpawns = [...baseEnemySpawns, ...createMapMutationEnemySpawnAnchors(mapMutation, options.poiAnchors)].map(
    (anchor) => projectServerEnemySpawnAnchor(anchor, navigationGrid),
  );
  const state: AuthoritativeMatchState = {
    matchId: options.matchId,
    seed,
    status: "waiting",
    readyPlayerIds: [],
    tick: 0,
    serverTimeMs: startedAtMs,
    startedAtMs,
    safeZoneStartedAtMs: startedAtMs,
    arenaBounds: options.arenaBounds,
    spawnRegions: [...options.spawnRegions],
    poiAnchors: [...options.poiAnchors],
    navigationGrid,
    nightlord,
    calamity,
    mapMutation,
    safeZoneConfig: options.safeZoneConfig,
    config,
    players: [],
    poiStates: options.poiAnchors.map((anchor) => createOpenPoiState(anchor, startedAtMs)),
    opportunityStates: createServerOpportunityStates({
      seed,
      nowMs: startedAtMs,
      poiAnchors: options.poiAnchors,
      selectedNodeIds,
      safeZone: getSafeZoneSnapshot(createSafeZoneState(options.safeZoneConfig, startedAtMs), startedAtMs),
      mapMutation,
    }),
    enemies: enemySpawns.map((anchor, index) =>
      createServerEnemyState(anchor, index, startedAtMs, calamity, nightlord.id, selectedNodeIds),
    ),
    lootDrops: [],
    activeSkillEffects: [],
    pendingInputs: [],
    events: [],
    nextEventId: 1,
    telemetry: createTelemetry([], [], [], null),
  };
  return {
    ...state,
    telemetry: createTelemetry(
      state.players,
      state.poiStates,
      state.opportunityStates,
      getMatchSafeZoneSnapshot(state),
    ),
  };
}

export function getAuthoritativeMatchLifecycleStatus(
  state: Pick<AuthoritativeMatchState, "players"> & Partial<Pick<AuthoritativeMatchState, "enemies" | "status">>,
): AuthoritativeMatchLifecycleStatus {
  if (state.status === "ended") return "ended";
  if (state.status === "running") {
    if (isNightlordDefeated(state.enemies)) return "ended";
    if (state.players.length <= 0) return "ended";
    if (state.players.every((player) => player.status === "spectating")) return "ended";
    return "running";
  }
  return "waiting";
}

export function getAuthoritativeMatchReadySummary(state: AuthoritativeMatchState): AuthoritativeMatchReadySummary {
  const playerIds = new Set(state.players.map((player) => player.id));
  const readyPlayerIds = state.readyPlayerIds.filter((playerId) => playerIds.has(playerId));
  const status = getAuthoritativeMatchLifecycleStatus(state);
  return {
    readyPlayerIds,
    readyCount: readyPlayerIds.length,
    playerCount: state.players.length,
    canStart: status === "waiting" && state.players.length > 0 && readyPlayerIds.length === state.players.length,
  };
}

export function createAuthoritativeMatchMapSummary(state: AuthoritativeMatchState): AuthoritativeMatchMapSummary {
  const boss = state.enemies.find((enemy) => enemy.kind === "boss" || enemy.bossPhase !== null) ?? null;
  const safeZone = getMatchSafeZoneSnapshot(state);
  return {
    matchId: state.matchId,
    seed: state.seed,
    status: getAuthoritativeMatchLifecycleStatus(state),
    startedAtMs: state.startedAtMs,
    serverTimeMs: state.serverTimeMs,
    elapsedMs: Math.max(0, state.serverTimeMs - state.startedAtMs),
    arenaBounds: { ...state.arenaBounds },
    spawnRegions: state.spawnRegions.map((spawn) => ({ ...spawn })),
    poiAnchors: state.poiAnchors.map((poi) => ({ ...poi })),
    selectedNodeIds: [...state.nightlord.selectedNodeIds],
    safeZone,
    safeZonePhaseCount: state.safeZoneConfig.phases.length,
    nightlord: {
      id: state.nightlord.id,
      label: state.nightlord.label,
      selectedNodeIds: [...state.nightlord.selectedNodeIds],
    },
    calamity: {
      tier: state.calamity.tier,
      label: state.calamity.label,
      affixIds: [...state.calamity.affixIds],
    },
    mapMutation: state.mapMutation
      ? {
          id: state.mapMutation.config.id,
          label: state.mapMutation.config.label,
          targetNodeId: state.mapMutation.targetNodeId,
        }
      : null,
    boss: boss
      ? {
          enemyId: boss.id,
          poiId: boss.poiId,
          x: boss.x,
          y: boss.y,
          health: boss.health,
          maxHealth: boss.maxHealth,
          phase: boss.bossPhase,
        }
      : null,
    revivePressure: createAuthoritativeRevivePressureSummary(state),
    nightlordCoopScaling: createAuthoritativeNightlordCoopScalingSummary(state),
    enemyCount: state.enemies.length,
    aliveEnemyCount: state.enemies.filter((enemy) => enemy.status !== "dead").length,
    lootDropCount: state.lootDrops.length,
    opportunityCount: state.opportunityStates.length,
    rewardSummary: createAuthoritativeMatchRewardSummary(state),
  };
}

export function createAuthoritativeMatchRewardSummary(
  state: AuthoritativeMatchState,
): AuthoritativeMatchRewardSummary | null {
  const reason = getAuthoritativeMatchEndReason(state);
  if (!reason) return null;

  const cleared = reason === "nightlord-defeated";
  const elapsedMs = Math.max(0, state.serverTimeMs - state.startedAtMs);
  const routeDepth = state.nightlord.selectedNodeIds.length;
  return {
    matchId: state.matchId,
    seed: state.seed,
    status: "ended",
    cleared,
    reason,
    serverTimeMs: state.serverTimeMs,
    elapsedMs,
    rewardSeed: getServerValidatedRewardSeed(state, cleared),
    routeDepth,
    calamityTier: state.calamity.tier,
    nightlordId: state.nightlord.id,
    selectedNodeIds: [...state.nightlord.selectedNodeIds],
    playerResults: state.players.map((player) => createAuthoritativePlayerRewardResult(player, state.serverTimeMs)),
  };
}

export function getAuthoritativeMatchEndReason(state: AuthoritativeMatchState): AuthoritativeMatchEndReason | null {
  if (isNightlordDefeated(state.enemies)) return "nightlord-defeated";
  if (state.status === "running") {
    if (state.players.length <= 0) return "empty-room";
    if (state.players.every((player) => player.status === "spectating")) return "party-wiped";
    return null;
  }
  if (state.status === "ended") {
    if (state.players.length <= 0) return "empty-room";
    if (state.players.every((player) => player.status === "spectating")) return "party-wiped";
    return "server-ended";
  }
  return null;
}

function createAuthoritativePlayerRewardResult(
  player: ServerPlayerState,
  serverTimeMs: number,
): AuthoritativePlayerRewardResult {
  return {
    playerId: player.id,
    teamId: player.teamId,
    status: player.status,
    survivedMs: getAuthoritativePlayerSurvivedMs(player, serverTimeMs),
    rewardStats: { ...player.rewardStats },
  };
}

function getAuthoritativePlayerSurvivedMs(player: ServerPlayerState, serverTimeMs: number): number {
  const endedAtMs =
    player.status === "spectating" || player.status === "downed"
      ? (player.downedAtMs ?? player.spectatingAtMs ?? serverTimeMs)
      : serverTimeMs;
  return Math.max(0, Math.min(serverTimeMs, endedAtMs) - player.joinedAtMs);
}

function getServerValidatedRewardSeed(state: AuthoritativeMatchState, cleared: boolean): number {
  return state.seed + state.nightlord.selectedNodeIds.length * 101 + (cleared ? 17 : 3);
}

function isNightlordDefeated(enemies: readonly ServerEnemyState[] | undefined): boolean {
  const bosses = enemies?.filter((enemy) => enemy.kind === "boss") ?? [];
  return bosses.length > 0 && bosses.every((enemy) => enemy.status === "dead");
}

export function joinAuthoritativeMatch(
  state: AuthoritativeMatchState,
  request: JoinAuthoritativeMatchRequest,
): { state: AuthoritativeMatchState; player: ServerPlayerState | null; event: AuthoritativeMatchEvent } {
  const playerId = request.playerId ?? request.clientId;
  const playerVariantId = normalizePlayerVariantId(request.playerVariantId);
  const progression = createServerPlayerProgression(request.progression);
  const sectConfig = getSectBuildConfig(progression.sectId);
  const skillBar = createServerPlayerSkillBar(progression.sectId);
  const maxPoise = getServerProgressionMaxPoise(PlayerConfig.maxPoise, progression);
  const inventory = createServerStartingInventory(state.serverTimeMs, progression);
  if (state.players.some((player) => player.id === playerId || player.clientId === request.clientId)) {
    const next = appendEvent(state, {
      type: "joinRejected",
      playerId,
      reason: "duplicate-player",
    });
    return { state: next, player: null, event: next.events[next.events.length - 1] };
  }
  const lifecycleStatus = getAuthoritativeMatchLifecycleStatus(state);
  if (lifecycleStatus !== "waiting") {
    const next = appendEvent(state, {
      type: "joinRejected",
      playerId,
      reason: lifecycleStatus === "ended" ? "match-ended" : "match-already-started",
    });
    return { state: next, player: null, event: next.events[next.events.length - 1] };
  }
  if (state.players.length >= state.config.maxPlayers) {
    const next = appendEvent(state, {
      type: "joinRejected",
      playerId,
      reason: "match-full",
    });
    return { state: next, player: null, event: next.events[next.events.length - 1] };
  }

  const spawn = selectSpawnRegion(state.spawnRegions, {
    seed: state.seed,
    playerIndex: state.players.length,
    preferredId: request.preferredSpawnId,
  });
  const fallback = spawn ?? {
    region: state.spawnRegions[0] ?? {
      id: "fallback_spawn",
      label: "Fallback Spawn",
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      role: "generic" as const,
    },
    position: { x: 0, y: 0 },
    poolIndex: 0,
  };
  const spawnPosition = constrainServerSpawnPoint(
    state,
    fallback.position,
    Math.max(fallback.region.width, fallback.region.height, 384),
  );
  const player: ServerPlayerState = {
    id: playerId,
    clientId: request.clientId,
    teamId: request.teamId ?? playerId,
    spawnId: fallback.region.id,
    playerVariantId,
    weaponKind: sectConfig.startingWeaponId,
    x: spawnPosition.x,
    y: spawnPosition.y,
    maxHealth: state.config.playerHealth,
    health: state.config.playerHealth,
    maxQi: PlayerConfig.maxQi,
    qi: PlayerConfig.qi,
    maxPoise,
    poise: maxPoise,
    status: "alive",
    moveX: 0,
    moveY: 0,
    aimAngle: 0,
    lastProcessedInputSequence: 0,
    lastProcessedAttackSequence: 0,
    lastProcessedLootSequence: 0,
    lastProcessedItemSequence: 0,
    lastProcessedReviveSequence: 0,
    lastProcessedPoiSequence: 0,
    lastProcessedRewardSequence: 0,
    nextLightAttackAtMs: 0,
    nextHeavyAttackAtMs: 0,
    nextQiAttackAtMs: 0,
    nextItemUseAtMs: 0,
    comboCount: 0,
    comboWindowUntilMs: 0,
    skillBar,
    skillLevels: {},
    skillCooldowns: createEmptySkillCooldowns(skillBar),
    inventory,
    buffs: createEmptyPlayerBuffState(),
    skillEffects: createEmptyPlayerSkillEffectState(),
    control: createEmptyPlayerControlState(),
    action: createEmptyPlayerActionState(),
    progression,
    skillRewardStats: { ...EmptySkillRewardStats },
    skillRewardOfferHistory: { ...EmptySkillRewardOfferHistory },
    pendingRewardOffer: null,
    lastDamageTakenAtMs: state.serverTimeMs,
    rewardStats: createEmptyPlayerRewardStats(),
    downedBy: null,
    downedAtMs: null,
    reviveAvailableAtMs: null,
    spectatingAtMs: null,
    joinedAtMs: state.serverTimeMs,
  };
  const withPlayer = {
    ...state,
    players: [...state.players, player],
  };
  const next = appendEvent(withPlayer, {
    type: "playerJoined",
    playerId: player.id,
  });
  return {
    state: withTelemetry(next),
    player,
    event: next.events[next.events.length - 1],
  };
}

export function leaveAuthoritativeMatch(
  state: AuthoritativeMatchState,
  request: { clientId?: string; playerId?: string; reason?: string },
): AuthoritativeMatchState {
  const player = state.players.find(
    (entry) =>
      (request.playerId !== undefined && entry.id === request.playerId) ||
      (request.clientId !== undefined && entry.clientId === request.clientId),
  );
  if (!player) return state;

  const next = appendEvent(
    {
      ...state,
      players: state.players.filter((entry) => entry.id !== player.id),
      readyPlayerIds: state.readyPlayerIds.filter((playerId) => playerId !== player.id),
      pendingInputs: state.pendingInputs.filter((input) => input.playerId !== player.id),
      activeSkillEffects: state.activeSkillEffects.filter((effect) => effect.ownerPlayerId !== player.id),
      enemies: state.enemies.map((enemy) =>
        enemy.targetPlayerId === player.id ? { ...enemy, status: "idle" as const, targetPlayerId: null } : enemy,
      ),
    },
    {
      type: "playerLeft",
      playerId: player.id,
      reason: request.reason ?? "disconnect",
    },
  );
  return withTelemetry(next);
}

export function setAuthoritativePlayerReady(
  state: AuthoritativeMatchState,
  request: AuthoritativePlayerReadyRequest,
): { state: AuthoritativeMatchState; event: AuthoritativeMatchEvent | null; reason?: string } {
  const player = state.players.find((entry) => entry.id === request.playerId);
  if (!player) return { state, event: null, reason: "player-not-found" };
  if (getAuthoritativeMatchLifecycleStatus(state) !== "waiting") {
    return { state, event: null, reason: "match-not-waiting" };
  }

  const alreadyReady = state.readyPlayerIds.includes(player.id);
  if (alreadyReady === request.ready) {
    return { state, event: null };
  }

  const readyPlayerIds = request.ready
    ? [...new Set([...state.readyPlayerIds, player.id])]
    : state.readyPlayerIds.filter((playerId) => playerId !== player.id);
  const next = appendEvent(
    {
      ...state,
      readyPlayerIds,
    },
    {
      type: "playerReadyChanged",
      playerId: player.id,
      ready: request.ready,
    },
  );
  return { state: next, event: next.events[next.events.length - 1] };
}

export function startAuthoritativeMatch(
  state: AuthoritativeMatchState,
  request: AuthoritativeStartMatchRequest,
): { state: AuthoritativeMatchState; event: AuthoritativeMatchEvent | null; reason?: string } {
  const player = state.players.find((entry) => entry.id === request.playerId);
  if (!player) return { state, event: null, reason: "player-not-found" };
  if (getAuthoritativeMatchLifecycleStatus(state) !== "waiting") {
    return { state, event: null, reason: "match-not-waiting" };
  }
  if (!getAuthoritativeMatchReadySummary(state).canStart) {
    return { state, event: null, reason: "players-not-ready" };
  }

  const next = appendEvent(
    {
      ...state,
      status: "running",
      startedAtMs: state.serverTimeMs,
      safeZoneStartedAtMs: state.serverTimeMs,
      enemies: applyNightlordCoopScalingToBosses(state.enemies, state.players.length, state.config),
    },
    {
      type: "matchStarted",
      playerId: player.id,
    },
  );
  return { state: withTelemetry(next), event: next.events[next.events.length - 1] };
}

export function enqueueAuthoritativeInput(
  state: AuthoritativeMatchState,
  input: AuthoritativePlayerInput,
): AuthoritativeMatchState {
  const player = state.players.find((entry) => entry.id === input.playerId);
  const validationError = getInputValidationError(state, input, player);
  if (validationError) {
    return appendEvent(state, {
      type: "inputRejected",
      playerId: input.playerId,
      sequence: input.sequence,
      reason: validationError,
    });
  }

  const playerQueue = state.pendingInputs.filter((entry) => entry.playerId === input.playerId);
  const trimmedQueue = playerQueue
    .concat(input)
    .sort((a, b) => a.sequence - b.sequence)
    .slice(-state.config.maxQueuedInputsPerPlayer);
  const pendingInputs = [...state.pendingInputs.filter((entry) => entry.playerId !== input.playerId), ...trimmedQueue];
  return appendEvent(
    {
      ...state,
      pendingInputs,
    },
    {
      type: "inputAccepted",
      playerId: input.playerId,
      sequence: input.sequence,
    },
  );
}

export function resolveAuthoritativeAttack(
  state: AuthoritativeMatchState,
  request: AuthoritativeAttackRequest,
): AuthoritativeMatchState {
  const player = state.players.find((entry) => entry.id === request.playerId);
  const prepared = prepareAuthoritativeAttack(state, request, player);
  if (prepared.reason || !player) {
    return appendEvent(state, {
      type: "attackRejected",
      playerId: request.playerId,
      sequence: request.sequence,
      skillId: request.skillId,
      skillSlot: request.skillSlot,
      cooldownUntilMs: prepared.cooldownUntilMs,
      reason: prepared.reason ?? "invalid-attack",
    });
  }

  const authoritativePlayer = prepared.player;
  const facing = finiteOr(request.facing, player.aimAngle);
  let nextState: AuthoritativeMatchState = {
    ...state,
    players: state.players.map((entry) =>
      entry.id === player.id
        ? {
            ...authoritativePlayer,
            aimAngle: facing,
            lastProcessedAttackSequence: request.sequence,
          }
        : entry,
    ),
  };

  if (request.attackKind === "qi") {
    nextState = appendEvent(nextState, {
      type: "qiUsed",
      playerId: player.id,
      sequence: request.sequence,
      qiSpent: PlayerConfig.qiCost,
      cooldownUntilMs: authoritativePlayer.nextQiAttackAtMs,
    });
  } else if (request.attackKind === "skill" && prepared.skillId !== undefined) {
    nextState = appendEvent(nextState, {
      type: "skillUsed",
      playerId: player.id,
      skillId: prepared.skillId,
      skillSlot: prepared.skillSlot,
      sequence: request.sequence,
      qiSpent: SkillConfigs[prepared.skillId].qiCost,
      cooldownUntilMs:
        prepared.skillSlot === undefined ? undefined : authoritativePlayer.skillCooldowns[prepared.skillSlot],
    });
    if (prepared.moved) {
      nextState = appendEvent(nextState, {
        type: "playerMoved",
        playerId: player.id,
        skillId: prepared.skillId,
        sequence: request.sequence,
        x: authoritativePlayer.x,
        y: authoritativePlayer.y,
      });
    }
  }
  if (prepared.activeSkillEffect) {
    nextState = {
      ...nextState,
      activeSkillEffects: [...nextState.activeSkillEffects, prepared.activeSkillEffect],
    };
  }

  const attackSpec = prepared.attackSpec;
  if (!attackSpec) return withTelemetry(nextState);

  const damageMultiplier = getServerOutgoingDamageMultiplier(
    authoritativePlayer,
    state.serverTimeMs,
    request.attackKind,
  );
  const damage = Math.max(0, attackSpec.damage * state.config.playerAttackDamageScale * damageMultiplier);
  const poiseDamage = Math.max(
    0,
    attackSpec.poiseDamage *
      getServerOutgoingPoiseDamageMultiplier(authoritativePlayer, state.serverTimeMs, request.attackKind),
  );
  const hitEnemyIds = getAttackHitEnemyIds(state.enemies, authoritativePlayer, facing, attackSpec);
  const lootDrops: ServerLootDropState[] = [];
  const skillControl =
    request.attackKind === "skill" && prepared.skillId
      ? getServerSkillControlSpec(prepared.skillId, state.serverTimeMs)
      : null;
  let totalDamageDealt = 0;

  const enemies = state.enemies.map((enemy) => {
    if (!hitEnemyIds.has(enemy.id) || enemy.status === "dead") return enemy;

    const tuning = prepared.skillId ? getServerSkillHitTuning(prepared.skillId, enemy) : NeutralServerSkillHitTuning;
    const tunedDamage = damage * tuning.damageMultiplier;
    const tunedPoiseDamage = poiseDamage * tuning.poiseMultiplier;
    const health = Math.max(0, enemy.health - tunedDamage);
    const poise = Math.max(0, enemy.poise - tunedPoiseDamage);
    const killed = health <= 0;
    const control = skillControl ? applyServerEnemyControl(enemy.control, skillControl) : enemy.control;
    const bossPhase =
      enemy.kind === "boss" && !killed ? getNightlordBossPhase(state.nightlord.id, health, enemy.maxHealth) : null;
    totalDamageDealt += Math.max(0, enemy.health - health);
    nextState = appendEvent(nextState, {
      type: "enemyHit",
      playerId: player.id,
      enemyId: enemy.id,
      sequence: request.sequence,
      skillId: prepared.skillId,
      damage: tunedDamage,
    });
    if (skillControl) {
      nextState = appendEvent(nextState, {
        type: "enemyControlled",
        playerId: player.id,
        enemyId: enemy.id,
        skillId: prepared.skillId,
        sequence: request.sequence,
        durationMs: Math.max(
          0,
          Math.max(control.moveSpeedMultiplierUntilMs, control.immobilizedUntilMs, control.attackDisabledUntilMs) -
            state.serverTimeMs,
        ),
      });
    }

    if (killed) {
      nextState = appendEvent(nextState, {
        type: "enemyKilled",
        playerId: player.id,
        enemyId: enemy.id,
        sequence: request.sequence,
      });
      const lootDrop = createLootDropForEnemy(state, enemy, player.id, lootDrops.length);
      if (lootDrop) {
        lootDrops.push(lootDrop);
        nextState = appendEvent(nextState, {
          type: "lootDropped",
          playerId: player.id,
          enemyId: enemy.id,
          lootDropId: lootDrop.id,
        });
      }
    } else if (bossPhase !== null && bossPhase !== enemy.bossPhase) {
      nextState = appendEvent(nextState, {
        type: "nightlordPhaseChanged",
        enemyId: enemy.id,
        nightlordId: state.nightlord.id,
        bossPhase,
      });
    }

    return {
      ...enemy,
      health,
      poise,
      bossPhase,
      status: killed ? ("dead" as const) : ("recover" as const),
      targetPlayerId: killed ? null : player.id,
      lastHitByPlayerId: player.id,
      facing: Math.atan2(authoritativePlayer.y - enemy.y, authoritativePlayer.x - enemy.x),
      control,
      lastUpdatedAtMs: state.serverTimeMs,
    };
  });
  const playerHitResult = resolveServerPlayerAttackDamage({
    players: nextState.players,
    attacker: authoritativePlayer,
    origin: authoritativePlayer,
    facing,
    attackSpec,
    damage,
    poiseDamage,
    sequence: request.sequence,
    skillId: prepared.skillId,
    config: state.config,
    nowMs: state.serverTimeMs,
  });
  nextState = {
    ...nextState,
    players: playerHitResult.players,
  };
  for (const event of playerHitResult.events) {
    nextState = appendEvent(nextState, event);
  }
  totalDamageDealt += playerHitResult.totalDamageDealt;
  if (prepared.skillId) {
    nextState = applyServerSkillHitSpecials(nextState, authoritativePlayer.id, prepared.skillId, totalDamageDealt);
  }

  return withTelemetry({
    ...nextState,
    enemies,
    lootDrops: [...state.lootDrops, ...lootDrops],
  });
}

export function claimAuthoritativeLoot(
  state: AuthoritativeMatchState,
  request: AuthoritativeLootClaimRequest,
): AuthoritativeMatchState {
  const player = state.players.find((entry) => entry.id === request.playerId);
  const lootDrop = state.lootDrops.find((entry) => entry.id === request.lootDropId);
  const validationError = getLootClaimValidationError(state, request, player, lootDrop);
  if (validationError || !player || !lootDrop) {
    return appendEvent(state, {
      type: "lootRejected",
      playerId: request.playerId,
      lootDropId: request.lootDropId,
      sequence: request.sequence,
      reason: validationError ?? "invalid-loot-claim",
    });
  }

  const lootDrops = state.lootDrops.map((drop) =>
    drop.id === lootDrop.id
      ? {
          ...drop,
          status: "claimed" as const,
          claimedByPlayerId: player.id,
          claimedAtMs: state.serverTimeMs,
        }
      : drop,
  );
  const players = state.players.map((entry) =>
    entry.id === player.id
      ? {
          ...entry,
          lastProcessedLootSequence: request.sequence,
          inventory: addServerInventoryItem(entry.inventory, lootDrop.kind, state.serverTimeMs),
          rewardStats: {
            ...entry.rewardStats,
            lootClaimed: entry.rewardStats.lootClaimed + 1,
          },
        }
      : entry,
  );
  const next = appendEvent(
    {
      ...state,
      players,
      lootDrops,
    },
    {
      type: "lootClaimed",
      playerId: player.id,
      lootDropId: lootDrop.id,
      itemId: lootDrop.kind,
      sequence: request.sequence,
    },
  );
  return withTelemetry(next);
}

export function useAuthoritativeItem(
  state: AuthoritativeMatchState,
  request: AuthoritativeItemUseRequest,
): AuthoritativeMatchState {
  const player = state.players.find((entry) => entry.id === request.playerId);
  const validationError = getItemUseValidationError(state, request, player);
  if (validationError || !player) {
    return appendEvent(state, {
      type: "itemUseRejected",
      playerId: request.playerId,
      itemId: request.itemId,
      sequence: request.sequence,
      reason: validationError ?? "invalid-item-use",
    });
  }

  const applied = applyServerItemUse(player, request.itemId, state.serverTimeMs);
  const players = state.players.map((entry) =>
    entry.id === player.id
      ? {
          ...applied.player,
          lastProcessedItemSequence: request.sequence,
        }
      : entry,
  );
  const next = applyServerItemWorldEffect(
    appendEvent(
      {
        ...state,
        players,
      },
      {
        type: "itemUsed",
        playerId: player.id,
        itemId: request.itemId,
        sequence: request.sequence,
        healthRestored: applied.healthRestored,
        qiRestored: applied.qiRestored,
        poiseRestored: applied.poiseRestored,
        durationMs: applied.durationMs,
      },
    ),
    player.id,
    request.itemId,
    request.sequence,
  );
  return withTelemetry(next);
}

function applyServerItemWorldEffect(
  state: AuthoritativeMatchState,
  playerId: string,
  itemId: ItemId,
  sequence: number,
): AuthoritativeMatchState {
  const player = state.players.find((entry) => entry.id === playerId);
  const attackSpec = getServerItemAttackSpec(itemId);
  if (!player || player.status !== "alive" || !attackSpec) return state;

  const hitEnemyIds = getServerItemHitEnemyIds(state.enemies, player, itemId, attackSpec);
  if (hitEnemyIds.size === 0) return state;

  const damage = Math.max(0, attackSpec.damage * state.config.playerAttackDamageScale);
  const poiseDamage = Math.max(0, attackSpec.poiseDamage);
  const controlSpec = getServerItemEnemyControlSpec(itemId, state.serverTimeMs);
  const lootDrops: ServerLootDropState[] = [];
  let nextState = state;

  const enemies = state.enemies.map((enemy) => {
    if (!hitEnemyIds.has(enemy.id) || enemy.status === "dead") return enemy;

    const health = Math.max(0, enemy.health - damage);
    const poise = Math.max(0, enemy.poise - poiseDamage);
    const killed = health <= 0;
    const control = controlSpec ? applyServerEnemyControl(enemy.control, controlSpec) : enemy.control;
    const bossPhase =
      enemy.kind === "boss" && !killed ? getNightlordBossPhase(state.nightlord.id, health, enemy.maxHealth) : null;

    nextState = appendEvent(nextState, {
      type: "enemyHit",
      playerId,
      enemyId: enemy.id,
      itemId,
      sequence,
      damage,
    });
    if (controlSpec && !killed) {
      nextState = appendEvent(nextState, {
        type: "enemyControlled",
        playerId,
        enemyId: enemy.id,
        itemId,
        sequence,
        durationMs: Math.max(
          0,
          Math.max(control.moveSpeedMultiplierUntilMs, control.immobilizedUntilMs, control.attackDisabledUntilMs) -
            state.serverTimeMs,
        ),
      });
    }

    if (killed) {
      nextState = appendEvent(nextState, {
        type: "enemyKilled",
        playerId,
        enemyId: enemy.id,
        itemId,
        sequence,
      });
      const lootDrop = createLootDropForEnemy(state, enemy, playerId, lootDrops.length);
      if (lootDrop) {
        lootDrops.push(lootDrop);
        nextState = appendEvent(nextState, {
          type: "lootDropped",
          playerId,
          enemyId: enemy.id,
          lootDropId: lootDrop.id,
        });
      }
    } else if (bossPhase !== null && bossPhase !== enemy.bossPhase) {
      nextState = appendEvent(nextState, {
        type: "nightlordPhaseChanged",
        enemyId: enemy.id,
        nightlordId: state.nightlord.id,
        bossPhase,
      });
    }

    return {
      ...enemy,
      health,
      poise,
      bossPhase,
      status: killed ? ("dead" as const) : ("recover" as const),
      targetPlayerId: killed ? null : playerId,
      lastHitByPlayerId: playerId,
      facing: Math.atan2(player.y - enemy.y, player.x - enemy.x),
      control,
      nextAttackAtMs: Math.max(enemy.nextAttackAtMs, control.attackDisabledUntilMs),
      lastUpdatedAtMs: state.serverTimeMs,
    };
  });

  return {
    ...nextState,
    enemies,
    lootDrops: [...nextState.lootDrops, ...lootDrops],
  };
}

export function reviveAuthoritativePlayer(
  state: AuthoritativeMatchState,
  request: AuthoritativeReviveRequest,
): AuthoritativeMatchState {
  const player = state.players.find((entry) => entry.id === request.playerId);
  const target = state.players.find((entry) => entry.id === request.targetPlayerId);
  const validationError = getReviveValidationError(state, request, player, target);
  if (validationError || !player || !target) {
    return appendEvent(state, {
      type: "reviveRejected",
      playerId: request.playerId,
      targetPlayerId: request.targetPlayerId,
      sequence: request.sequence,
      reason: validationError ?? "invalid-revive",
    });
  }

  const revivedHealth = Math.max(1, Math.round(target.maxHealth * state.config.reviveHealthRatio));
  const revivedPoise = Math.max(0, Math.round(target.maxPoise * 0.5));
  const players = state.players.map((entry) => {
    if (entry.id === player.id) {
      return {
        ...entry,
        lastProcessedReviveSequence: request.sequence,
      };
    }
    if (entry.id === target.id) {
      return {
        ...entry,
        health: revivedHealth,
        poise: revivedPoise,
        status: "alive" as const,
        moveX: 0,
        moveY: 0,
        control: createEmptyPlayerControlState(),
        downedBy: null,
        downedAtMs: null,
        reviveAvailableAtMs: null,
        spectatingAtMs: null,
      };
    }
    return entry;
  });
  const next = appendEvent(
    {
      ...state,
      players,
    },
    {
      type: "playerRevived",
      playerId: player.id,
      targetPlayerId: target.id,
      sequence: request.sequence,
      healthRestored: revivedHealth,
    },
  );
  return withTelemetry(next);
}

export function interactAuthoritativePoi(
  state: AuthoritativeMatchState,
  request: AuthoritativePoiInteractionRequest,
): AuthoritativeMatchState {
  const player = state.players.find((entry) => entry.id === request.playerId);
  const opportunity = state.opportunityStates.find(
    (entry) => entry.id === request.poiId || entry.poiId === request.poiId,
  );
  const validationError = getPoiInteractionValidationError(state, request, player, opportunity);
  if (validationError || !player || !opportunity) {
    return appendEvent(state, {
      type: "opportunityRejected",
      playerId: request.playerId,
      poiId: request.poiId,
      opportunityId: opportunity?.id,
      sequence: request.sequence,
      reason: validationError ?? "invalid-opportunity",
    });
  }

  const rewardOffer = createServerRewardOfferForOpportunity(state, player, opportunity);
  const applied = shouldDeferOpportunityEffectToRewardOffer(opportunity.rewardEffect)
    ? createAppliedServerOpportunityReward(player)
    : applyServerOpportunityReward(player, opportunity.rewardEffect, state.serverTimeMs);
  const rewardedPlayer = rewardOffer
    ? {
        ...applied.player,
        pendingRewardOffer: rewardOffer,
      }
    : applied.player;
  const players = state.players.map((entry) =>
    entry.id === player.id
      ? {
          ...rewardedPlayer,
          lastProcessedPoiSequence: request.sequence,
        }
      : entry,
  );
  const opportunityStates = state.opportunityStates.map((entry) =>
    entry.id === opportunity.id
      ? {
          ...entry,
          status: "claimed" as const,
          ownerTeamId: player.teamId,
          ownerPlayerId: player.id,
          claimedByPlayerId: player.id,
          claimedAtMs: state.serverTimeMs,
          lastUpdatedAtMs: state.serverTimeMs,
        }
      : entry,
  );
  const next = appendEvent(
    {
      ...state,
      players,
      opportunityStates,
    },
    {
      type: "opportunityClaimed",
      playerId: player.id,
      poiId: opportunity.poiId ?? undefined,
      opportunityId: opportunity.id,
      sequence: request.sequence,
      itemId: applied.itemId,
      healthRestored: applied.healthRestored,
      qiRestored: applied.qiRestored,
      poiseRestored: applied.poiseRestored,
      offerId: rewardOffer?.id,
    },
  );
  if (rewardOffer) {
    return withTelemetry(
      appendEvent(next, {
        type: "rewardOffered",
        playerId: player.id,
        opportunityId: opportunity.id,
        offerId: rewardOffer.id,
      }),
    );
  }
  return withTelemetry(next);
}

export function claimAuthoritativeReward(
  state: AuthoritativeMatchState,
  request: AuthoritativeRewardClaimRequest,
): AuthoritativeMatchState {
  const player = state.players.find((entry) => entry.id === request.playerId);
  const offer = player?.pendingRewardOffer ?? null;
  const option = offer?.options.find((entry) => entry.id === request.optionId) ?? null;
  const validationError = getRewardClaimValidationError(request, player, offer, option);
  if (validationError || !player || !offer || !option) {
    return appendEvent(state, {
      type: "rewardRejected",
      playerId: request.playerId,
      sequence: request.sequence,
      offerId: request.offerId,
      optionId: request.optionId,
      reason: validationError ?? "invalid-reward",
    });
  }

  const applied = applyServerRewardOfferOption(player, offer, option, request.replaceSlot, state.serverTimeMs);
  if (applied.reason) {
    return appendEvent(state, {
      type: "rewardRejected",
      playerId: request.playerId,
      sequence: request.sequence,
      offerId: request.offerId,
      optionId: request.optionId,
      reason: applied.reason,
    });
  }

  const players = state.players.map((entry) =>
    entry.id === player.id
      ? {
          ...applied.player,
          pendingRewardOffer: null,
          lastProcessedRewardSequence: request.sequence,
        }
      : entry,
  );
  return withTelemetry(
    appendEvent(
      {
        ...state,
        players,
      },
      {
        type: "rewardClaimed",
        playerId: player.id,
        sequence: request.sequence,
        offerId: offer.id,
        optionId: option.id,
        rewardOfferKind: offer.kind,
        rewardOfferLabel: offer.label,
        rewardOptionKind: option.kind,
        rewardOptionLabel: option.label,
        replacementRequired: isServerRewardOptionReplacementDecisionRequired(player, option),
        replaceSlot: request.replaceSlot,
        skillId: applied.skillId,
        healthRestored: applied.healthRestored,
        qiRestored: applied.qiRestored,
        poiseRestored: applied.poiseRestored,
      },
    ),
  );
}

export function tickAuthoritativeMatch(state: AuthoritativeMatchState, deltaMs: number): AuthoritativeMatchState {
  const tickMs = 1000 / state.config.tickRateHz;
  const clampedDeltaMs = clamp(finiteOr(deltaMs, tickMs), 0, tickMs * 4);
  const serverTimeMs = state.serverTimeMs + clampedDeltaMs;
  const safeZone = getSafeZoneSnapshot(
    createSafeZoneState(state.safeZoneConfig, state.safeZoneStartedAtMs),
    serverTimeMs,
  );
  const inputByPlayer = groupInputsByPlayer(state.pendingInputs);
  let nextState: AuthoritativeMatchState = {
    ...state,
    tick: state.tick + 1,
    serverTimeMs,
    pendingInputs: [],
  };

  let players = state.players.map((player) => {
    const inputs = inputByPlayer.get(player.id) ?? [];
    const inputApplied = applyQueuedInputs(player, inputs, serverTimeMs);
    const moved = regenerateServerPlayerResources(movePlayer(inputApplied, nextState, clampedDeltaMs), clampedDeltaMs);
    const damagePerSecond =
      moved.status === "alive"
        ? getSafeZoneDamagePerSecond(safeZone, moved.x, moved.y) * state.config.circleDamageScale
        : 0;
    const health = Math.max(0, moved.health - (damagePerSecond * clampedDeltaMs) / 1000);
    if (moved.status === "alive" && health <= 0) {
      const downed = createDownedServerPlayer(
        {
          ...moved,
          health,
        },
        "circle",
        serverTimeMs,
        state.config,
      );
      nextState = appendEvent(nextState, {
        type: "playerDowned",
        playerId: moved.id,
        reason: "circle",
      });
      return downed;
    }
    return { ...moved, health };
  });

  const skillEffects = updateActiveServerSkillEffects(nextState, players);
  players = skillEffects.players;
  nextState = {
    ...nextState,
    enemies: skillEffects.enemies,
    lootDrops: skillEffects.lootDrops,
    activeSkillEffects: skillEffects.activeSkillEffects,
  };
  for (const event of skillEffects.events) {
    nextState = appendEvent(nextState, event);
  }

  const combat = updateServerEnemiesAndPlayers(nextState, players, clampedDeltaMs);
  players = combat.players;
  nextState = {
    ...nextState,
    enemies: combat.enemies,
    lootDrops: [...nextState.lootDrops, ...combat.lootDrops],
  };
  for (const event of combat.events) {
    nextState = appendEvent(nextState, event);
  }

  const spectatorUpdate = updateDownedSpectators(players, nextState);
  players = spectatorUpdate.players;
  for (const event of spectatorUpdate.events) {
    nextState = appendEvent(nextState, event);
  }

  const opportunityUpdate = updateServerOpportunityExpirations(nextState);
  nextState = {
    ...nextState,
    opportunityStates: opportunityUpdate.opportunityStates,
  };
  for (const event of opportunityUpdate.events) {
    nextState = appendEvent(nextState, event);
  }

  const { poiStates, events } = updateServerPoiStates(nextState, players);
  nextState = {
    ...nextState,
    players,
    poiStates,
  };
  for (const event of events) {
    nextState = appendEvent(nextState, event);
  }
  return withTelemetry(nextState);
}

export function createAuthoritativeSnapshot(state: AuthoritativeMatchState): AuthoritativeServerSnapshot {
  const revivePressure = createAuthoritativeRevivePressureSummary(state);
  const snapshot: AuthoritativeServerSnapshot = {
    matchId: state.matchId,
    seed: state.seed,
    status: getAuthoritativeMatchLifecycleStatus(state),
    readyPlayerIds: getAuthoritativeMatchReadySummary(state).readyPlayerIds,
    tick: state.tick,
    serverTimeMs: state.serverTimeMs,
    players: state.players.map((player) => ({
      ...player,
      skillBar: [...player.skillBar],
      skillLevels: { ...player.skillLevels },
      skillCooldowns: [...player.skillCooldowns],
      inventory: player.inventory.map((item) => ({ ...item })),
      buffs: { ...player.buffs },
      skillEffects: { ...player.skillEffects },
      control: { ...player.control },
      action: { ...player.action },
      progression: cloneServerPlayerProgression(player.progression),
      skillRewardStats: { ...player.skillRewardStats },
      skillRewardOfferHistory: { ...player.skillRewardOfferHistory },
      pendingRewardOffer: cloneServerRewardOffer(player.pendingRewardOffer),
      rewardStats: { ...player.rewardStats },
    })),
    enemies: state.enemies.map((enemy) => ({ ...enemy, control: { ...enemy.control } })),
    lootDrops: state.lootDrops.map((drop) => ({ ...drop })),
    activeSkillEffects: state.activeSkillEffects.map((effect) => ({
      ...effect,
      attackSpec: effect.attackSpec ? { ...effect.attackSpec } : null,
    })),
    safeZone: getMatchSafeZoneSnapshot(state),
    poiStates: state.poiStates.map((poi) => ({ ...poi, occupantPlayerIds: [...poi.occupantPlayerIds] })),
    opportunityStates: state.opportunityStates.map((opportunity) => ({
      ...opportunity,
      rewardEffect: { ...opportunity.rewardEffect },
    })),
    nightlord: { ...state.nightlord, selectedNodeIds: [...state.nightlord.selectedNodeIds] },
    calamity: { ...state.calamity, affixIds: [...state.calamity.affixIds] },
    mapMutation: cloneActiveMapMutation(state.mapMutation),
    telemetry: { ...state.telemetry },
    nightlordCoopScaling: createAuthoritativeNightlordCoopScalingSummary(state),
    rewardSummary: createAuthoritativeMatchRewardSummary(state),
  };
  return revivePressure.downedCount > 0 ? { ...snapshot, revivePressure } : snapshot;
}

function applyQueuedInputs(
  player: ServerPlayerState,
  inputs: readonly AuthoritativePlayerInput[],
  nowMs: number,
): ServerPlayerState {
  return inputs
    .filter((input) => input.sequence > player.lastProcessedInputSequence)
    .sort((a, b) => a.sequence - b.sequence)
    .reduce((next, input) => {
      const axis = normalizeAxis(input.moveX, input.moveY);
      const aimAngle =
        typeof input.aimAngle === "number" && Number.isFinite(input.aimAngle) ? input.aimAngle : next.aimAngle;
      const action = getNextServerPlayerActionState(next, input, axis, aimAngle, nowMs);
      return {
        ...next,
        moveX: action.isGuarding ? 0 : axis.x,
        moveY: action.isGuarding ? 0 : axis.y,
        aimAngle,
        action,
        skillEffects:
          input.dash === true && canServerPlayerDash(next, nowMs)
            ? {
                ...next.skillEffects,
                invulnerableUntilMs: Math.max(
                  next.skillEffects.invulnerableUntilMs,
                  nowMs + PlayerConfig.invulnerableMs,
                ),
              }
            : next.skillEffects,
        lastProcessedInputSequence: input.sequence,
      };
    }, player);
}

function movePlayer(player: ServerPlayerState, state: AuthoritativeMatchState, deltaMs: number): ServerPlayerState {
  if (player.status !== "alive") return player;
  if (state.serverTimeMs < player.action.dashUntilMs) {
    const distance = PlayerConfig.dashSpeed * (deltaMs / 1000);
    const nextPoint = constrainServerMovement(state, player, {
      x: player.x + player.action.dashX * distance,
      y: player.y + player.action.dashY * distance,
    });
    return {
      ...player,
      x: nextPoint.x,
      y: nextPoint.y,
      moveX: player.action.dashX,
      moveY: player.action.dashY,
    };
  }
  if (state.serverTimeMs < player.control.immobilizedUntilMs) {
    return {
      ...player,
      moveX: 0,
      moveY: 0,
    };
  }
  if (player.action.isGuarding) {
    return {
      ...player,
      moveX: 0,
      moveY: 0,
    };
  }
  const axis = normalizeAxis(player.moveX, player.moveY);
  const speedMultiplier =
    (1 + getActiveServerSpeedBonus(player, state.serverTimeMs)) *
    getActivePlayerMoveSpeedMultiplier(player, state.serverTimeMs);
  const distance = state.config.playerSpeed * speedMultiplier * (deltaMs / 1000);
  const nextPoint = constrainServerMovement(state, player, {
    x: player.x + axis.x * distance,
    y: player.y + axis.y * distance,
  });
  return {
    ...player,
    x: nextPoint.x,
    y: nextPoint.y,
  };
}

function constrainServerMovement(
  state: AuthoritativeMatchState,
  from: TileCollisionPoint,
  to: TileCollisionPoint,
): TileCollisionPoint {
  const boundedFrom = clampTileCollisionPointToBounds(from, state.arenaBounds);
  const boundedTo = clampTileCollisionPointToBounds(to, state.arenaBounds);
  return resolveTileCollisionMovement(state.navigationGrid, boundedFrom, boundedTo);
}

function constrainServerSpawnPoint(
  state: AuthoritativeMatchState,
  point: TileCollisionPoint,
  maxRadius = 384,
): TileCollisionPoint {
  const bounded = clampTileCollisionPointToBounds(point, state.arenaBounds);
  const walkable = findNearestTileCollisionWalkablePoint(state.navigationGrid, bounded, { maxRadius });
  return walkable ? clampTileCollisionPointToBounds(walkable, state.arenaBounds) : bounded;
}

function getNextServerPlayerActionState(
  player: ServerPlayerState,
  input: AuthoritativePlayerInput,
  axis: ServerPoint,
  aimAngle: number,
  nowMs: number,
): ServerPlayerActionState {
  let action: ServerPlayerActionState = {
    ...player.action,
    isGuarding:
      player.action.isGuarding &&
      nowMs >= player.action.dashUntilMs &&
      nowMs >= player.control.immobilizedUntilMs &&
      nowMs >= player.control.attackDisabledUntilMs,
  };

  if (input.guard === true && canServerPlayerGuard(player, nowMs)) {
    if (!action.isGuarding) {
      action = {
        ...action,
        isGuarding: true,
        guardStartedAtMs: nowMs,
        parryWindowUntilMs: nowMs + GuardConfig.parryWindowMs,
      };
    }
  } else if (input.guard === false || input.dash === true || !canServerPlayerGuard(player, nowMs)) {
    action = {
      ...action,
      isGuarding: false,
      guardStartedAtMs: null,
    };
  }

  if (input.dash === true && canServerPlayerDash(player, nowMs)) {
    const dashAxis =
      axis.x * axis.x + axis.y * axis.y > 0
        ? axis
        : {
            x: Math.cos(aimAngle),
            y: Math.sin(aimAngle),
          };
    const normalizedDash = normalizeAxis(dashAxis.x, dashAxis.y);
    action = {
      ...action,
      dashX: normalizedDash.x,
      dashY: normalizedDash.y,
      dashUntilMs: nowMs + PlayerConfig.dashDuration,
      dashSkillDamageUntilMs:
        getServerProgression(player).runTreasureDashSkillDamageBonus > 0
          ? Math.max(action.dashSkillDamageUntilMs, nowMs + 1600)
          : action.dashSkillDamageUntilMs,
      isGuarding: false,
      guardStartedAtMs: null,
      counterUntilMs: Math.max(action.counterUntilMs, nowMs + PlayerConfig.counterWindowMs),
    };
  }

  return action;
}

function canServerPlayerDash(player: ServerPlayerState, nowMs: number): boolean {
  return (
    player.status === "alive" &&
    nowMs >= player.action.dashUntilMs &&
    nowMs >= player.control.immobilizedUntilMs &&
    nowMs >= player.control.attackDisabledUntilMs
  );
}

function canServerPlayerGuard(player: ServerPlayerState, nowMs: number): boolean {
  return (
    player.status === "alive" &&
    nowMs >= player.action.dashUntilMs &&
    nowMs >= player.control.immobilizedUntilMs &&
    nowMs >= player.control.attackDisabledUntilMs
  );
}

function regenerateServerPlayerResources(player: ServerPlayerState, deltaMs: number): ServerPlayerState {
  if (player.status !== "alive") return player;
  const progression = getServerProgression(player);
  const regenerated = applyPlayerRegeneration(
    {
      qi: player.qi,
      maxQi: player.maxQi,
      qiRegenMultiplier: 1,
      sectQiRegenBonus: progression.sectQiRegenBonus,
      relicQiRegenBonus: progression.relicQiRegenBonus,
      insightQiRegenBonus: progression.insightQiRegenBonus,
      poise: player.poise,
      maxPoise: player.maxPoise,
    },
    deltaMs,
  );
  return {
    ...player,
    qi: regenerated.qi,
    poise: regenerated.poise,
  };
}

function updateServerEnemiesAndPlayers(
  state: AuthoritativeMatchState,
  players: readonly ServerPlayerState[],
  deltaMs: number,
): {
  players: ServerPlayerState[];
  enemies: ServerEnemyState[];
  lootDrops: ServerLootDropState[];
  events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">>;
} {
  const events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">> = [];
  const lootDrops: ServerLootDropState[] = [];
  let nextPlayers = players.map((player) => ({ ...player }));
  const enemies = state.enemies.map((enemy) => {
    if (enemy.status === "dead") return enemy;
    const bossPhase =
      enemy.kind === "boss" ? getNightlordBossPhase(state.nightlord.id, enemy.health, enemy.maxHealth) : null;
    if (bossPhase !== null && bossPhase !== enemy.bossPhase) {
      events.push({
        type: "nightlordPhaseChanged",
        enemyId: enemy.id,
        nightlordId: state.nightlord.id,
        bossPhase,
      });
    }
    const bossRuntime = bossPhase === null ? null : getNightlordBossPhaseRuntime(state.nightlord.id, bossPhase);

    const target = findEnemyTarget(enemy, nextPlayers, state.config);
    if (!target) {
      return {
        ...enemy,
        bossPhase,
        poise: getEnemyPoiseAfterRegen(enemy.poise, enemy.maxPoise, deltaMs),
        status: "idle" as const,
        targetPlayerId: null,
        lastUpdatedAtMs: state.serverTimeMs,
      };
    }

    const config = EnemyConfigs[enemy.kind];
    const angle = Math.atan2(target.y - enemy.y, target.x - enemy.x);
    const distanceToTarget = Math.hypot(target.x - enemy.x, target.y - enemy.y);
    const canAttack =
      distanceToTarget <= config.attackRange + 18 &&
      state.serverTimeMs >= enemy.nextAttackAtMs &&
      state.serverTimeMs >= enemy.control.attackDisabledUntilMs;
    if (canAttack) {
      const usesShockwave =
        bossRuntime !== null &&
        seededUnit(`${state.seed}:${state.tick}:${enemy.id}:shockwave`) < bossRuntime.shockwaveChance;
      const rawDamage = Math.round(config.attackDamage * state.config.enemyDamageScale * (usesShockwave ? 1.25 : 1));
      const hit = resolveServerEnemyAttackAgainstPlayer(state, nextPlayers, enemy, target, rawDamage, lootDrops);
      nextPlayers = hit.players;
      events.push(...hit.events);
      const resolvedEnemy = hit.enemy;
      return {
        ...resolvedEnemy,
        bossPhase,
        status: resolvedEnemy.status === "dead" ? ("dead" as const) : ("recover" as const),
        targetPlayerId: resolvedEnemy.status === "dead" ? null : target.id,
        facing: angle,
        nextAttackAtMs:
          state.serverTimeMs +
          config.windupMs +
          config.recoverMs +
          scaleCalamityAttackDelayMs(
            state.config.enemyAttackCooldownMs *
              (bossRuntime?.attackDelayMultiplier ?? 1) *
              (bossRuntime ? getNightlordCoopBossAttackDelayMultiplier(state.players.length, state.config) : 1),
            state.calamity,
          ),
        lastUpdatedAtMs: state.serverTimeMs,
      };
    }

    const moveAngle = getEnemyChaseMoveAngle({
      kind: enemy.kind,
      facing: angle,
      distance: distanceToTarget,
      attackRange: config.attackRange,
      isFlanking: false,
      flankAngle: 0,
    });
    const speedMultiplier =
      getActiveEnemyMoveSpeedMultiplier(enemy, state.serverTimeMs) * (bossRuntime?.chaseSpeedMultiplier ?? 1);
    const moved =
      state.serverTimeMs < enemy.control.immobilizedUntilMs
        ? enemy
        : moveEnemy(enemy, moveAngle, config.speed * speedMultiplier, state, deltaMs);
    return {
      ...moved,
      bossPhase,
      poise: getEnemyPoiseAfterRegen(enemy.poise, enemy.maxPoise, deltaMs),
      status: "chase" as const,
      targetPlayerId: target.id,
      facing: angle,
      lastUpdatedAtMs: state.serverTimeMs,
    };
  });

  return { players: nextPlayers, enemies, lootDrops, events };
}

function resolveServerEnemyAttackAgainstPlayer(
  state: AuthoritativeMatchState,
  players: readonly ServerPlayerState[],
  enemy: ServerEnemyState,
  target: ServerPlayerState,
  rawDamage: number,
  lootDrops: ServerLootDropState[],
): {
  players: ServerPlayerState[];
  enemy: ServerEnemyState;
  events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">>;
} {
  const events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">> = [];
  const nowMs = state.serverTimeMs;

  if (nowMs < target.skillEffects.invulnerableUntilMs) {
    return {
      players: players.map((player) =>
        player.id === target.id
          ? {
              ...player,
              action: {
                ...player.action,
                counterUntilMs: Math.max(player.action.counterUntilMs, nowMs + PlayerConfig.counterWindowMs),
              },
            }
          : player,
      ),
      enemy,
      events: [
        {
          type: "playerDodged",
          playerId: target.id,
          enemyId: enemy.id,
        },
      ],
    };
  }

  if (isServerPlayerGuardingAttack(target, enemy, nowMs)) {
    const parried = nowMs < target.action.parryWindowUntilMs;
    const guardPoiseDamage = getServerGuardPoiseDamage(enemy, parried);
    const counter = getServerGuardCounterDamage(enemy, target, nowMs, parried);
    const counterHealth = Math.max(0, enemy.health - counter.damage);
    const counterPoise = Math.max(0, enemy.poise - counter.poiseDamage);
    const killed = counterHealth <= 0;
    const nextEnemy: ServerEnemyState = {
      ...enemy,
      health: counterHealth,
      poise: counterPoise,
      status: killed ? "dead" : enemy.status,
      targetPlayerId: killed ? null : enemy.targetPlayerId,
      lastHitByPlayerId: target.id,
      lastUpdatedAtMs: nowMs,
    };
    if (counter.damage > 0) {
      events.push({
        type: "enemyHit",
        playerId: target.id,
        enemyId: enemy.id,
        damage: counter.damage,
      });
    }
    events.push({
      type: parried ? "playerParried" : "playerGuarded",
      playerId: target.id,
      enemyId: enemy.id,
      damage: 0,
      poiseRestored: -guardPoiseDamage,
    });
    if (killed) {
      events.push({
        type: "enemyKilled",
        playerId: target.id,
        enemyId: enemy.id,
      });
      const lootDrop = createLootDropForEnemy(state, enemy, target.id, lootDrops.length);
      if (lootDrop) {
        lootDrops.push(lootDrop);
        events.push({
          type: "lootDropped",
          playerId: target.id,
          enemyId: enemy.id,
          lootDropId: lootDrop.id,
        });
      }
    }
    return {
      players: players.map((player) =>
        player.id === target.id
          ? {
              ...player,
              poise: Math.max(0, player.poise - guardPoiseDamage),
              action: {
                ...player.action,
                counterUntilMs: Math.max(player.action.counterUntilMs, nowMs + GuardConfig.parryWindowMs),
              },
            }
          : player,
      ),
      enemy: nextEnemy,
      events,
    };
  }

  const damage = getIncomingServerDamage(target, rawDamage, nowMs);
  return {
    players: damageServerPlayer(players, target.id, damage, enemy.id, nowMs, state.config, events),
    enemy,
    events: [
      ...events,
      {
        type: "playerHit",
        playerId: target.id,
        enemyId: enemy.id,
        damage,
      },
    ],
  };
}

function isServerPlayerGuardingAttack(player: ServerPlayerState, enemy: ServerEnemyState, nowMs: number): boolean {
  if (!player.action.isGuarding || player.action.guardStartedAtMs === null || nowMs < player.action.guardStartedAtMs) {
    return false;
  }
  const attackDirection = Math.atan2(enemy.y - player.y, enemy.x - player.x);
  return isAttackGuarded(player.aimAngle, attackDirection);
}

function getServerGuardPoiseDamage(enemy: ServerEnemyState, parried: boolean): number {
  const base =
    enemy.kind === "boss" || enemy.bossPhase !== null
      ? GuardConfig.brutePoiseDamage * 1.5
      : enemy.kind === "brute"
        ? GuardConfig.brutePoiseDamage
        : GuardConfig.raiderPoiseDamage;
  return Math.round(base * (parried ? 0.35 : 1));
}

function getServerGuardCounterDamage(
  enemy: ServerEnemyState,
  player: ServerPlayerState,
  nowMs: number,
  parried: boolean,
): { damage: number; poiseDamage: number } {
  const isHeavyEnemy = enemy.kind === "boss" || enemy.bossPhase !== null || enemy.kind === "brute";
  const baseDamage = isHeavyEnemy ? GuardConfig.bruteCounterDamage * 2 : GuardConfig.raiderCounterDamage;
  const basePoise = isHeavyEnemy ? GuardConfig.bruteCounterPoise * 2 : GuardConfig.raiderCounterPoise;
  const parryDamage = parried ? GuardConfig.parryCounterDamageMultiplier : 1;
  const parryPoise = parried ? GuardConfig.parryPoiseDamageMultiplier : 1;
  const damageMultiplier = getServerOutgoingDamageMultiplier(player, nowMs, "guardCounter");
  const insightCounterBonus = 1 + getServerProgression(player).insightGuardCounterDamageBonus;
  return {
    damage: Math.round(baseDamage * parryDamage * insightCounterBonus * damageMultiplier),
    poiseDamage: Math.round(basePoise * parryPoise),
  };
}

function damageServerPlayer(
  players: readonly ServerPlayerState[],
  playerId: string,
  damage: number,
  enemyId: string,
  nowMs: number,
  config: AuthoritativeMatchConfig,
  events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">>,
): ServerPlayerState[] {
  return players.map((player) => {
    if (player.id !== playerId || player.status !== "alive") return player;

    const health = Math.max(0, player.health - damage);
    const damagedPlayer = damage > 0 ? { ...player, health, lastDamageTakenAtMs: nowMs } : { ...player, health };
    if (health <= 0) {
      events.push({
        type: "playerDowned",
        playerId: player.id,
        enemyId,
        reason: "enemy",
      });
      return createDownedServerPlayer(damagedPlayer, "enemy", nowMs, config);
    }
    return damagedPlayer;
  });
}

function createDownedServerPlayer(
  player: ServerPlayerState,
  downedBy: NonNullable<ServerPlayerState["downedBy"]>,
  nowMs: number,
  config: AuthoritativeMatchConfig,
): ServerPlayerState {
  return {
    ...player,
    health: 0,
    status: "downed",
    moveX: 0,
    moveY: 0,
    control: createEmptyPlayerControlState(),
    downedBy,
    downedAtMs: nowMs,
    reviveAvailableAtMs: nowMs + config.reviveDelayMs,
    spectatingAtMs: nowMs + config.downedSpectateAfterMs,
  };
}

function updateDownedSpectators(
  players: readonly ServerPlayerState[],
  state: AuthoritativeMatchState,
): {
  players: ServerPlayerState[];
  events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">>;
} {
  const events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">> = [];
  const nextPlayers = players.map((player) => {
    if (player.status !== "downed" || player.spectatingAtMs === null || state.serverTimeMs < player.spectatingAtMs) {
      return player;
    }
    events.push({
      type: "playerSpectating",
      playerId: player.id,
      reason: player.downedBy ?? "downed-timeout",
    });
    return {
      ...player,
      status: "spectating" as const,
      health: 0,
      moveX: 0,
      moveY: 0,
      control: createEmptyPlayerControlState(),
    };
  });
  return { players: nextPlayers, events };
}

interface ResolveServerPlayerAttackDamageOptions {
  players: readonly ServerPlayerState[];
  attacker: ServerPlayerState;
  origin: ServerPoint;
  facing: number;
  attackSpec: AttackSpec;
  damage: number;
  poiseDamage: number;
  sequence?: number;
  skillId?: SkillId;
  effectId?: string;
  tickIndex?: number;
  config: AuthoritativeMatchConfig;
  nowMs: number;
}

function resolveServerPlayerAttackDamage(options: ResolveServerPlayerAttackDamageOptions): {
  players: ServerPlayerState[];
  events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">>;
  totalDamageDealt: number;
} {
  const hitPlayerIds = getAttackHitPlayerIds(
    options.players,
    options.attacker,
    options.origin,
    options.facing,
    options.attackSpec,
    options.config,
  );
  const events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">> = [];
  let totalDamageDealt = 0;
  const rawDamage = Math.max(0, options.damage * options.config.pvpDamageScale);
  const rawPoiseDamage = Math.max(0, options.poiseDamage * options.config.pvpDamageScale);
  const skillControl = options.skillId ? getServerSkillControlSpec(options.skillId, options.nowMs) : null;

  const players = options.players.map((player) => {
    if (!hitPlayerIds.has(player.id) || player.status !== "alive") return player;

    const defended = getServerPlayerDefendedAttackResult(
      player,
      options.attacker,
      rawDamage,
      rawPoiseDamage,
      options.nowMs,
    );
    if (defended) {
      events.push({
        type: defended.eventType,
        playerId: player.id,
        attackerPlayerId: options.attacker.id,
        sequence: options.sequence,
        skillId: options.skillId,
        effectId: options.effectId,
        tickIndex: options.tickIndex,
        damage: 0,
      });
      return defended.player;
    }

    const damage = getIncomingServerDamage(player, rawDamage, options.nowMs);
    const health = Math.max(0, player.health - damage);
    const poise = Math.max(0, player.poise - rawPoiseDamage);
    const downed = health <= 0;
    const control = !downed && skillControl ? applyServerPlayerControl(player.control, skillControl) : player.control;
    totalDamageDealt += Math.max(0, player.health - health);
    events.push({
      type: "playerHit",
      playerId: player.id,
      attackerPlayerId: options.attacker.id,
      sequence: options.sequence,
      skillId: options.skillId,
      effectId: options.effectId,
      tickIndex: options.tickIndex,
      damage,
    });

    if (!downed && skillControl) {
      events.push({
        type: "playerControlled",
        playerId: player.id,
        attackerPlayerId: options.attacker.id,
        sequence: options.sequence,
        skillId: options.skillId,
        effectId: options.effectId,
        tickIndex: options.tickIndex,
        durationMs: Math.max(
          0,
          Math.max(control.moveSpeedMultiplierUntilMs, control.immobilizedUntilMs, control.attackDisabledUntilMs) -
            options.nowMs,
        ),
      });
    }

    if (downed) {
      events.push({
        type: "playerDowned",
        playerId: player.id,
        attackerPlayerId: options.attacker.id,
        sequence: options.sequence,
        skillId: options.skillId,
        effectId: options.effectId,
        tickIndex: options.tickIndex,
        reason: "player",
      });
    }

    const damagedPlayer = {
      ...player,
      health,
      poise,
      control,
      lastDamageTakenAtMs: damage > 0 ? options.nowMs : player.lastDamageTakenAtMs,
    };
    return downed ? createDownedServerPlayer(damagedPlayer, "player", options.nowMs, options.config) : damagedPlayer;
  });

  return { players, events, totalDamageDealt };
}

function getServerPlayerDefendedAttackResult(
  player: ServerPlayerState,
  attacker: ServerPlayerState,
  rawDamage: number,
  rawPoiseDamage: number,
  nowMs: number,
): { player: ServerPlayerState; eventType: "playerDodged" | "playerGuarded" | "playerParried" } | null {
  if (nowMs < player.skillEffects.invulnerableUntilMs) {
    return {
      player: {
        ...player,
        action: {
          ...player.action,
          counterUntilMs: Math.max(player.action.counterUntilMs, nowMs + PlayerConfig.counterWindowMs),
        },
      },
      eventType: "playerDodged",
    };
  }

  if (!isServerPlayerGuardingPlayerAttack(player, attacker, nowMs)) return null;
  const parried = nowMs < player.action.parryWindowUntilMs;
  return {
    player: {
      ...player,
      poise: Math.max(
        0,
        player.poise - Math.max(GuardConfig.raiderPoiseDamage, rawPoiseDamage * (parried ? 0.15 : 0.35)),
      ),
      action: {
        ...player.action,
        counterUntilMs: Math.max(player.action.counterUntilMs, nowMs + GuardConfig.parryWindowMs),
      },
    },
    eventType: parried ? "playerParried" : "playerGuarded",
  };
}

function isServerPlayerGuardingPlayerAttack(
  player: ServerPlayerState,
  attacker: ServerPlayerState,
  nowMs: number,
): boolean {
  if (!player.action.isGuarding || player.action.guardStartedAtMs === null || nowMs < player.action.guardStartedAtMs) {
    return false;
  }
  const attackDirection = Math.atan2(attacker.y - player.y, attacker.x - player.x);
  return isAttackGuarded(player.aimAngle, attackDirection);
}

function findEnemyTarget(
  enemy: ServerEnemyState,
  players: readonly ServerPlayerState[],
  config: AuthoritativeMatchConfig,
): ServerPlayerState | null {
  const alive = players.filter((player) => player.status === "alive");
  if (alive.length === 0) return null;

  const currentTarget = alive.find((player) => player.id === enemy.targetPlayerId);
  if (
    currentTarget &&
    Math.hypot(currentTarget.x - enemy.homeX, currentTarget.y - enemy.homeY) <= config.enemyLeashRange
  ) {
    return currentTarget;
  }

  const candidates = alive
    .map((player) => ({
      player,
      distanceToEnemy: Math.hypot(player.x - enemy.x, player.y - enemy.y),
      distanceToHome: Math.hypot(player.x - enemy.homeX, player.y - enemy.homeY),
    }))
    .filter(
      (entry) => entry.distanceToEnemy <= config.enemyAggroRange || entry.distanceToHome <= config.enemyLeashRange,
    )
    .sort((a, b) => a.distanceToEnemy - b.distanceToEnemy);
  return candidates[0]?.player ?? null;
}

function moveEnemy(
  enemy: ServerEnemyState,
  angle: number,
  speed: number,
  state: AuthoritativeMatchState,
  deltaMs: number,
): ServerEnemyState {
  const distance = speed * (deltaMs / 1000);
  const nextPoint = constrainServerMovement(state, enemy, {
    x: enemy.x + Math.cos(angle) * distance,
    y: enemy.y + Math.sin(angle) * distance,
  });
  return {
    ...enemy,
    x: nextPoint.x,
    y: nextPoint.y,
  };
}

function getActiveEnemyMoveSpeedMultiplier(enemy: ServerEnemyState, nowMs: number): number {
  return nowMs < enemy.control.moveSpeedMultiplierUntilMs ? clamp(enemy.control.moveSpeedMultiplier, 0, 1) : 1;
}

function getActivePlayerMoveSpeedMultiplier(player: ServerPlayerState, nowMs: number): number {
  return nowMs < player.control.moveSpeedMultiplierUntilMs ? clamp(player.control.moveSpeedMultiplier, 0, 1) : 1;
}

function updateActiveServerSkillEffects(
  state: AuthoritativeMatchState,
  players: readonly ServerPlayerState[],
): {
  players: ServerPlayerState[];
  enemies: ServerEnemyState[];
  lootDrops: ServerLootDropState[];
  activeSkillEffects: ServerActiveSkillEffectState[];
  events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">>;
} {
  let nextPlayers = players.map((player) => ({ ...player }));
  let nextEnemies = state.enemies.map((enemy) => ({ ...enemy, control: { ...enemy.control } }));
  let nextLootDrops = state.lootDrops.map((drop) => ({ ...drop }));
  const nextEffects: ServerActiveSkillEffectState[] = [];
  const events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">> = [];

  for (const effect of state.activeSkillEffects) {
    const owner = nextPlayers.find((player) => player.id === effect.ownerPlayerId);
    if (!owner || owner.status !== "alive" || state.serverTimeMs > effect.expiresAtMs) continue;

    let nextEffect: ServerActiveSkillEffectState = {
      ...effect,
      attackSpec: effect.attackSpec ? { ...effect.attackSpec } : null,
    };
    if (state.serverTimeMs >= effect.nextTickAtMs) {
      const origin = effect.followOwner ? owner : effect;
      nextEffect = {
        ...nextEffect,
        x: origin.x,
        y: origin.y,
        tickIndex: effect.tickIndex + 1,
        nextTickAtMs: effect.nextTickAtMs + effect.tickIntervalMs,
      };

      if (effect.kind === "healOverTime") {
        const healed = healServerPlayer(nextPlayers, owner.id, effect.healPerTick, effect.skillId, events);
        nextPlayers = healed.players;
        events.push({
          type: "skillTick",
          playerId: owner.id,
          skillId: effect.skillId,
          effectId: effect.id,
          tickIndex: nextEffect.tickIndex,
          x: owner.x,
          y: owner.y,
          healthRestored: healed.healthRestored,
        });
      } else if (effect.kind === "attackArea" && effect.attackSpec) {
        if (effect.healPerTick > 0) {
          const healed = healServerPlayer(nextPlayers, owner.id, effect.healPerTick, effect.skillId, events);
          nextPlayers = healed.players;
        }
        const result = resolveServerSkillEffectAttackTick(
          state,
          nextPlayers,
          nextEnemies,
          nextLootDrops,
          effect,
          origin,
          owner,
          nextEffect.tickIndex,
        );
        nextPlayers = result.players;
        nextEnemies = result.enemies;
        nextLootDrops = result.lootDrops;
        events.push(...result.events);
      }
    }

    if (state.serverTimeMs < nextEffect.expiresAtMs && nextEffect.nextTickAtMs <= nextEffect.expiresAtMs) {
      nextEffects.push(nextEffect);
    }
  }

  return {
    players: nextPlayers,
    enemies: nextEnemies,
    lootDrops: nextLootDrops,
    activeSkillEffects: nextEffects,
    events,
  };
}

function resolveServerSkillEffectAttackTick(
  state: AuthoritativeMatchState,
  players: readonly ServerPlayerState[],
  enemies: readonly ServerEnemyState[],
  lootDrops: readonly ServerLootDropState[],
  effect: ServerActiveSkillEffectState,
  origin: ServerPoint,
  owner: ServerPlayerState,
  tickIndex: number,
): {
  players: ServerPlayerState[];
  enemies: ServerEnemyState[];
  lootDrops: ServerLootDropState[];
  events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">>;
} {
  if (!effect.attackSpec)
    return { players: [...players], enemies: [...enemies], lootDrops: [...lootDrops], events: [] };

  const events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">> = [];
  const hitEnemyIds = getAttackHitEnemyIds(enemies, origin, effect.facing, effect.attackSpec);
  const damageMultiplier = getServerOutgoingDamageMultiplier(owner, state.serverTimeMs, "skill");
  const damage = Math.max(
    0,
    effect.attackSpec.damage * effect.damageMultiplier * state.config.playerAttackDamageScale * damageMultiplier,
  );
  const poiseDamage = Math.max(
    0,
    effect.attackSpec.poiseDamage *
      effect.damageMultiplier *
      getServerOutgoingPoiseDamageMultiplier(owner, state.serverTimeMs, "skill"),
  );
  const createdLootDrops: ServerLootDropState[] = [];
  let totalDamageDealt = 0;
  const skillControl = getServerSkillControlSpec(effect.skillId, state.serverTimeMs);

  const nextEnemies = enemies.map((enemy) => {
    if (!hitEnemyIds.has(enemy.id) || enemy.status === "dead") return { ...enemy, control: { ...enemy.control } };

    const tuning = getServerSkillHitTuning(effect.skillId, enemy);
    const tunedDamage = damage * tuning.damageMultiplier;
    const tunedPoiseDamage = poiseDamage * tuning.poiseMultiplier;
    const health = Math.max(0, enemy.health - tunedDamage);
    const poise = Math.max(0, enemy.poise - tunedPoiseDamage);
    const killed = health <= 0;
    const control = !killed && skillControl ? applyServerEnemyControl(enemy.control, skillControl) : enemy.control;
    const bossPhase =
      enemy.kind === "boss" && !killed ? getNightlordBossPhase(state.nightlord.id, health, enemy.maxHealth) : null;
    totalDamageDealt += Math.max(0, enemy.health - health);
    events.push({
      type: "enemyHit",
      playerId: owner.id,
      enemyId: enemy.id,
      skillId: effect.skillId,
      effectId: effect.id,
      tickIndex,
      damage: tunedDamage,
    });

    if (killed) {
      events.push({
        type: "enemyKilled",
        playerId: owner.id,
        enemyId: enemy.id,
        skillId: effect.skillId,
        effectId: effect.id,
        tickIndex,
      });
      const lootDrop = createLootDropForEnemy(
        { ...state, players: [...players], lootDrops: [...lootDrops, ...createdLootDrops] },
        enemy,
        owner.id,
        createdLootDrops.length,
      );
      if (lootDrop) {
        createdLootDrops.push(lootDrop);
        events.push({
          type: "lootDropped",
          playerId: owner.id,
          enemyId: enemy.id,
          lootDropId: lootDrop.id,
          skillId: effect.skillId,
          effectId: effect.id,
        });
      }
    } else if (bossPhase !== null && bossPhase !== enemy.bossPhase) {
      events.push({
        type: "nightlordPhaseChanged",
        enemyId: enemy.id,
        nightlordId: state.nightlord.id,
        bossPhase,
      });
    }
    if (!killed && skillControl) {
      events.push({
        type: "enemyControlled",
        playerId: owner.id,
        enemyId: enemy.id,
        skillId: effect.skillId,
        effectId: effect.id,
        tickIndex,
        durationMs: Math.max(
          0,
          Math.max(control.moveSpeedMultiplierUntilMs, control.immobilizedUntilMs, control.attackDisabledUntilMs) -
            state.serverTimeMs,
        ),
      });
    }

    return {
      ...enemy,
      health,
      poise,
      bossPhase,
      status: killed ? ("dead" as const) : ("recover" as const),
      targetPlayerId: killed ? null : owner.id,
      lastHitByPlayerId: owner.id,
      facing: Math.atan2(origin.y - enemy.y, origin.x - enemy.x),
      control: { ...control },
      lastUpdatedAtMs: state.serverTimeMs,
    };
  });
  const playerHitResult = resolveServerPlayerAttackDamage({
    players,
    attacker: owner,
    origin,
    facing: effect.facing,
    attackSpec: effect.attackSpec,
    damage,
    poiseDamage,
    skillId: effect.skillId,
    effectId: effect.id,
    tickIndex,
    config: state.config,
    nowMs: state.serverTimeMs,
  });
  events.push(...playerHitResult.events);
  totalDamageDealt += playerHitResult.totalDamageDealt;

  events.push({
    type: "skillTick",
    playerId: owner.id,
    skillId: effect.skillId,
    effectId: effect.id,
    tickIndex,
    x: origin.x,
    y: origin.y,
    damage: totalDamageDealt,
  });

  return {
    players: playerHitResult.players,
    enemies: nextEnemies,
    lootDrops: [...lootDrops, ...createdLootDrops],
    events,
  };
}

function updateServerOpportunityExpirations(state: AuthoritativeMatchState): {
  opportunityStates: ServerOpportunityState[];
  events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">>;
} {
  const events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">> = [];
  const opportunityStates = state.opportunityStates.map((opportunity) => {
    if (
      opportunity.status !== "available" ||
      opportunity.expiresAtMs === null ||
      state.serverTimeMs < opportunity.expiresAtMs
    ) {
      return opportunity;
    }
    events.push({
      type: "opportunityExpired",
      poiId: opportunity.poiId ?? undefined,
      opportunityId: opportunity.id,
    });
    return {
      ...opportunity,
      status: "expired" as const,
      lastUpdatedAtMs: state.serverTimeMs,
    };
  });
  return { opportunityStates, events };
}

function updateServerPoiStates(
  state: AuthoritativeMatchState,
  players: readonly ServerPlayerState[],
): { poiStates: ServerPoiState[]; events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">> } {
  const events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">> = [];
  const poiStates = state.poiStates.map((poi) => {
    const occupants = players.filter(
      (player) =>
        player.status === "alive" && Math.hypot(player.x - poi.x, player.y - poi.y) <= state.config.poiArrivalRadius,
    );
    if (occupants.length === 0) return { ...poi, occupantPlayerIds: [] };

    const occupantTeamIds = new Set(occupants.map((player) => player.teamId));
    const occupantPlayerIds = occupants.map((player) => player.id);
    const previousStatus = poi.status;
    const previousOwnerTeamId = poi.ownerTeamId;
    const shouldContest =
      occupantTeamIds.size > 1 || (poi.ownerTeamId !== null && !occupantTeamIds.has(poi.ownerTeamId));
    const status: ServerPoiStatus = shouldContest ? "contested" : "claimed";
    const firstOccupant = occupants[0];
    const ownerTeamId = shouldContest ? poi.ownerTeamId : (poi.ownerTeamId ?? firstOccupant.teamId);
    const ownerPlayerId = shouldContest ? poi.ownerPlayerId : (poi.ownerPlayerId ?? firstOccupant.id);

    if (status === "claimed" && previousOwnerTeamId !== ownerTeamId) {
      events.push({ type: "poiClaimed", poiId: poi.id, playerId: firstOccupant.id });
    } else if (status === "claimed" && previousStatus === "open") {
      events.push({ type: "poiClaimed", poiId: poi.id, playerId: firstOccupant.id });
    } else if (status === "contested" && previousStatus !== "contested") {
      events.push({ type: "poiContested", poiId: poi.id, playerId: firstOccupant.id });
    }

    return {
      ...poi,
      status,
      ownerTeamId,
      ownerPlayerId,
      occupantPlayerIds,
      firstClaimedAtMs: poi.firstClaimedAtMs ?? state.serverTimeMs,
      lastUpdatedAtMs:
        status !== previousStatus || ownerTeamId !== previousOwnerTeamId ? state.serverTimeMs : poi.lastUpdatedAtMs,
    };
  });

  return { poiStates, events };
}

function getInputValidationError(
  state: AuthoritativeMatchState,
  input: AuthoritativePlayerInput,
  player: ServerPlayerState | undefined,
): string | null {
  if (!player) return "unknown-player";
  if (player.status !== "alive") return "player-not-alive";
  if (!Number.isFinite(input.sequence) || input.sequence <= player.lastProcessedInputSequence) return "stale-sequence";
  if (!Number.isFinite(input.moveX) || !Number.isFinite(input.moveY)) return "invalid-move-axis";
  if (state.pendingInputs.some((entry) => entry.playerId === input.playerId && entry.sequence === input.sequence)) {
    return "duplicate-sequence";
  }
  if (typeof input.clientX === "number" && typeof input.clientY === "number") {
    const errorDistance = Math.hypot(input.clientX - player.x, input.clientY - player.y);
    if (errorDistance > state.config.maxClientPositionError) return "impossible-position";
  }
  return null;
}

interface PreparedAuthoritativeAttack {
  player: ServerPlayerState;
  attackSpec: AttackSpec | null;
  activeSkillEffect?: ServerActiveSkillEffectState;
  moved?: boolean;
  skillId?: SkillId;
  skillSlot?: number;
  cooldownUntilMs?: number;
  reason?: string;
}

function prepareAuthoritativeAttack(
  state: AuthoritativeMatchState,
  request: AuthoritativeAttackRequest,
  player: ServerPlayerState | undefined,
): PreparedAuthoritativeAttack {
  const fallbackPlayer = player ?? createFallbackRejectedPlayer(request.playerId);
  const validationError = getBaseAttackValidationError(state, request, player);
  if (validationError || !player) {
    return {
      player: fallbackPlayer,
      attackSpec: null,
      cooldownUntilMs: validationError === "player-controlled" ? player?.control.attackDisabledUntilMs : undefined,
      reason: validationError ?? "unknown-player",
    };
  }

  if (request.attackKind === "qi") {
    return prepareAuthoritativeQiAttack(state, player);
  }

  if (request.attackKind === "skill") {
    return prepareAuthoritativeSkillAttack(state, request, player);
  }

  return prepareAuthoritativeWeaponAttack(state, request, player);
}

function getBaseAttackValidationError(
  state: AuthoritativeMatchState,
  request: AuthoritativeAttackRequest,
  player: ServerPlayerState | undefined,
): string | null {
  if (!player) return "unknown-player";
  if (player.status !== "alive") return "player-not-alive";
  if (!Number.isFinite(request.sequence) || request.sequence <= player.lastProcessedAttackSequence) {
    return "stale-sequence";
  }
  if (state.serverTimeMs < player.control.attackDisabledUntilMs) return "player-controlled";
  if (state.serverTimeMs < player.action.dashUntilMs) return "player-dashing";
  if (player.action.isGuarding) return "player-guarding";
  if (request.facing !== undefined && !Number.isFinite(request.facing)) return "invalid-facing";
  return null;
}

function prepareAuthoritativeWeaponAttack(
  state: AuthoritativeMatchState,
  request: AuthoritativeAttackRequest,
  player: ServerPlayerState,
): PreparedAuthoritativeAttack {
  const weapon = WeaponConfigs[player.weaponKind];
  if (!weapon) return { player, attackSpec: null, reason: "unsupported-weapon" };
  const baseSpec = request.attackKind === "heavy" ? weapon.heavy : weapon.light;
  const comboCount = getNextComboCount(player.comboCount, player.comboWindowUntilMs, state.serverTimeMs);
  const comboWindowUntilMs = state.serverTimeMs + baseSpec.duration + PlayerConfig.comboWindowMs;

  if (request.attackKind === "light") {
    if (state.serverTimeMs < player.nextLightAttackAtMs)
      return {
        player,
        attackSpec: null,
        cooldownUntilMs: player.nextLightAttackAtMs,
        reason: "attack-cooldown",
      };
    return {
      player: {
        ...player,
        comboCount,
        comboWindowUntilMs,
        nextLightAttackAtMs: state.serverTimeMs + PlayerConfig.lightCooldownMs,
      },
      attackSpec: weapon.light,
    };
  }

  if (request.attackKind === "heavy") {
    if (state.serverTimeMs < player.nextHeavyAttackAtMs)
      return {
        player,
        attackSpec: null,
        cooldownUntilMs: player.nextHeavyAttackAtMs,
        reason: "attack-cooldown",
      };
    return {
      player: {
        ...player,
        comboCount,
        comboWindowUntilMs,
        nextHeavyAttackAtMs: state.serverTimeMs + PlayerConfig.heavyCooldownMs,
      },
      attackSpec: weapon.heavy,
    };
  }

  return { player, attackSpec: null, reason: "unsupported-attack" };
}

function prepareAuthoritativeQiAttack(
  state: AuthoritativeMatchState,
  player: ServerPlayerState,
): PreparedAuthoritativeAttack {
  if (state.serverTimeMs < player.nextQiAttackAtMs)
    return {
      player,
      attackSpec: null,
      cooldownUntilMs: player.nextQiAttackAtMs,
      reason: "qi-cooldown",
    };
  if (player.qi < PlayerConfig.qiCost) return { player, attackSpec: null, reason: "not-enough-qi" };

  return {
    player: {
      ...player,
      qi: player.qi - PlayerConfig.qiCost,
      nextQiAttackAtMs: state.serverTimeMs + PlayerConfig.qiCooldownMs,
      rewardStats: {
        ...player.rewardStats,
        qiAttacksUsed: player.rewardStats.qiAttacksUsed + 1,
        qiSpent: player.rewardStats.qiSpent + PlayerConfig.qiCost,
      },
    },
    attackSpec: QiAttack,
  };
}

function prepareAuthoritativeSkillAttack(
  state: AuthoritativeMatchState,
  request: AuthoritativeAttackRequest,
  player: ServerPlayerState,
): PreparedAuthoritativeAttack {
  const slot = getAuthoritativeSkillSlot(player, request);
  if (slot === null) return { player, attackSpec: null, reason: "skill-not-equipped" };

  const skillId = player.skillBar[slot];
  if (!skillId) return { player, attackSpec: null, reason: "skill-not-equipped" };
  if (request.skillId && request.skillId !== skillId)
    return { player, attackSpec: null, reason: "skill-slot-mismatch" };

  const config = SkillConfigs[skillId];
  if (state.serverTimeMs < (player.skillCooldowns[slot] ?? 0)) {
    return {
      player,
      attackSpec: null,
      skillId,
      skillSlot: slot,
      cooldownUntilMs: player.skillCooldowns[slot],
      reason: "skill-cooldown",
    };
  }
  if (player.qi < config.qiCost) return { player, attackSpec: null, skillId, skillSlot: slot, reason: "not-enough-qi" };

  const result = castSkillState(
    {
      qi: player.qi,
      skillBar: [...player.skillBar],
      skillLevels: player.skillLevels,
      skillCooldowns: [...player.skillCooldowns],
      ironWallUntil: player.skillEffects.ironWallUntilMs,
      invulnerableUntil: player.skillEffects.invulnerableUntilMs,
      insightSkillCooldownReduction: getServerProgression(player).insightSkillCooldownReduction,
      relicSkillCooldownReduction: getServerProgression(player).relicSkillCooldownReduction,
      runTreasureSkillCooldownReduction: getServerProgression(player).runTreasureSkillCooldownReduction,
    },
    slot,
    state.serverTimeMs,
  );
  if (!result.casted) return { player, attackSpec: null, skillId, skillSlot: slot, reason: "skill-unavailable" };
  const facing = finiteOr(request.facing, player.aimAngle);
  const nextPlayer = applyServerSkillCastSpecialState(
    {
      ...player,
      qi: result.qi,
      skillCooldowns: result.skillCooldowns,
      skillEffects: getNextServerSkillEffects(player.skillEffects, skillId, result, state.serverTimeMs),
      rewardStats: {
        ...player.rewardStats,
        skillsUsed: player.rewardStats.skillsUsed + 1,
        qiSpent: player.rewardStats.qiSpent + config.qiCost,
      },
    },
    skillId,
    facing,
    state,
  );

  return {
    player: nextPlayer,
    attackSpec: getAuthoritativeSkillAttackSpec(player, skillId),
    activeSkillEffect: createServerActiveSkillEffect(state, nextPlayer, skillId, facing, request.sequence),
    moved: nextPlayer.x !== player.x || nextPlayer.y !== player.y,
    skillId,
    skillSlot: slot,
  };
}

function getAuthoritativeSkillSlot(player: ServerPlayerState, request: AuthoritativeAttackRequest): number | null {
  if (typeof request.skillSlot === "number" && Number.isInteger(request.skillSlot)) {
    if (request.skillSlot < 0 || request.skillSlot >= player.skillBar.length) return null;
    return request.skillSlot;
  }
  if (!request.skillId) return null;
  const slot = player.skillBar.indexOf(request.skillId);
  return slot >= 0 ? slot : null;
}

function applyServerSkillCastSpecialState(
  player: ServerPlayerState,
  skillId: SkillId,
  facing: number,
  state: AuthoritativeMatchState,
): ServerPlayerState {
  const level = player.skillLevels[skillId] ?? 0;
  const moveDistance = getServerSkillMoveDistance(skillId, level);
  let next = player;
  if (moveDistance > 0) {
    const nextPoint = constrainServerMovement(state, next, {
      x: next.x + Math.cos(facing) * moveDistance,
      y: next.y + Math.sin(facing) * moveDistance,
    });
    next = {
      ...next,
      x: nextPoint.x,
      y: nextPoint.y,
    };
  }

  if (skillId === "windStep") {
    next = {
      ...next,
      skillCooldowns: next.skillCooldowns.map((cooldownUntil) =>
        cooldownUntil > state.serverTimeMs ? Math.max(state.serverTimeMs, cooldownUntil - (900 + level * 350)) : 0,
      ),
      buffs:
        level >= 3
          ? {
              ...next.buffs,
              attackDamageBonus: Math.max(next.buffs.attackDamageBonus, 0.16),
              attackBonusUntilMs: Math.max(next.buffs.attackBonusUntilMs, state.serverTimeMs + 1600),
            }
          : next.buffs,
      skillEffects: {
        ...next.skillEffects,
        speedBonus: Math.max(next.skillEffects.speedBonus, 0.34 + level * 0.06),
        speedBonusUntilMs: Math.max(
          next.skillEffects.speedBonusUntilMs,
          state.serverTimeMs + SkillConfigs.windStep.duration + level * 400,
        ),
        invulnerableUntilMs:
          level >= 2
            ? Math.max(next.skillEffects.invulnerableUntilMs, state.serverTimeMs + 240)
            : next.skillEffects.invulnerableUntilMs,
      },
    };
  }

  if (skillId === "swordDash") {
    next = {
      ...next,
      buffs: {
        ...next.buffs,
        attackDamageBonus: Math.max(next.buffs.attackDamageBonus, 0.22),
        attackBonusUntilMs: Math.max(next.buffs.attackBonusUntilMs, state.serverTimeMs + 3600),
      },
    };
  }

  if (skillId === "flowerStep") {
    next = {
      ...next,
      buffs: {
        ...next.buffs,
        speedBonus: Math.max(next.buffs.speedBonus, 0.2),
        speedBonusUntilMs: Math.max(next.buffs.speedBonusUntilMs, state.serverTimeMs + 2400),
      },
    };
  }

  if (skillId === "lotusStep") {
    next = {
      ...next,
      health: Math.min(next.maxHealth, next.health + 10),
      poise: Math.min(next.maxPoise, next.poise + 12),
      buffs: {
        ...next.buffs,
        damageReduction: Math.max(next.buffs.damageReduction, 0.32),
        damageReductionUntilMs: Math.max(next.buffs.damageReductionUntilMs, state.serverTimeMs + 1100),
      },
    };
  }

  if (skillId === "bloodBlade") {
    const selfCost = Math.min(
      Math.max(6, Math.round(next.maxHealth * 0.07 * (level >= 1 ? 0.72 : 1))),
      Math.max(0, next.health - 1),
    );
    next = {
      ...next,
      health: Math.max(1, next.health - selfCost),
      buffs: {
        ...next.buffs,
        attackDamageBonus: Math.max(next.buffs.attackDamageBonus, 0.18 + level * 0.03),
        attackBonusUntilMs: Math.max(next.buffs.attackBonusUntilMs, state.serverTimeMs + 1800 + level * 180),
      },
    };
  }

  if (skillId === "rejuvenation" && level >= 2) {
    next = {
      ...next,
      buffs: {
        ...next.buffs,
        damageReduction: Math.max(next.buffs.damageReduction, 0.18 + level * 0.04),
        damageReductionUntilMs: Math.max(
          next.buffs.damageReductionUntilMs,
          state.serverTimeMs + SkillConfigs.rejuvenation.duration + 400,
        ),
      },
    };
  }

  return next;
}

function getServerSkillMoveDistance(skillId: SkillId, level: number): number {
  switch (skillId) {
    case "shadowStep":
      return 150 + level * 25;
    case "swordDash":
      return 86 + level * 12;
    case "flowerStep":
      return 96 + level * 10;
    case "lotusStep":
      return 78 + level * 8;
    case "poisonMistStep":
      return 92 + level * 10;
    case "vajraStep":
      return 70 + level * 8;
    default:
      return 0;
  }
}

function createServerActiveSkillEffect(
  state: AuthoritativeMatchState,
  player: ServerPlayerState,
  skillId: SkillId,
  facing: number,
  sequence: number,
): ServerActiveSkillEffectState | undefined {
  const spec = getServerActiveSkillEffectSpec(player, skillId);
  if (!spec) return undefined;

  return {
    id: `skill-${player.id}-${sequence}-${skillId}`,
    kind: spec.kind,
    skillId,
    ownerPlayerId: player.id,
    ownerTeamId: player.teamId,
    x: player.x,
    y: player.y,
    facing,
    startedAtMs: state.serverTimeMs,
    expiresAtMs: state.serverTimeMs + spec.durationMs,
    nextTickAtMs: state.serverTimeMs + spec.tickIntervalMs,
    tickIntervalMs: spec.tickIntervalMs,
    tickIndex: 0,
    followOwner: spec.followOwner,
    attackSpec: spec.kind === "attackArea" ? getServerSkillEffectAttackSpec(player, skillId) : null,
    damageMultiplier: spec.damageMultiplier,
    healPerTick: spec.healPerTick,
  };
}

function getServerActiveSkillEffectSpec(
  player: ServerPlayerState,
  skillId: SkillId,
): {
  kind: ServerActiveSkillEffectKind;
  durationMs: number;
  tickIntervalMs: number;
  followOwner: boolean;
  damageMultiplier: number;
  healPerTick: number;
} | null {
  const level = player.skillLevels[skillId] ?? 0;
  switch (skillId) {
    case "rejuvenation":
      return {
        kind: "healOverTime",
        durationMs: SkillConfigs.rejuvenation.duration,
        tickIntervalMs: 800,
        followOwner: true,
        damageMultiplier: 0,
        healPerTick: Math.round((11 + level * 4) * (1 + getSkillSynergyRuntime(player.skillBar).healMultiplier)),
      };
    case "inkRain":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.inkRain.duration,
        tickIntervalMs: 200,
        followOwner: false,
        damageMultiplier: 0.72,
        healPerTick: 0,
      };
    case "windPierce":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.windPierce.duration,
        tickIntervalMs: 115,
        followOwner: true,
        damageMultiplier: 0.92 + level * 0.06,
        healPerTick: 0,
      };
    case "boltVolley":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.boltVolley.duration,
        tickIntervalMs: 95,
        followOwner: true,
        damageMultiplier: 0.82 + level * 0.05,
        healPerTick: 0,
      };
    case "pearBlossom":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.pearBlossom.duration,
        tickIntervalMs: 95,
        followOwner: true,
        damageMultiplier: 0.78 + level * 0.05,
        healPerTick: 0,
      };
    case "soulDart":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.soulDart.duration,
        tickIntervalMs: 100,
        followOwner: true,
        damageMultiplier: 0.86 + level * 0.06,
        healPerTick: 0,
      };
    case "smokeTrap":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.smokeTrap.duration,
        tickIntervalMs: 360,
        followOwner: false,
        damageMultiplier: 0.72,
        healPerTick: 0,
      };
    case "guBell":
      return {
        kind: "attackArea",
        durationMs: 2600,
        tickIntervalMs: 620,
        followOwner: false,
        damageMultiplier: 0.42,
        healPerTick: 0,
      };
    case "guSwarm":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.guSwarm.duration,
        tickIntervalMs: 260,
        followOwner: true,
        damageMultiplier: 0.82 + level * 0.12,
        healPerTick: 0,
      };
    case "inkBurst":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.inkBurst.duration + (level >= 2 ? 520 : 0),
        tickIntervalMs: 260,
        followOwner: true,
        damageMultiplier: level >= 2 ? 0.62 : 0.45,
        healPerTick: 0,
      };
    case "arhatQuake":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.arhatQuake.duration,
        tickIntervalMs: 240,
        followOwner: true,
        damageMultiplier: 0.72,
        healPerTick: 0,
      };
    case "demonSubdue":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.demonSubdue.duration,
        tickIntervalMs: 560,
        followOwner: true,
        damageMultiplier: 0.62,
        healPerTick: 0,
      };
    case "lotusSanctuary":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.lotusSanctuary.duration,
        tickIntervalMs: 640,
        followOwner: true,
        damageMultiplier: 0.56,
        healPerTick: Math.round((level >= 1 ? 8 : 6) * (1 + getSkillSynergyRuntime(player.skillBar).healMultiplier)),
      };
    case "poisonMistStep":
      return {
        kind: "attackArea",
        durationMs: 1320,
        tickIntervalMs: 330,
        followOwner: false,
        damageMultiplier: 0.72,
        healPerTick: 0,
      };
    case "ironWall":
      return level >= 2
        ? {
            kind: "attackArea",
            durationMs: 1200,
            tickIntervalMs: 900,
            followOwner: true,
            damageMultiplier: 0.48,
            healPerTick: 0,
          }
        : null;
    case "shadowStep":
      return level >= 2
        ? {
            kind: "attackArea",
            durationMs: 260,
            tickIntervalMs: 120,
            followOwner: true,
            damageMultiplier: 0.82,
            healPerTick: 0,
          }
        : null;
    case "bladeStorm":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.bladeStorm.duration,
        tickIntervalMs: 200,
        followOwner: true,
        damageMultiplier: 0.68,
        healPerTick: 0,
      };
    case "phantomBlade":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.phantomBlade.duration,
        tickIntervalMs: 500,
        followOwner: true,
        damageMultiplier: 0.62,
        healPerTick: 0,
      };
    case "petalFlurry":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.petalFlurry.duration,
        tickIntervalMs: 220,
        followOwner: true,
        damageMultiplier: 0.45,
        healPerTick: 0,
      };
    case "swordRain":
      return {
        kind: "attackArea",
        durationMs: SkillConfigs.swordRain.duration,
        tickIntervalMs: 260,
        followOwner: false,
        damageMultiplier: 0.7,
        healPerTick: 0,
      };
    default:
      return null;
  }
}

interface ServerSkillHitTuning {
  damageMultiplier: number;
  poiseMultiplier: number;
}

const NeutralServerSkillHitTuning: ServerSkillHitTuning = {
  damageMultiplier: 1,
  poiseMultiplier: 1,
};

function getServerSkillHitTuning(skillId: SkillId, enemy: ServerEnemyState): ServerSkillHitTuning {
  switch (skillId) {
    case "swordBreak":
      return {
        damageMultiplier: enemy.status === "recover" || enemy.poise <= enemy.maxPoise * 0.45 ? 1.7 : 1,
        poiseMultiplier: enemy.poise <= enemy.maxPoise * 0.55 ? 1.35 : 1,
      };
    case "windPierce":
      return { damageMultiplier: 1.08, poiseMultiplier: 1.05 };
    case "arhatQuake":
      return { damageMultiplier: 1, poiseMultiplier: 1.2 };
    case "demonSubdue":
      return { damageMultiplier: 0.92, poiseMultiplier: 1.35 };
    case "lotusSanctuary":
      return { damageMultiplier: 0.8, poiseMultiplier: 1 };
    case "pearBlossom":
      return { damageMultiplier: 1.12, poiseMultiplier: 1.08 };
    case "guSwarm":
      return { damageMultiplier: 1.35, poiseMultiplier: 1.2 };
    case "inkBurst":
      return { damageMultiplier: 1, poiseMultiplier: 1.12 };
    case "ironWall":
      return { damageMultiplier: 0.85, poiseMultiplier: 1.35 };
    default:
      return NeutralServerSkillHitTuning;
  }
}

function getServerSkillControlSpec(skillId: SkillId, nowMs: number): Partial<ServerPlayerControlState> | null {
  switch (skillId) {
    case "swordBreak":
      return {
        attackDisabledUntilMs: nowMs + 460,
      };
    case "windPierce":
      return {
        attackDisabledUntilMs: nowMs + 160,
      };
    case "arhatQuake":
      return {
        moveSpeedMultiplier: 0.35,
        moveSpeedMultiplierUntilMs: nowMs + 700,
        immobilizedUntilMs: nowMs + 280,
        attackDisabledUntilMs: nowMs + 700,
      };
    case "demonSubdue":
      return {
        moveSpeedMultiplier: 0.55,
        moveSpeedMultiplierUntilMs: nowMs + 560,
        attackDisabledUntilMs: nowMs + 320,
      };
    case "lotusSanctuary":
      return {
        moveSpeedMultiplier: 0.7,
        moveSpeedMultiplierUntilMs: nowMs + 360,
        attackDisabledUntilMs: nowMs + 360,
      };
    case "boltVolley":
    case "pearBlossom":
    case "soulDart":
      return {
        attackDisabledUntilMs: nowMs + 120,
      };
    case "smokeTrap":
      return {
        moveSpeedMultiplier: 0.45,
        moveSpeedMultiplierUntilMs: nowMs + 1700,
        attackDisabledUntilMs: nowMs + 420,
      };
    case "guBell":
      return {
        moveSpeedMultiplier: 0.72,
        moveSpeedMultiplierUntilMs: nowMs + 900,
        attackDisabledUntilMs: nowMs + 380,
      };
    case "guSwarm":
      return {
        attackDisabledUntilMs: nowMs + 320,
      };
    case "inkBurst":
      return {
        attackDisabledUntilMs: nowMs + 260,
      };
    case "ironWall":
      return {
        attackDisabledUntilMs: nowMs + 260,
      };
    case "silkBind":
      return {
        moveSpeedMultiplier: 0.35,
        moveSpeedMultiplierUntilMs: nowMs + 1600,
        immobilizedUntilMs: nowMs + 620,
      };
    case "shockPalm":
      return {
        attackDisabledUntilMs: nowMs + 1500,
      };
    case "meridianSeal":
      return {
        moveSpeedMultiplier: 0.6,
        moveSpeedMultiplierUntilMs: nowMs + 1400,
        attackDisabledUntilMs: nowMs + 900,
      };
    default:
      return null;
  }
}

function applyServerEnemyControl(
  previous: ServerEnemyControlState,
  spec: Partial<ServerEnemyControlState>,
): ServerEnemyControlState {
  const nextSpeedUntil = Math.max(previous.moveSpeedMultiplierUntilMs, spec.moveSpeedMultiplierUntilMs ?? 0);
  const activePreviousSpeed =
    previous.moveSpeedMultiplierUntilMs > 0 && previous.moveSpeedMultiplierUntilMs >= nextSpeedUntil
      ? previous.moveSpeedMultiplier
      : 1;
  return {
    moveSpeedMultiplier: Math.min(activePreviousSpeed, spec.moveSpeedMultiplier ?? 1),
    moveSpeedMultiplierUntilMs: nextSpeedUntil,
    immobilizedUntilMs: Math.max(previous.immobilizedUntilMs, spec.immobilizedUntilMs ?? 0),
    attackDisabledUntilMs: Math.max(previous.attackDisabledUntilMs, spec.attackDisabledUntilMs ?? 0),
  };
}

function applyServerPlayerControl(
  previous: ServerPlayerControlState,
  spec: Partial<ServerPlayerControlState>,
): ServerPlayerControlState {
  const nextSpeedUntil = Math.max(previous.moveSpeedMultiplierUntilMs, spec.moveSpeedMultiplierUntilMs ?? 0);
  const activePreviousSpeed =
    previous.moveSpeedMultiplierUntilMs > 0 && previous.moveSpeedMultiplierUntilMs >= nextSpeedUntil
      ? previous.moveSpeedMultiplier
      : 1;
  return {
    moveSpeedMultiplier: Math.min(activePreviousSpeed, spec.moveSpeedMultiplier ?? 1),
    moveSpeedMultiplierUntilMs: nextSpeedUntil,
    immobilizedUntilMs: Math.max(previous.immobilizedUntilMs, spec.immobilizedUntilMs ?? 0),
    attackDisabledUntilMs: Math.max(previous.attackDisabledUntilMs, spec.attackDisabledUntilMs ?? 0),
  };
}

function applyServerSkillHitSpecials(
  state: AuthoritativeMatchState,
  playerId: string,
  skillId: SkillId,
  totalDamageDealt: number,
): AuthoritativeMatchState {
  if (skillId !== "bloodBlade" || totalDamageDealt <= 0) return state;
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player || player.status !== "alive") return state;

  const requestedHeal = Math.round(totalDamageDealt * 0.35);
  const healed = healServerPlayer(state.players, playerId, requestedHeal, skillId, []);
  if (healed.healthRestored <= 0) return state;
  return appendEvent(
    {
      ...state,
      players: healed.players,
    },
    {
      type: "playerHealed",
      playerId,
      skillId,
      healthRestored: healed.healthRestored,
    },
  );
}

function healServerPlayer(
  players: readonly ServerPlayerState[],
  playerId: string,
  amount: number,
  skillId: SkillId,
  events: Array<Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">>,
): { players: ServerPlayerState[]; healthRestored: number } {
  let healthRestored = 0;
  const nextPlayers = players.map((player) => {
    if (player.id !== playerId || player.status !== "alive" || amount <= 0) return player;
    const health = Math.min(player.maxHealth, player.health + amount);
    healthRestored = Math.max(0, health - player.health);
    if (healthRestored <= 0) return player;
    return {
      ...player,
      health,
      rewardStats: {
        ...player.rewardStats,
        healthRestored: player.rewardStats.healthRestored + healthRestored,
      },
    };
  });
  if (healthRestored > 0) {
    events.push({
      type: "playerHealed",
      playerId,
      skillId,
      healthRestored,
    });
  }
  return { players: nextPlayers, healthRestored };
}

function getLootClaimValidationError(
  state: AuthoritativeMatchState,
  request: AuthoritativeLootClaimRequest,
  player: ServerPlayerState | undefined,
  lootDrop: ServerLootDropState | undefined,
): string | null {
  if (!player) return "unknown-player";
  if (player.status !== "alive") return "player-not-alive";
  if (!Number.isFinite(request.sequence) || request.sequence <= player.lastProcessedLootSequence) {
    return "stale-sequence";
  }
  if (!lootDrop) return "unknown-loot";
  if (lootDrop.status !== "available") return "loot-already-claimed";
  if (lootDrop.ownerTeamId !== null && lootDrop.ownerTeamId !== player.teamId) return "loot-owned-by-other-team";

  const distance = Math.hypot(player.x - lootDrop.x, player.y - lootDrop.y);
  if (distance > state.config.lootClaimRadius) return "loot-too-far";
  return null;
}

function getItemUseValidationError(
  state: AuthoritativeMatchState,
  request: AuthoritativeItemUseRequest,
  player: ServerPlayerState | undefined,
): string | null {
  if (!player) return "unknown-player";
  if (player.status !== "alive") return "player-not-alive";
  if (!Number.isFinite(request.sequence) || request.sequence <= player.lastProcessedItemSequence) {
    return "stale-sequence";
  }
  if (!ItemConfigs[request.itemId]) return "unsupported-item";

  const inventoryItem = player.inventory.find((item) => item.id === request.itemId);
  if (!inventoryItem || inventoryItem.count <= 0) return "item-not-owned";
  if (state.serverTimeMs < player.nextItemUseAtMs) return "item-cooldown";
  if (isServerTimedItemActive(player, request.itemId, state.serverTimeMs)) return "item-effect-active";
  const attackSpec = getServerItemAttackSpec(request.itemId);
  if (attackSpec && getServerItemHitEnemyIds(state.enemies, player, request.itemId, attackSpec).size === 0) {
    return "item-no-target";
  }
  if (!canApplyServerItemUse(player, request.itemId)) return "item-no-effect";
  return null;
}

function getReviveValidationError(
  state: AuthoritativeMatchState,
  request: AuthoritativeReviveRequest,
  player: ServerPlayerState | undefined,
  target: ServerPlayerState | undefined,
): string | null {
  if (!player) return "unknown-player";
  if (!target) return "unknown-target";
  if (player.status !== "alive") return "player-not-alive";
  if (target.status !== "downed") return "target-not-downed";
  if (!Number.isFinite(request.sequence) || request.sequence <= player.lastProcessedReviveSequence) {
    return "stale-sequence";
  }
  if (player.teamId !== target.teamId) return "not-teammate";
  if (target.reviveAvailableAtMs === null || state.serverTimeMs < target.reviveAvailableAtMs) {
    return "revive-not-ready";
  }

  const distance = Math.hypot(player.x - target.x, player.y - target.y);
  if (distance > state.config.reviveRadius) return "revive-too-far";
  return null;
}

function getPoiInteractionValidationError(
  state: AuthoritativeMatchState,
  request: AuthoritativePoiInteractionRequest,
  player: ServerPlayerState | undefined,
  opportunity: ServerOpportunityState | undefined,
): string | null {
  if (!player) return "unknown-player";
  if (player.status !== "alive") return "player-not-alive";
  if (!Number.isFinite(request.sequence) || request.sequence <= player.lastProcessedPoiSequence) {
    return "stale-sequence";
  }
  if (!opportunity) return "unknown-opportunity";
  if (opportunity.status !== "available") return "opportunity-unavailable";
  if (player.pendingRewardOffer) return "reward-pending";
  if (opportunity.expiresAtMs !== null && state.serverTimeMs >= opportunity.expiresAtMs) {
    return "opportunity-expired";
  }

  const distance = Math.hypot(player.x - opportunity.x, player.y - opportunity.y);
  if (distance > state.config.poiArrivalRadius) return "opportunity-too-far";
  return null;
}

function getRewardClaimValidationError(
  request: AuthoritativeRewardClaimRequest,
  player: ServerPlayerState | undefined,
  offer: ServerRewardOffer | null,
  option: ServerRewardOfferOption | null,
): string | null {
  if (!player) return "unknown-player";
  if (player.status !== "alive") return "player-not-alive";
  if (!Number.isFinite(request.sequence) || request.sequence <= player.lastProcessedRewardSequence) {
    return "stale-sequence";
  }
  if (!offer) return "no-pending-reward";
  if (offer.id !== request.offerId) return "offer-mismatch";
  if (!option) return "unknown-option";
  return null;
}

interface AppliedServerItemUse {
  player: ServerPlayerState;
  healthRestored: number;
  qiRestored: number;
  poiseRestored: number;
  durationMs: number;
}

interface AppliedServerOpportunityReward {
  player: ServerPlayerState;
  itemId?: ItemId;
  healthRestored: number;
  qiRestored: number;
  poiseRestored: number;
}

interface AppliedServerRewardOfferOption {
  player: ServerPlayerState;
  skillId?: SkillId;
  healthRestored: number;
  qiRestored: number;
  poiseRestored: number;
  reason?: string;
}

function createAppliedServerOpportunityReward(player: ServerPlayerState): AppliedServerOpportunityReward {
  return {
    player,
    healthRestored: 0,
    qiRestored: 0,
    poiseRestored: 0,
  };
}

function shouldDeferOpportunityEffectToRewardOffer(effect: OpportunityRewardEffect): boolean {
  return effect.kind === "upgradeRandomSkill" || effect.kind === "stat" || effect.kind === "treasure";
}

function createServerRewardOfferForOpportunity(
  state: AuthoritativeMatchState,
  player: ServerPlayerState,
  opportunity: ServerOpportunityState,
): ServerRewardOffer | null {
  const rewardKind = getServerOpportunityRewardKind(opportunity);
  const seed = getServerRewardOfferSeed(state, player, opportunity);
  const base = {
    id: `offer-${player.id}-${opportunity.id}-${state.tick}-${Math.round(state.serverTimeMs)}`,
    source: "opportunity" as const,
    opportunityId: opportunity.id,
    rewardKind,
    label: opportunity.label,
    createdAtMs: state.serverTimeMs,
  };

  switch (opportunity.rewardEffect.kind) {
    case "upgradeRandomSkill": {
      const skillOptions = getSkillRewardOptions(
        {
          skillBar: player.skillBar,
          skillLevels: player.skillLevels,
          skillRewardStats: player.skillRewardStats,
          playerVariantId: player.playerVariantId,
          healthRatio: player.maxHealth > 0 ? player.health / player.maxHealth : 1,
          offerHistory: player.skillRewardOfferHistory,
        },
        rewardKind,
        seed,
      ).map(createServerSkillRewardOfferOption);
      if (skillOptions.length === 0) return null;
      return {
        ...base,
        kind: "skill",
        options: skillOptions,
      };
    }
    case "stat": {
      return {
        ...base,
        kind: "skill",
        options: [createServerSkillStatRewardOfferOption(opportunity.rewardEffect.statId)],
      };
    }
    case "treasure": {
      return {
        ...base,
        kind: "treasure",
        options: [createServerRunTreasureRewardOfferOption(player, opportunity.rewardEffect.treasureId)],
      };
    }
    case "restoreQiPercent":
    case "healPercent":
    case "item":
      return null;
  }
}

function createServerSkillRewardOfferOption(option: SkillRewardOption): ServerRewardOfferOption {
  if (option.kind === "stat") return createServerSkillStatRewardOfferOption(option.statId);
  return {
    id: `${option.kind}:${option.skillId}`,
    kind: option.kind,
    skillId: option.skillId,
    nextLevel: option.kind === "upgradeSkill" ? option.nextLevel : undefined,
    label: option.label,
    description: option.description,
    category: option.category,
    categoryLabel: option.categoryLabel,
    recommendation: option.recommendation,
  } as ServerRewardOfferOption;
}

function createServerSkillStatRewardOfferOption(statId: SkillStatRewardId): ServerRewardOfferOption {
  const option = getSkillStatRewardOption(statId);
  return {
    id: `skillStat:${statId}`,
    kind: "skillStat",
    statId,
    label: option.label,
    description: option.description,
    category: option.category,
    categoryLabel: option.categoryLabel,
    recommendation: option.recommendation,
  };
}

function createServerRunTreasureRewardOfferOption(
  player: ServerPlayerState,
  treasureId: RunTreasureId,
): ServerRewardOfferOption {
  const config = getRunTreasureConfig(treasureId);
  return {
    id: `runTreasure:${treasureId}`,
    kind: "runTreasure",
    treasureId,
    label: config.label,
    description: config.description,
    effectLabel: config.effectLabel,
    rarity: getRunTreasureRarityLabel(treasureId),
    replacementRequired:
      !player.progression.runTreasures.includes(treasureId) &&
      player.progression.runTreasures.length >= MaxRunTreasureSlots,
  };
}

function getServerOpportunityRewardKind(opportunity: ServerOpportunityState): EncounterRewardKind {
  const nodeId = opportunity.poiId;
  if (nodeId && nodeId in EncounterNodes) return EncounterNodes[nodeId as EncounterNodeId].rewardKind;
  switch (opportunity.rewardEffect.kind) {
    case "healPercent":
    case "item":
      return "supply";
    case "restoreQiPercent":
      return "qi";
    case "stat":
      return opportunity.rewardEffect.statId === "speed" ? "mobility" : "attack";
    case "treasure":
      return "rare";
    case "upgradeRandomSkill":
      return "attack";
  }
}

function getServerRewardOfferSeed(
  state: AuthoritativeMatchState,
  player: ServerPlayerState,
  opportunity: ServerOpportunityState,
): number {
  return (
    Math.round(state.seed) +
    state.tick * 17 +
    positiveModulo(hashString(player.id), 997) +
    positiveModulo(hashString(opportunity.id), 991)
  );
}

function applyServerOpportunityReward(
  player: ServerPlayerState,
  effect: OpportunityRewardEffect,
  nowMs: number,
): AppliedServerOpportunityReward {
  let next = { ...player, inventory: player.inventory.map((item) => ({ ...item })) };
  let itemId: ItemId | undefined;
  let healthRestored = 0;
  let qiRestored = 0;
  const poiseRestored = 0;

  switch (effect.kind) {
    case "healPercent": {
      const health = Math.min(next.maxHealth, next.health + next.maxHealth * effect.ratio);
      healthRestored = Math.max(0, health - next.health);
      next = { ...next, health };
      break;
    }
    case "restoreQiPercent": {
      const qi = Math.min(next.maxQi, next.qi + next.maxQi * effect.ratio);
      qiRestored = Math.max(0, qi - next.qi);
      next = { ...next, qi };
      break;
    }
    case "item": {
      itemId = effect.itemId;
      for (let count = 0; count < effect.count; count++) {
        next = { ...next, inventory: addServerInventoryItem(next.inventory, effect.itemId, nowMs) };
      }
      break;
    }
    case "stat": {
      const applied = applyServerSkillStatReward(next, effect.statId);
      next = applied.player;
      healthRestored = applied.healthRestored;
      qiRestored = applied.qiRestored;
      break;
    }
    case "treasure": {
      const applied = applyServerRunTreasureReward(next, effect.treasureId);
      next = applied.player;
      healthRestored = applied.healthRestored;
      qiRestored = applied.qiRestored;
      break;
    }
    case "upgradeRandomSkill": {
      const skillId = next.skillBar.find((slot): slot is SkillId => slot !== null);
      if (skillId) {
        next = {
          ...next,
          skillLevels: upgradeSkillLevel(next.skillLevels, skillId),
        };
      } else {
        itemId = "attackScroll";
        next = { ...next, inventory: addServerInventoryItem(next.inventory, "attackScroll", nowMs) };
      }
      break;
    }
  }

  next = {
    ...next,
    rewardStats: {
      ...next.rewardStats,
      lootClaimed: next.rewardStats.lootClaimed + 1,
      healthRestored: next.rewardStats.healthRestored + healthRestored,
      qiRestored: next.rewardStats.qiRestored + qiRestored,
      poiseRestored: next.rewardStats.poiseRestored + poiseRestored,
    },
  };

  return { player: next, itemId, healthRestored, qiRestored, poiseRestored };
}

function applyServerRewardOfferOption(
  player: ServerPlayerState,
  offer: ServerRewardOffer,
  option: ServerRewardOfferOption,
  replaceSlot: number | undefined,
  _nowMs: number,
): AppliedServerRewardOfferOption {
  let next: ServerPlayerState = {
    ...player,
    skillBar: [...player.skillBar],
    skillLevels: { ...player.skillLevels },
    skillCooldowns: [...player.skillCooldowns],
    inventory: player.inventory.map((item) => ({ ...item })),
    progression: cloneServerPlayerProgression(player.progression),
    skillRewardStats: { ...player.skillRewardStats },
    skillRewardOfferHistory: { ...player.skillRewardOfferHistory },
  };
  let skillId: SkillId | undefined;
  let healthRestored = 0;
  let qiRestored = 0;
  let poiseRestored = 0;

  switch (option.kind) {
    case "newSkill": {
      const equipped = equipRandomSkill(next.skillBar, option.skillId);
      if (equipped) {
        next = { ...next, skillBar: equipped, skillCooldowns: createEmptySkillCooldowns(equipped) };
      } else {
        const slot = Number.isInteger(replaceSlot) ? replaceSlot : getRandomSkillSlots(next.skillBar)[0]?.slot;
        if (slot === undefined) return { player, healthRestored, qiRestored, poiseRestored, reason: "no-skill-slot" };
        const replaced = replaceRandomSkill(next.skillBar, slot, option.skillId);
        if (replaced[slot] !== option.skillId) {
          return { player, healthRestored, qiRestored, poiseRestored, reason: "invalid-replace-slot" };
        }
        const cooldowns = [...next.skillCooldowns];
        cooldowns[slot] = 0;
        next = { ...next, skillBar: replaced, skillCooldowns: cooldowns };
      }
      skillId = option.skillId;
      break;
    }
    case "upgradeSkill": {
      next = { ...next, skillLevels: upgradeSkillLevel(next.skillLevels, option.skillId) };
      skillId = option.skillId;
      break;
    }
    case "skillStat": {
      const applied = applyServerSkillStatReward(next, option.statId);
      next = applied.player;
      healthRestored = applied.healthRestored;
      qiRestored = applied.qiRestored;
      break;
    }
    case "martialInsight": {
      const applied = applyServerMartialInsightReward(next, option.insightId);
      next = applied.player;
      poiseRestored = applied.poiseRestored;
      break;
    }
    case "runTreasure": {
      const applied = applyServerRunTreasureReward(next, option.treasureId, replaceSlot);
      next = applied.player;
      healthRestored = applied.healthRestored;
      qiRestored = applied.qiRestored;
      break;
    }
  }

  next = {
    ...next,
    skillRewardOfferHistory:
      offer.kind === "skill"
        ? getNextSkillRewardOfferHistory(next.skillRewardOfferHistory, toSkillRewardHistoryOptions(offer.options))
        : next.skillRewardOfferHistory,
    rewardStats: {
      ...next.rewardStats,
      lootClaimed: next.rewardStats.lootClaimed + 1,
      healthRestored: next.rewardStats.healthRestored + healthRestored,
      qiRestored: next.rewardStats.qiRestored + qiRestored,
      poiseRestored: next.rewardStats.poiseRestored + poiseRestored,
    },
  };

  return { player: next, skillId, healthRestored, qiRestored, poiseRestored };
}

function isServerRewardOptionReplacementDecisionRequired(
  player: ServerPlayerState,
  option: ServerRewardOfferOption,
): boolean {
  if (option.kind === "runTreasure") return option.replacementRequired;
  if (option.kind === "newSkill") return getRandomSkillSlots(player.skillBar).length >= 3;
  return false;
}

function applyServerSkillStatReward(
  player: ServerPlayerState,
  statId: SkillStatRewardId,
): Pick<AppliedServerRewardOfferOption, "player" | "healthRestored" | "qiRestored"> {
  const previousStats = player.skillRewardStats;
  const stats = applySkillStatReward(previousStats, statId);
  const healthGain = stats.skillMaxHealthBonus - previousStats.skillMaxHealthBonus;
  const qiGain = stats.skillMaxQiBonus - previousStats.skillMaxQiBonus;
  const baseMaxHealth = Math.max(1, player.maxHealth - previousStats.skillMaxHealthBonus);
  const baseMaxQi = Math.max(1, player.maxQi - previousStats.skillMaxQiBonus);
  const maxHealth = baseMaxHealth + stats.skillMaxHealthBonus;
  const maxQi = baseMaxQi + stats.skillMaxQiBonus;
  return {
    player: {
      ...player,
      maxHealth,
      health: Math.min(maxHealth, player.health + Math.max(0, healthGain)),
      maxQi,
      qi: Math.min(maxQi, player.qi + Math.max(0, qiGain)),
      skillRewardStats: stats,
    },
    healthRestored: Math.max(0, healthGain),
    qiRestored: Math.max(0, qiGain),
  };
}

function applyServerMartialInsightReward(
  player: ServerPlayerState,
  insightId: MartialInsightId,
): Pick<AppliedServerRewardOfferOption, "player" | "poiseRestored"> {
  if (player.progression.martialInsights.includes(insightId)) return { player, poiseRestored: 0 };
  const progression = recomputeServerPlayerProgression({
    ...player.progression,
    martialInsights: [...player.progression.martialInsights, insightId],
  });
  const applied = applyServerProgressionVitals(player, progression);
  return {
    player: applied.player,
    poiseRestored: applied.poiseRestored,
  };
}

function applyServerRunTreasureReward(
  player: ServerPlayerState,
  treasureId: RunTreasureId,
  replaceSlot?: number,
): Pick<AppliedServerRewardOfferOption, "player" | "healthRestored" | "qiRestored"> {
  const currentTreasures = player.progression.runTreasures;
  const nextTreasures = addRunTreasureToLoadout(currentTreasures, treasureId);
  if (nextTreasures) {
    return {
      player: applyServerProgressionVitals(
        player,
        recomputeServerPlayerProgression({ ...player.progression, runTreasures: nextTreasures }),
      ).player,
      healthRestored: 0,
      qiRestored: 0,
    };
  }

  const replacement =
    Number.isInteger(replaceSlot) && replaceSlot !== undefined
      ? replaceRunTreasureInLoadout(currentTreasures, replaceSlot, treasureId)
      : null;
  if (replacement) {
    return {
      player: applyServerProgressionVitals(
        player,
        recomputeServerPlayerProgression({ ...player.progression, runTreasures: replacement }),
      ).player,
      healthRestored: 0,
      qiRestored: 0,
    };
  }

  const conversion =
    getRunTreasureResonanceReward(treasureId, currentTreasures) ?? getRunTreasureDistillReward(treasureId);
  const applied = applyServerSkillStatReward(player, conversion.statId);
  return applied;
}

function toSkillRewardHistoryOptions(options: readonly ServerRewardOfferOption[]): SkillRewardOption[] {
  const historyOptions: SkillRewardOption[] = [];
  for (const option of options) {
    if (option.kind === "newSkill") {
      historyOptions.push({
        kind: "newSkill",
        skillId: option.skillId,
        label: option.label,
        description: option.description,
        category: getSkillRewardMetadata(option.skillId).category,
        categoryLabel: option.categoryLabel,
        recommendation: option.recommendation,
      });
      continue;
    }
    if (option.kind === "upgradeSkill") {
      historyOptions.push({
        kind: "upgradeSkill",
        skillId: option.skillId,
        nextLevel: option.nextLevel,
        label: option.label,
        description: option.description,
        category: getSkillRewardMetadata(option.skillId).category,
        categoryLabel: option.categoryLabel,
        recommendation: option.recommendation,
      });
      continue;
    }
    if (option.kind === "skillStat") {
      historyOptions.push({
        kind: "stat",
        statId: option.statId,
        label: option.label,
        description: option.description,
        category: "stat",
        categoryLabel: option.categoryLabel,
        recommendation: option.recommendation,
      });
    }
  }
  return historyOptions;
}

function applyServerItemUse(player: ServerPlayerState, itemId: ItemId, nowMs: number): AppliedServerItemUse {
  let next: ServerPlayerState = {
    ...player,
    inventory: removeServerInventoryItem(player.inventory, itemId, nowMs),
    nextItemUseAtMs: nowMs + ItemUseCooldownMs,
    buffs: { ...player.buffs },
    rewardStats: {
      ...player.rewardStats,
      itemsUsed: player.rewardStats.itemsUsed + 1,
    },
  };
  let healthRestored = 0;
  let qiRestored = 0;
  let poiseRestored = 0;
  let durationMs = 0;
  let buffsApplied = 0;
  const healMultiplier = getServerItemHealMultiplier(player);

  switch (itemId) {
    case "healthPotion": {
      const health = Math.min(
        next.maxHealth,
        next.health + Math.round(ItemEffects.healthPotion.healHealth * healMultiplier),
      );
      healthRestored = Math.max(0, health - next.health);
      next = { ...next, health };
      break;
    }
    case "qiPotion": {
      const qi = Math.min(next.maxQi, next.qi + Math.round(ItemEffects.qiPotion.healQi * healMultiplier));
      qiRestored = Math.max(0, qi - next.qi);
      next = { ...next, qi };
      break;
    }
    case "poisePotion": {
      const poise = Math.min(
        next.maxPoise,
        next.poise + Math.round(ItemEffects.poisePotion.healPoise * healMultiplier),
      );
      poiseRestored = Math.max(0, poise - next.poise);
      next = { ...next, poise };
      break;
    }
    case "attackScroll": {
      durationMs = ItemConfigs.attackScroll.durationMs;
      buffsApplied = 1;
      next = {
        ...next,
        buffs: {
          ...next.buffs,
          attackDamageBonus: ItemEffects.attackScroll.damageBonus,
          attackBonusUntilMs: nowMs + durationMs,
        },
      };
      break;
    }
    case "speedScroll": {
      durationMs = ItemConfigs.speedScroll.durationMs;
      buffsApplied = 1;
      next = {
        ...next,
        buffs: {
          ...next.buffs,
          speedBonus: ItemEffects.speedScroll.speedBonus,
          speedBonusUntilMs: nowMs + durationMs,
        },
      };
      break;
    }
    case "shieldScroll": {
      durationMs = ItemConfigs.shieldScroll.durationMs;
      buffsApplied = 1;
      next = {
        ...next,
        buffs: {
          ...next.buffs,
          damageReduction: ItemEffects.shieldScroll.damageReduction,
          damageReductionUntilMs: nowMs + durationMs,
        },
      };
      break;
    }
    case "smokeBomb": {
      durationMs = ItemConfigs.smokeBomb.durationMs;
      buffsApplied = 1;
      next = {
        ...next,
        buffs: {
          ...next.buffs,
          speedBonus: Math.max(next.buffs.speedBonus, ItemEffects.smokeBomb.speedBonus),
          speedBonusUntilMs: Math.max(next.buffs.speedBonusUntilMs, nowMs + durationMs),
        },
        skillEffects: {
          ...next.skillEffects,
          invulnerableUntilMs: Math.max(
            next.skillEffects.invulnerableUntilMs,
            nowMs + ItemEffects.smokeBomb.invulnerableMs,
          ),
        },
      };
      break;
    }
    case "poisonDart":
    case "thunderPellet":
    case "caltrops":
      buffsApplied = 1;
      break;
  }

  next = {
    ...next,
    rewardStats: {
      ...next.rewardStats,
      healthRestored: next.rewardStats.healthRestored + healthRestored,
      qiRestored: next.rewardStats.qiRestored + qiRestored,
      poiseRestored: next.rewardStats.poiseRestored + poiseRestored,
      buffsApplied: next.rewardStats.buffsApplied + buffsApplied,
    },
  };

  return { player: next, healthRestored, qiRestored, poiseRestored, durationMs };
}

function canApplyServerItemUse(player: ServerPlayerState, itemId: ItemId): boolean {
  if (itemId === "healthPotion") return player.health < player.maxHealth;
  if (itemId === "qiPotion") return player.qi < player.maxQi;
  if (itemId === "poisePotion") return player.poise < player.maxPoise;
  if (itemId === "poisonDart" || itemId === "thunderPellet" || itemId === "caltrops") return true;
  return ItemConfigs[itemId]?.durationMs > 0;
}

function getServerItemHealMultiplier(player: ServerPlayerState): number {
  const progression = getServerProgression(player);
  return (
    1 +
    progression.insightItemHealBonus +
    progression.relicItemHealBonus +
    progression.runTreasureItemHealBonus +
    getSkillSynergyRuntime(player.skillBar).healMultiplier
  );
}

function isServerTimedItemActive(player: ServerPlayerState, itemId: ItemId, nowMs: number): boolean {
  if (itemId === "attackScroll") return nowMs < player.buffs.attackBonusUntilMs;
  if (itemId === "speedScroll") return nowMs < player.buffs.speedBonusUntilMs;
  if (itemId === "smokeBomb") return nowMs < player.buffs.speedBonusUntilMs;
  if (itemId === "shieldScroll") return nowMs < player.buffs.damageReductionUntilMs;
  return false;
}

function addServerInventoryItem(
  inventory: readonly ServerInventoryItem[],
  id: ItemId,
  nowMs: number,
): ServerInventoryItem[] {
  const existing = inventory.find((item) => item.id === id);
  if (existing) {
    return inventory.map((item) =>
      item.id === id ? { ...item, count: item.count + 1, updatedAtMs: nowMs } : { ...item },
    );
  }

  return [
    ...inventory.map((item) => ({ ...item })),
    {
      id,
      count: 1,
      firstClaimedAtMs: nowMs,
      updatedAtMs: nowMs,
    },
  ];
}

function removeServerInventoryItem(
  inventory: readonly ServerInventoryItem[],
  id: ItemId,
  nowMs: number,
): ServerInventoryItem[] {
  return inventory
    .map((item) =>
      item.id === id
        ? {
            ...item,
            count: Math.max(0, item.count - 1),
            updatedAtMs: nowMs,
          }
        : { ...item },
    )
    .filter((item) => item.count > 0);
}

function createEmptyPlayerBuffState(): ServerPlayerBuffState {
  return {
    attackDamageBonus: 0,
    attackBonusUntilMs: 0,
    speedBonus: 0,
    speedBonusUntilMs: 0,
    damageReduction: 0,
    damageReductionUntilMs: 0,
  };
}

function createEmptyPlayerSkillEffectState(): ServerPlayerSkillEffectState {
  return {
    invulnerableUntilMs: 0,
    ironWallUntilMs: 0,
    damageReduction: 0,
    damageReductionUntilMs: 0,
    speedBonus: 0,
    speedBonusUntilMs: 0,
  };
}

function createEmptyPlayerControlState(): ServerPlayerControlState {
  return {
    moveSpeedMultiplier: 1,
    moveSpeedMultiplierUntilMs: 0,
    immobilizedUntilMs: 0,
    attackDisabledUntilMs: 0,
  };
}

function createEmptyPlayerActionState(): ServerPlayerActionState {
  return {
    dashX: 0,
    dashY: 0,
    dashUntilMs: 0,
    dashSkillDamageUntilMs: 0,
    isGuarding: false,
    guardStartedAtMs: null,
    parryWindowUntilMs: 0,
    counterUntilMs: 0,
  };
}

function createEmptyPlayerRewardStats(): ServerPlayerRewardStats {
  return {
    lootClaimed: 0,
    itemsUsed: 0,
    qiAttacksUsed: 0,
    skillsUsed: 0,
    qiSpent: 0,
    healthRestored: 0,
    qiRestored: 0,
    poiseRestored: 0,
    buffsApplied: 0,
  };
}

function createDefaultServerInventory(nowMs: number): ServerInventoryItem[] {
  return DefaultItemBar.filter((item) => item.count > 0).map((item) => ({
    id: item.id,
    count: item.count,
    firstClaimedAtMs: nowMs,
    updatedAtMs: nowMs,
  }));
}

function createServerStartingInventory(
  nowMs: number,
  progression: ServerPlayerProgressionState,
): ServerInventoryItem[] {
  let inventory = createDefaultServerInventory(nowMs);
  for (const grant of getRelicItemGrants(progression.relics)) {
    for (let count = 0; count < grant.count; count++) {
      inventory = addServerInventoryItem(inventory, grant.id, nowMs);
    }
  }
  return inventory;
}

function createEmptySkillCooldowns(skillBar: readonly SkillSlot[] = createInitialSkillBar()): number[] {
  return skillBar.map(() => 0);
}

function createServerPlayerSkillBar(sectId: SectId): SkillSlot[] {
  return applySectSkillLoadout(createInitialSkillBar(sectId), sectId);
}

function getServerProgressionMaxPoise(baseMaxPoise: number, progression: ServerPlayerProgressionState): number {
  return Math.round(baseMaxPoise * (1 + progression.sectMaxPoiseBonus) * (1 + progression.insightMaxPoiseBonus));
}

function createServerPlayerProgression(
  request: JoinAuthoritativeMatchRequest["progression"],
): ServerPlayerProgressionState {
  const hasRequestedProgression = request !== undefined;
  const sectId = isSectId(request?.sectId) ? request.sectId : DefaultSectId;
  const sectStats = hasRequestedProgression ? getSectBuildStats(sectId) : getSectBuildStatsForLegacyJoin();
  const martialInsights = normalizeMartialInsightIds(request?.martialInsights);
  const insightStats = getMartialInsightStats(martialInsights);
  const relics = normalizeRelicIds(request?.relics);
  const relicStats = getCombinedRelicStats(relics);
  const runTreasures = normalizeRunTreasureIds(request?.runTreasures);
  const runTreasureRuntime = getRunTreasureRuntime(runTreasures);

  return {
    sectId,
    martialInsights,
    relics,
    runTreasures,
    sectDamageBonus: sectStats.damageBonus,
    sectQiRegenBonus: sectStats.qiRegenBonus,
    sectMoveSpeedBonus: sectStats.moveSpeedBonus,
    sectMaxPoiseBonus: sectStats.maxPoiseBonus,
    ...insightStats,
    ...relicStats,
    runTreasureDamageBonus: runTreasureRuntime.damageBonus,
    runTreasureSkillDamageBonus: runTreasureRuntime.skillDamageBonus,
    runTreasurePoiseDamageBonus: runTreasureRuntime.poiseDamageBonus,
    runTreasureDamageReduction: runTreasureRuntime.damageReduction,
    runTreasureMoveSpeedBonus: runTreasureRuntime.moveSpeedBonus,
    runTreasureItemHealBonus: runTreasureRuntime.itemHealBonus,
    runTreasureLowHealthDamageBonus: runTreasureRuntime.lowHealthDamageBonus,
    runTreasureLowHealthLifeStealRatio: runTreasureRuntime.lowHealthLifeStealRatio,
    runTreasureSkillCooldownReduction: runTreasureRuntime.skillCooldownReduction,
    runTreasureDashSkillDamageBonus: runTreasureRuntime.dashSkillDamageBonus,
    runTreasurePoiseBreakCooldownRefundMs: runTreasureRuntime.poiseBreakCooldownRefundMs,
    runTreasureFlawlessDamageBonus: runTreasureRuntime.flawlessDamageBonus,
    runTreasureFlawlessWindowMs: runTreasureRuntime.flawlessWindowMs,
  };
}

function getSectBuildStatsForLegacyJoin() {
  return {
    damageBonus: 0,
    qiRegenBonus: 0,
    moveSpeedBonus: 0,
    maxPoiseBonus: 0,
  };
}

function cloneServerPlayerProgression(progression: ServerPlayerProgressionState): ServerPlayerProgressionState {
  return {
    ...progression,
    martialInsights: [...progression.martialInsights],
    relics: [...progression.relics],
    runTreasures: [...progression.runTreasures],
  };
}

function recomputeServerPlayerProgression(progression: ServerPlayerProgressionState): ServerPlayerProgressionState {
  const martialInsights = normalizeMartialInsightIds(progression.martialInsights);
  const insightStats = getMartialInsightStats(martialInsights);
  const relics = normalizeRelicIds(progression.relics);
  const relicStats = getCombinedRelicStats(relics);
  const runTreasures = normalizeRunTreasureIds(progression.runTreasures);
  const runTreasureRuntime = getRunTreasureRuntime(runTreasures);

  return {
    ...progression,
    martialInsights,
    relics,
    runTreasures,
    ...insightStats,
    ...relicStats,
    runTreasureDamageBonus: runTreasureRuntime.damageBonus,
    runTreasureSkillDamageBonus: runTreasureRuntime.skillDamageBonus,
    runTreasurePoiseDamageBonus: runTreasureRuntime.poiseDamageBonus,
    runTreasureDamageReduction: runTreasureRuntime.damageReduction,
    runTreasureMoveSpeedBonus: runTreasureRuntime.moveSpeedBonus,
    runTreasureItemHealBonus: runTreasureRuntime.itemHealBonus,
    runTreasureLowHealthDamageBonus: runTreasureRuntime.lowHealthDamageBonus,
    runTreasureLowHealthLifeStealRatio: runTreasureRuntime.lowHealthLifeStealRatio,
    runTreasureSkillCooldownReduction: runTreasureRuntime.skillCooldownReduction,
    runTreasureDashSkillDamageBonus: runTreasureRuntime.dashSkillDamageBonus,
    runTreasurePoiseBreakCooldownRefundMs: runTreasureRuntime.poiseBreakCooldownRefundMs,
    runTreasureFlawlessDamageBonus: runTreasureRuntime.flawlessDamageBonus,
    runTreasureFlawlessWindowMs: runTreasureRuntime.flawlessWindowMs,
  };
}

function applyServerProgressionVitals(
  player: ServerPlayerState,
  progression: ServerPlayerProgressionState,
): { player: ServerPlayerState; poiseRestored: number } {
  const previousPoise = player.poise;
  const previousMaxPoise = player.maxPoise;
  const maxPoise = getServerProgressionMaxPoise(PlayerConfig.maxPoise, progression);
  const poiseRatio = previousMaxPoise > 0 ? previousPoise / previousMaxPoise : 1;
  const poise = Math.min(maxPoise, Math.max(previousPoise, Math.round(maxPoise * poiseRatio)));
  return {
    player: {
      ...player,
      maxPoise,
      poise,
      progression,
    },
    poiseRestored: Math.max(0, poise - previousPoise),
  };
}

function cloneServerRewardOffer(offer: ServerRewardOffer | null): ServerRewardOffer | null {
  if (!offer) return null;
  return {
    ...offer,
    options: offer.options.map((option) => ({ ...option })),
  };
}

function normalizeMartialInsightIds(ids: readonly MartialInsightId[] | undefined): MartialInsightId[] {
  return uniqueValidIds(ids, (id): id is MartialInsightId => id in MartialInsightConfigs);
}

function normalizeRelicIds(ids: readonly RelicId[] | undefined): RelicId[] {
  return uniqueValidIds(ids, (id): id is RelicId => id in RelicConfigs);
}

function normalizeRunTreasureIds(ids: readonly RunTreasureId[] | undefined): RunTreasureId[] {
  return uniqueValidIds(ids, (id): id is RunTreasureId => id in RunTreasureConfigs);
}

function uniqueValidIds<T extends string>(ids: readonly string[] | undefined, isValid: (id: string) => id is T): T[] {
  const result: T[] = [];
  for (const id of ids ?? []) {
    if (isValid(id) && !result.includes(id)) result.push(id);
  }
  return result;
}

function getServerProgression(player: ServerPlayerState): ServerPlayerProgressionState {
  return player.progression;
}

function getServerPlayerEffectState(player: ServerPlayerState, nowMs: number) {
  const progression = getServerProgression(player);
  const timedSpeedBonus = Math.max(
    nowMs < player.buffs.speedBonusUntilMs ? player.buffs.speedBonus : 0,
    nowMs < player.skillEffects.speedBonusUntilMs ? player.skillEffects.speedBonus : 0,
  );
  const timedDamageReduction = Math.max(
    nowMs < player.buffs.damageReductionUntilMs ? player.buffs.damageReduction : 0,
    nowMs < player.skillEffects.damageReductionUntilMs ? player.skillEffects.damageReduction : 0,
  );

  return {
    health: player.health,
    maxHealth: player.maxHealth,
    lastDamageTakenAt: player.lastDamageTakenAtMs,
    damageMultiplier: 1,
    sectDamageBonus: progression.sectDamageBonus,
    relicDamageBonus: progression.relicDamageBonus,
    runTreasureDamageBonus: progression.runTreasureDamageBonus,
    runTreasureLowHealthDamageBonus: progression.runTreasureLowHealthDamageBonus,
    runTreasureFlawlessDamageBonus: progression.runTreasureFlawlessDamageBonus,
    runTreasureFlawlessWindowMs: progression.runTreasureFlawlessWindowMs,
    insightDamageBonus: progression.insightDamageBonus,
    skillDamageBonus: player.skillRewardStats.skillDamageBonus,
    sectMoveSpeedBonus: progression.sectMoveSpeedBonus,
    relicMoveSpeedBonus: progression.relicMoveSpeedBonus,
    runTreasureMoveSpeedBonus: progression.runTreasureMoveSpeedBonus,
    insightMoveSpeedBonus: progression.insightMoveSpeedBonus,
    skillMoveSpeedBonus: player.skillRewardStats.skillMoveSpeedBonus,
    skillBar: player.skillBar,
    insightDamageReduction: progression.insightDamageReduction,
    relicDamageReduction: progression.relicDamageReduction,
    relicPoiseDamageBonus: progression.relicPoiseDamageBonus,
    runTreasureDamageReduction: progression.runTreasureDamageReduction,
    runTreasurePoiseDamageBonus: progression.runTreasurePoiseDamageBonus,
    attackBonusUntil: player.buffs.attackBonusUntilMs,
    attackBonusValue: player.buffs.attackDamageBonus,
    speedBonusUntil: timedSpeedBonus > 0 ? nowMs + 1 : 0,
    speedBonusValue: timedSpeedBonus,
    shieldReductionUntil: timedDamageReduction > 0 ? nowMs + 1 : 0,
    shieldReductionValue: timedDamageReduction,
    ironWallUntil: player.skillEffects.ironWallUntilMs,
  };
}

function getServerOutgoingDamageMultiplier(
  player: ServerPlayerState,
  nowMs: number,
  attackKind: AuthoritativeAttackKind | "guardCounter",
): number {
  const progression = getServerProgression(player);
  const counterBonus =
    (attackKind === "light" || attackKind === "heavy") && nowMs < player.action.counterUntilMs
      ? PlayerConfig.counterBonus
      : 1;
  const comboBonus = attackKind === "light" || attackKind === "heavy" ? getComboDamageBonus(player.comboCount) : 1;
  const skillTreasureBonus = attackKind === "skill" ? 1 + progression.runTreasureSkillDamageBonus : 1;
  const dashSkillTreasureBonus =
    attackKind === "skill" && nowMs < player.action.dashSkillDamageUntilMs
      ? 1 + progression.runTreasureDashSkillDamageBonus
      : 1;
  return (
    getActiveDamageMultiplier(getServerPlayerEffectState(player, nowMs), nowMs) *
    counterBonus *
    comboBonus *
    skillTreasureBonus *
    dashSkillTreasureBonus
  );
}

function getServerOutgoingPoiseDamageMultiplier(
  player: ServerPlayerState,
  nowMs: number,
  attackKind: AuthoritativeAttackKind,
): number {
  const progression = getServerProgression(player);
  const counterBonus =
    (attackKind === "light" || attackKind === "heavy") && nowMs < player.action.counterUntilMs
      ? PlayerConfig.counterBonus
      : 1;
  const comboBonus = attackKind === "light" || attackKind === "heavy" ? getComboDamageBonus(player.comboCount) : 1;
  const heavyPoiseBonus = attackKind === "heavy" ? 1 + progression.insightHeavyPoiseBonus : 1;
  const relicPoiseBonus =
    attackKind === "light" || attackKind === "heavy" || attackKind === "skill"
      ? 1 + progression.relicPoiseDamageBonus
      : 1;
  const treasurePoiseBonus =
    attackKind === "light" || attackKind === "heavy" || attackKind === "skill"
      ? 1 + progression.runTreasurePoiseDamageBonus
      : 1;
  return (
    getActiveDamageMultiplier(getServerPlayerEffectState(player, nowMs), nowMs) *
    counterBonus *
    comboBonus *
    heavyPoiseBonus *
    relicPoiseBonus *
    treasurePoiseBonus
  );
}

function getActiveServerSpeedBonus(player: ServerPlayerState, nowMs: number): number {
  return Math.max(0, getActiveMoveSpeed(getServerPlayerEffectState(player, nowMs), nowMs) / PlayerConfig.speed - 1);
}

function getActiveServerDamageReduction(player: ServerPlayerState, nowMs: number): number {
  return getActiveDamageReduction(getServerPlayerEffectState(player, nowMs), nowMs);
}

function getIncomingServerDamage(player: ServerPlayerState, rawDamage: number, nowMs: number): number {
  if (nowMs < player.skillEffects.invulnerableUntilMs) return 0;
  const reduction = getActiveServerDamageReduction(player, nowMs);
  return Math.max(0, Math.round(rawDamage * (1 - reduction)));
}

function getNextServerSkillEffects(
  previous: ServerPlayerSkillEffectState,
  skillId: SkillId,
  result: Pick<ReturnType<typeof castSkillState>, "ironWallUntil" | "invulnerableUntil">,
  nowMs: number,
): ServerPlayerSkillEffectState {
  const config = SkillConfigs[skillId];
  const damageReductionUntilMs =
    config.damageReduction !== undefined
      ? Math.max(previous.damageReductionUntilMs, nowMs + config.duration)
      : previous.damageReductionUntilMs;
  const damageReduction =
    config.damageReduction !== undefined && damageReductionUntilMs > nowMs
      ? Math.max(previous.damageReduction, config.damageReduction)
      : previous.damageReduction;

  return {
    invulnerableUntilMs: Math.max(previous.invulnerableUntilMs, result.invulnerableUntil),
    ironWallUntilMs: Math.max(previous.ironWallUntilMs, result.ironWallUntil),
    damageReduction,
    damageReductionUntilMs,
    speedBonus: previous.speedBonus,
    speedBonusUntilMs: previous.speedBonusUntilMs,
  };
}

function getAuthoritativeSkillAttackSpec(player: ServerPlayerState, skillId: SkillId): AttackSpec | null {
  const base = SkillConfigs[skillId].attack;
  if (!base) return null;

  const upgrade = getSkillUpgradeRuntime(skillId, player.skillLevels[skillId] ?? 0);
  return {
    ...base,
    range: Math.round(base.range * upgrade.attackRangeMultiplier),
    damage: Math.round(base.damage * upgrade.attackDamageMultiplier),
    poiseDamage: Math.round(base.poiseDamage * upgrade.attackDamageMultiplier * upgrade.attackPoiseMultiplier),
  };
}

function getServerSkillEffectAttackSpec(player: ServerPlayerState, skillId: SkillId): AttackSpec | null {
  const base = getAuthoritativeSkillAttackSpec(player, skillId);
  if (base) return base;

  const level = player.skillLevels[skillId] ?? 0;
  switch (skillId) {
    case "ironWall":
      return {
        range: 96 + level * 22,
        arc: 360,
        damage: 10 + level * 4,
        poiseDamage: 30 + level * 10,
        knockback: 210,
        duration: 180,
      };
    case "shadowStep":
      return level >= 2
        ? {
            range: 88 + level * 12,
            arc: 360,
            damage: 12 + level * 4,
            poiseDamage: 18 + level * 6,
            knockback: 95,
            duration: 120,
          }
        : null;
    default:
      return null;
  }
}

function createFallbackRejectedPlayer(playerId: string): ServerPlayerState {
  return {
    id: playerId,
    clientId: playerId,
    teamId: playerId,
    spawnId: "rejected",
    playerVariantId: "default",
    weaponKind: getSectBuildConfig(DefaultSectId).startingWeaponId,
    x: 0,
    y: 0,
    maxHealth: PlayerConfig.health,
    health: 0,
    maxQi: PlayerConfig.maxQi,
    qi: 0,
    maxPoise: PlayerConfig.maxPoise,
    poise: 0,
    status: "downed",
    moveX: 0,
    moveY: 0,
    aimAngle: 0,
    lastProcessedInputSequence: 0,
    lastProcessedAttackSequence: 0,
    lastProcessedLootSequence: 0,
    lastProcessedItemSequence: 0,
    lastProcessedReviveSequence: 0,
    lastProcessedPoiSequence: 0,
    lastProcessedRewardSequence: 0,
    nextLightAttackAtMs: 0,
    nextHeavyAttackAtMs: 0,
    nextQiAttackAtMs: 0,
    nextItemUseAtMs: 0,
    comboCount: 0,
    comboWindowUntilMs: 0,
    skillBar: createInitialSkillBar(),
    skillLevels: {},
    skillCooldowns: createEmptySkillCooldowns(),
    inventory: [],
    buffs: createEmptyPlayerBuffState(),
    skillEffects: createEmptyPlayerSkillEffectState(),
    control: createEmptyPlayerControlState(),
    action: createEmptyPlayerActionState(),
    progression: createServerPlayerProgression(undefined),
    skillRewardStats: { ...EmptySkillRewardStats },
    skillRewardOfferHistory: { ...EmptySkillRewardOfferHistory },
    pendingRewardOffer: null,
    lastDamageTakenAtMs: 0,
    rewardStats: createEmptyPlayerRewardStats(),
    downedBy: null,
    downedAtMs: null,
    reviveAvailableAtMs: null,
    spectatingAtMs: null,
    joinedAtMs: 0,
  };
}

function getServerItemAttackSpec(itemId: ItemId): AttackSpec | null {
  switch (itemId) {
    case "poisonDart":
      return {
        range: 430,
        arc: 90,
        damage: ItemEffects.poisonDart.damage,
        poiseDamage: ItemEffects.poisonDart.poiseDamage,
        knockback: 36,
        duration: 120,
      };
    case "thunderPellet":
      return {
        range: ItemEffects.thunderPellet.range,
        arc: 360,
        damage: ItemEffects.thunderPellet.damage,
        poiseDamage: ItemEffects.thunderPellet.poiseDamage,
        knockback: 92,
        duration: 120,
      };
    case "caltrops":
      return {
        range: ItemEffects.caltrops.range,
        arc: 360,
        damage: ItemEffects.caltrops.damage,
        poiseDamage: ItemEffects.caltrops.poiseDamage,
        knockback: 44,
        duration: 120,
      };
    default:
      return null;
  }
}

function getServerItemEnemyControlSpec(itemId: ItemId, nowMs: number): Partial<ServerEnemyControlState> | null {
  switch (itemId) {
    case "poisonDart":
      return { attackDisabledUntilMs: nowMs + ItemEffects.poisonDart.attackDelayMs };
    case "thunderPellet":
      return { attackDisabledUntilMs: nowMs + 240 };
    case "caltrops":
      return {
        moveSpeedMultiplier: 0.55,
        moveSpeedMultiplierUntilMs: nowMs + ItemEffects.caltrops.attackDelayMs,
        attackDisabledUntilMs: nowMs + ItemEffects.caltrops.attackDelayMs,
      };
    default:
      return null;
  }
}

function getServerItemEffectOrigin(
  enemies: readonly ServerEnemyState[],
  player: ServerPlayerState,
  itemId: ItemId,
  attackSpec: AttackSpec,
): ServerPoint {
  if (itemId !== "thunderPellet") return player;

  const targetId = getNearestServerEnemyId(enemies, player, 360, player.aimAngle, Math.PI * 1.2);
  const target = [...targetId].map((id) => enemies.find((enemy) => enemy.id === id)).find(Boolean);
  if (target) return { x: target.x, y: target.y };

  return {
    x: player.x + Math.cos(player.aimAngle) * Math.min(88, attackSpec.range),
    y: player.y + Math.sin(player.aimAngle) * Math.min(88, attackSpec.range),
  };
}

function getServerItemHitEnemyIds(
  enemies: readonly ServerEnemyState[],
  player: ServerPlayerState,
  itemId: ItemId,
  attackSpec: AttackSpec,
): Set<string> {
  if (itemId === "poisonDart") {
    return getNearestServerEnemyId(enemies, player, 430, player.aimAngle, Math.PI * 1.35);
  }

  return getAttackHitEnemyIds(
    enemies,
    getServerItemEffectOrigin(enemies, player, itemId, attackSpec),
    player.aimAngle,
    attackSpec,
  );
}

function getAttackHitEnemyIds(
  enemies: readonly ServerEnemyState[],
  origin: ServerPoint,
  facing: number,
  attackSpec: AttackSpec,
): Set<string> {
  const hitEnemyIds = new Set<string>();
  const halfArc = ((attackSpec.arc / 2) * Math.PI) / 180;
  for (const enemy of enemies) {
    if (enemy.status === "dead") continue;

    const distance = Math.hypot(enemy.x - origin.x, enemy.y - origin.y);
    if (distance > attackSpec.range) continue;

    const angleToEnemy = Math.atan2(enemy.y - origin.y, enemy.x - origin.x);
    const inArc = attackSpec.arc >= 360 || Math.abs(wrapAngle(angleToEnemy - facing)) <= halfArc;
    if (inArc) hitEnemyIds.add(enemy.id);
  }
  return hitEnemyIds;
}

function getNearestServerEnemyId(
  enemies: readonly ServerEnemyState[],
  origin: ServerPoint,
  maxDistance: number,
  facing?: number,
  arc = Math.PI * 2,
): Set<string> {
  let bestId: string | null = null;
  let bestDistanceSq = maxDistance * maxDistance;
  for (const enemy of enemies) {
    if (enemy.status === "dead") continue;
    const dx = enemy.x - origin.x;
    const dy = enemy.y - origin.y;
    const distanceSq = dx * dx + dy * dy;
    if (distanceSq > bestDistanceSq) continue;
    if (facing !== undefined && arc < Math.PI * 2) {
      const angle = Math.atan2(dy, dx);
      if (Math.abs(wrapAngle(angle - facing)) > arc / 2) continue;
    }
    bestId = enemy.id;
    bestDistanceSq = distanceSq;
  }
  return bestId ? new Set([bestId]) : new Set();
}

function getAttackHitPlayerIds(
  players: readonly ServerPlayerState[],
  attacker: ServerPlayerState,
  origin: ServerPoint,
  facing: number,
  attackSpec: AttackSpec,
  config: AuthoritativeMatchConfig,
): Set<string> {
  const hitPlayerIds = new Set<string>();
  const halfArc = ((attackSpec.arc / 2) * Math.PI) / 180;
  for (const player of players) {
    if (player.id === attacker.id || player.status !== "alive") continue;
    if (!config.friendlyFireEnabled && player.teamId === attacker.teamId) continue;

    const distance = Math.hypot(player.x - origin.x, player.y - origin.y);
    if (distance > attackSpec.range) continue;

    const angleToPlayer = Math.atan2(player.y - origin.y, player.x - origin.x);
    const inArc = attackSpec.arc >= 360 || Math.abs(wrapAngle(angleToPlayer - facing)) <= halfArc;
    if (inArc) hitPlayerIds.add(player.id);
  }
  return hitPlayerIds;
}

function createLootDropForEnemy(
  state: AuthoritativeMatchState,
  enemy: ServerEnemyState,
  ownerPlayerId: string,
  offset: number,
): ServerLootDropState | null {
  const roll = seededUnit(`${state.seed}:${enemy.id}:${state.tick}:drop`);
  if (roll > state.config.enemyLootDropChance) return null;

  const kind = LootDropTable[Math.floor(seededUnit(`${enemy.id}:${state.seed}:kind`) * LootDropTable.length)];
  const owner = state.players.find((player) => player.id === ownerPlayerId);
  return {
    id: `loot-${enemy.id}-${state.tick}-${state.lootDrops.length + offset + 1}`,
    kind,
    sourceEnemyId: enemy.id,
    ownerPlayerId,
    ownerTeamId: owner?.teamId ?? null,
    x: enemy.x,
    y: enemy.y,
    status: "available",
    createdAtMs: state.serverTimeMs,
    claimedByPlayerId: null,
    claimedAtMs: null,
  };
}

function createDefaultEnemySpawnAnchors(
  poiAnchors: readonly ServerPoiAnchor[],
  config: AuthoritativeMatchConfig,
  seed: number,
): ServerEnemySpawnAnchor[] {
  const spawnCount = Math.max(0, Math.floor(config.enemySpawnCountPerPoi));
  const anchors: ServerEnemySpawnAnchor[] = [];
  for (const [poiIndex, poi] of poiAnchors.entries()) {
    for (let offset = 0; offset < spawnCount; offset++) {
      const enemyIndex = poiIndex * spawnCount + offset;
      const angle = seededUnit(`${seed}:${poi.id}:${offset}:angle`) * Math.PI * 2;
      const distance = 96 + offset * 44;
      anchors.push({
        id: `${poi.id}-guard-${offset + 1}`,
        kind: DefaultEnemyKindOrder[enemyIndex % DefaultEnemyKindOrder.length],
        poiId: poi.id,
        x: poi.x + Math.cos(angle) * distance,
        y: poi.y + Math.sin(angle) * distance,
      });
    }
  }
  return anchors;
}

function projectServerEnemySpawnAnchor(
  anchor: ServerEnemySpawnAnchor,
  navigationGrid: TileCollisionGrid | null,
): ServerEnemySpawnAnchor {
  if (!navigationGrid) return anchor;
  const point = findNearestTileCollisionWalkablePoint(navigationGrid, anchor, { maxRadius: 192 }) ?? anchor;
  return {
    ...anchor,
    x: point.x,
    y: point.y,
  };
}

function createMapMutationEnemySpawnAnchors(
  mutation: ActiveMapMutation | null,
  poiAnchors: readonly ServerPoiAnchor[],
): ServerEnemySpawnAnchor[] {
  if (!mutation) return [];
  const poi = findPoiAnchorForEncounterNode(poiAnchors, mutation.targetNodeId);
  if (!poi) return [];

  return getMapMutationExtraSpawns(mutation, mutation.targetNodeId).map(([kind, x, y], index) => ({
    id: `${poi.id}-mutation-${index + 1}`,
    kind,
    poiId: poi.id,
    x: poi.x + x,
    y: poi.y + y,
  }));
}

function createServerOpportunityStates(options: {
  seed: number;
  nowMs: number;
  poiAnchors: readonly ServerPoiAnchor[];
  selectedNodeIds: readonly EncounterNodeId[];
  safeZone: SafeZoneSnapshot;
  mapMutation: ActiveMapMutation | null;
}): ServerOpportunityState[] {
  const opportunities: ServerOpportunityState[] = [];
  for (const nodeId of options.selectedNodeIds) {
    const poi = findPoiAnchorForEncounterNode(options.poiAnchors, nodeId);
    if (!poi) continue;

    const service = getPoiService(nodeId);
    opportunities.push(
      createServerOpportunityState({
        id: `${poi.id}:service`,
        kind: "poiService",
        label: service.label,
        poi,
        rewardEffect: service.effect,
        nowMs: options.nowMs,
        expiresAtMs: null,
      }),
    );

    const tideEdge = getTideEdgeOpportunity(EncounterNodes[nodeId], poi, options.safeZone);
    if (tideEdge) {
      opportunities.push(
        createServerOpportunityState({
          id: `${poi.id}:tide-edge`,
          kind: "tideEdge",
          label: tideEdge.label,
          poi,
          rewardEffect: getTideEdgeOpportunityRewardEffect(tideEdge),
          nowMs: options.nowMs,
          expiresAtMs: options.nowMs + (tideEdge.riskLevel >= 3 ? 34_000 : 42_000),
        }),
      );
    }
  }

  if (options.mapMutation) {
    const poi = findPoiAnchorForEncounterNode(options.poiAnchors, options.mapMutation.targetNodeId);
    if (poi) {
      opportunities.push(
        createServerOpportunityState({
          id: `${poi.id}:map-mutation`,
          kind: "mapMutation",
          label: options.mapMutation.config.label,
          poi,
          rewardEffect: options.mapMutation.config.rewardEffect,
          nowMs: options.nowMs,
          expiresAtMs: options.nowMs + 48_000,
        }),
      );
    }
  }

  return opportunities;
}

function createServerOpportunityState(options: {
  id: string;
  kind: ServerOpportunityKind;
  label: string;
  poi: ServerPoiAnchor;
  rewardEffect: OpportunityRewardEffect;
  nowMs: number;
  expiresAtMs: number | null;
}): ServerOpportunityState {
  return {
    id: options.id,
    kind: options.kind,
    label: options.label,
    poiId: options.poi.id,
    x: options.poi.x,
    y: options.poi.y,
    status: "available",
    rewardEffect: { ...options.rewardEffect },
    ownerTeamId: null,
    ownerPlayerId: null,
    expiresAtMs: options.expiresAtMs,
    claimedByPlayerId: null,
    claimedAtMs: null,
    lastUpdatedAtMs: options.nowMs,
  };
}

function createServerEnemyState(
  anchor: ServerEnemySpawnAnchor,
  index: number,
  nowMs: number,
  calamity: CalamityTierConfig,
  nightlordId: NightlordId,
  selectedNodeIds: readonly EncounterNodeId[],
): ServerEnemyState {
  const kind = anchor.kind ?? DefaultEnemyKindOrder[index % DefaultEnemyKindOrder.length];
  const config = EnemyConfigs[kind];
  const scaled = scaleCalamityEnemyVitals({ health: config.health, poise: config.poise }, calamity);
  const isBoss = kind === "boss";
  const health = isBoss
    ? Math.max(1, Math.round(scaled.health * getNightlordBossHealthMultiplierForRoutes(nightlordId, selectedNodeIds)))
    : scaled.health;
  const bossPhase = isBoss ? getNightlordBossPhase(nightlordId, health, health) : null;
  return {
    id: anchor.id ?? `enemy-${index + 1}`,
    kind,
    poiId: anchor.poiId ?? null,
    homeX: anchor.x,
    homeY: anchor.y,
    x: anchor.x,
    y: anchor.y,
    health,
    maxHealth: health,
    poise: scaled.poise,
    maxPoise: scaled.poise,
    bossPhase,
    status: "idle",
    targetPlayerId: null,
    facing: 0,
    lastHitByPlayerId: null,
    nextAttackAtMs: nowMs,
    control: createEmptyEnemyControlState(),
    lastUpdatedAtMs: nowMs,
  };
}

function createEmptyEnemyControlState(): ServerEnemyControlState {
  return {
    moveSpeedMultiplier: 1,
    moveSpeedMultiplierUntilMs: 0,
    immobilizedUntilMs: 0,
    attackDisabledUntilMs: 0,
  };
}

function createOpenPoiState(anchor: ServerPoiAnchor, nowMs: number): ServerPoiState {
  return {
    id: anchor.id,
    label: anchor.label,
    x: anchor.x,
    y: anchor.y,
    status: "open",
    ownerTeamId: null,
    ownerPlayerId: null,
    occupantPlayerIds: [],
    firstClaimedAtMs: null,
    lastUpdatedAtMs: nowMs,
  };
}

function appendEvent(
  state: AuthoritativeMatchState,
  event: Omit<AuthoritativeMatchEvent, "id" | "serverTimeMs">,
): AuthoritativeMatchState {
  return {
    ...state,
    events: [
      ...state.events,
      {
        ...event,
        id: state.nextEventId,
        serverTimeMs: state.serverTimeMs,
      },
    ],
    nextEventId: state.nextEventId + 1,
  };
}

function withTelemetry(state: AuthoritativeMatchState): AuthoritativeMatchState {
  return {
    ...state,
    telemetry: createTelemetry(
      state.players,
      state.poiStates,
      state.opportunityStates,
      getMatchSafeZoneSnapshot(state),
    ),
  };
}

export function createAuthoritativeRevivePressureSummary(
  state: Pick<AuthoritativeMatchState, "players" | "serverTimeMs" | "config">,
): AuthoritativeRevivePressureSummary {
  const downedPlayers = state.players.filter((player) => player.status === "downed");
  const alivePlayers = state.players.filter((player) => player.status === "alive");
  const reviveCandidates = downedPlayers.flatMap((downed) =>
    alivePlayers
      .filter((alive) => alive.teamId === downed.teamId)
      .map((alive) => ({
        downed,
        reviver: alive,
        distance: Math.hypot(alive.x - downed.x, alive.y - downed.y),
      })),
  );
  const nearest = reviveCandidates.sort((a, b) => a.distance - b.distance)[0] ?? null;
  const readyDowned = downedPlayers.filter(
    (player) => player.reviveAvailableAtMs !== null && state.serverTimeMs >= player.reviveAvailableAtMs,
  );
  const readyInRadius = readyDowned.filter((downed) =>
    alivePlayers.some(
      (alive) =>
        alive.teamId === downed.teamId &&
        Math.hypot(alive.x - downed.x, alive.y - downed.y) <= state.config.reviveRadius,
    ),
  );
  const reviveAvailableIn = minNullable(
    downedPlayers
      .filter((player) => player.reviveAvailableAtMs !== null)
      .map((player) => Math.max(0, (player.reviveAvailableAtMs ?? 0) - state.serverTimeMs)),
  );
  const reviveWindow = minNullable(
    downedPlayers
      .filter((player) => player.spectatingAtMs !== null)
      .map((player) => Math.max(0, (player.spectatingAtMs ?? 0) - state.serverTimeMs)),
  );
  const pressureLevel = getRevivePressureLevel(
    downedPlayers.length,
    readyInRadius.length,
    reviveAvailableIn,
    reviveWindow,
  );
  return {
    downedCount: downedPlayers.length,
    readyCount: readyDowned.length,
    nearestDownedPlayerId: nearest?.downed.id ?? null,
    nearestReviverPlayerId: nearest?.reviver.id ?? null,
    nearestReviveDistance: nearest ? Math.round(nearest.distance) : null,
    reviveRadius: state.config.reviveRadius,
    reviveDelayMs: state.config.reviveDelayMs,
    downedSpectateAfterMs: state.config.downedSpectateAfterMs,
    reviveHealthRatio: roundTo(state.config.reviveHealthRatio, 3),
    shortestReviveAvailableInMs: reviveAvailableIn,
    shortestReviveWindowMs: reviveWindow,
    pressureLevel,
    pressureLabel: getRevivePressureLabel(pressureLevel, downedPlayers.length, readyInRadius.length),
  };
}

export function createAuthoritativeNightlordCoopScalingSummary(
  state: Pick<AuthoritativeMatchState, "players" | "enemies" | "config">,
): AuthoritativeNightlordCoopScalingSummary {
  const playerCount = Math.max(1, state.players.length);
  const extraPlayers = Math.max(0, playerCount - 1);
  const bossHealthMultiplier = getNightlordCoopBossHealthMultiplier(playerCount, state.config);
  const bossPoiseMultiplier = getNightlordCoopBossPoiseMultiplier(playerCount, state.config);
  const bossAttackDelayMultiplier = getNightlordCoopBossAttackDelayMultiplier(playerCount, state.config);
  const appliedBossCount = state.enemies.filter((enemy) => enemy.kind === "boss" || enemy.bossPhase !== null).length;
  return {
    playerCount,
    extraPlayers,
    bossHealthMultiplier,
    bossPoiseMultiplier,
    bossAttackDelayMultiplier,
    appliedBossCount,
    label:
      extraPlayers <= 0
        ? "Solo Nightlord baseline"
        : `Co-op Nightlord x${bossHealthMultiplier.toFixed(2)} HP / x${bossPoiseMultiplier.toFixed(2)} poise`,
  };
}

function applyNightlordCoopScalingToBosses(
  enemies: readonly ServerEnemyState[],
  playerCount: number,
  config: AuthoritativeMatchConfig,
): ServerEnemyState[] {
  const healthMultiplier = getNightlordCoopBossHealthMultiplier(playerCount, config);
  const poiseMultiplier = getNightlordCoopBossPoiseMultiplier(playerCount, config);
  if (healthMultiplier === 1 && poiseMultiplier === 1) return [...enemies];

  return enemies.map((enemy) => {
    if (enemy.kind !== "boss" && enemy.bossPhase === null) return enemy;
    const healthRatio = enemy.maxHealth > 0 ? enemy.health / enemy.maxHealth : 1;
    const poiseRatio = enemy.maxPoise > 0 ? enemy.poise / enemy.maxPoise : 1;
    const maxHealth = Math.max(1, Math.round(enemy.maxHealth * healthMultiplier));
    const maxPoise = Math.max(1, Math.round(enemy.maxPoise * poiseMultiplier));
    return {
      ...enemy,
      health: Math.max(1, Math.round(maxHealth * healthRatio)),
      maxHealth,
      poise: Math.max(0, Math.round(maxPoise * poiseRatio)),
      maxPoise,
    };
  });
}

function getNightlordCoopBossHealthMultiplier(playerCount: number, config: AuthoritativeMatchConfig): number {
  const extraPlayers = Math.max(0, Math.floor(playerCount) - 1);
  return roundTo(1 + extraPlayers * Math.max(0, config.coopBossHealthPerExtraPlayer), 3);
}

function getNightlordCoopBossPoiseMultiplier(playerCount: number, config: AuthoritativeMatchConfig): number {
  const extraPlayers = Math.max(0, Math.floor(playerCount) - 1);
  return roundTo(1 + extraPlayers * Math.max(0, config.coopBossPoisePerExtraPlayer), 3);
}

function getNightlordCoopBossAttackDelayMultiplier(playerCount: number, config: AuthoritativeMatchConfig): number {
  const extraPlayers = Math.max(0, Math.floor(playerCount) - 1);
  const reduction = extraPlayers * Math.max(0, config.coopBossAttackDelayReductionPerExtraPlayer);
  return roundTo(clamp(1 - reduction, 0.82, 1), 3);
}

function getRevivePressureLevel(
  downedCount: number,
  readyInRadiusCount: number,
  reviveAvailableInMs: number | null,
  reviveWindowMs: number | null,
): AuthoritativeRevivePressureLevel {
  if (downedCount <= 0) return "none";
  if (reviveWindowMs !== null && reviveWindowMs <= 5000) return "critical";
  if (reviveWindowMs !== null && reviveWindowMs <= 12000) return "urgent";
  if (readyInRadiusCount > 0) return "ready";
  if (reviveAvailableInMs !== null && reviveAvailableInMs <= 0) return "urgent";
  return "waiting";
}

function getRevivePressureLabel(
  level: AuthoritativeRevivePressureLevel,
  downedCount: number,
  readyInRadiusCount: number,
): string {
  switch (level) {
    case "none":
      return "Party stable";
    case "waiting":
      return `${downedCount} ally down, revive window arming`;
    case "ready":
      return `${readyInRadiusCount} ally ready for revive`;
    case "urgent":
      return `${downedCount} ally down, rotate now`;
    case "critical":
      return `${downedCount} ally near spectate`;
  }
}

function createTelemetry(
  players: readonly ServerPlayerState[],
  poiStates: readonly ServerPoiState[],
  opportunityStates: readonly ServerOpportunityState[],
  safeZone: SafeZoneSnapshot | null,
): AuthoritativeMatchTelemetry {
  const alive = players.filter((player) => player.status === "alive");
  const edgeDistances = safeZone
    ? alive.map((player) => getDistanceFromSafeZoneEdge(safeZone, player.x, player.y))
    : [];
  return {
    playerCount: players.length,
    aliveCount: alive.length,
    downedCount: players.filter((player) => player.status === "downed").length,
    claimedPoiCount: poiStates.filter((poi) => poi.status === "claimed").length,
    contestedPoiCount: poiStates.filter((poi) => poi.status === "contested").length,
    circleDownCount: players.filter((player) => player.downedBy === "circle").length,
    averageDistanceToSafeZoneEdge: average(edgeDistances),
    averageDistanceToNearestOpponent: average(alive.map((player) => getNearestOpponentDistance(player, alive))),
    availableOpportunityCount: opportunityStates.filter((opportunity) => opportunity.status === "available").length,
  };
}

function getNearestOpponentDistance(player: ServerPlayerState, players: readonly ServerPlayerState[]): number {
  const distances = players
    .filter((other) => other.id !== player.id && other.teamId !== player.teamId)
    .map((other) => Math.hypot(other.x - player.x, other.y - player.y));
  return distances.length > 0 ? Math.min(...distances) : Number.NaN;
}

function getMatchSafeZoneSnapshot(state: AuthoritativeMatchState): SafeZoneSnapshot {
  return getSafeZoneSnapshot(createSafeZoneState(state.safeZoneConfig, state.safeZoneStartedAtMs), state.serverTimeMs);
}

function groupInputsByPlayer(inputs: readonly AuthoritativePlayerInput[]): Map<string, AuthoritativePlayerInput[]> {
  const groups = new Map<string, AuthoritativePlayerInput[]>();
  for (const input of inputs) {
    groups.set(input.playerId, [...(groups.get(input.playerId) ?? []), input]);
  }
  return groups;
}

function normalizePlayerVariantId(value: PlayerArtVariantId | undefined): PlayerArtVariantId {
  if (
    value === "default" ||
    value === "female" ||
    value === "monk" ||
    value === "nun" ||
    value === "tangmen" ||
    value === "wudu"
  ) {
    return value;
  }
  return "default";
}

function normalizeEncounterNodeIds(values: readonly EncounterNodeId[]): EncounterNodeId[] {
  const validIds = new Set(EncounterNodeList.map((node) => node.id));
  const normalized: EncounterNodeId[] = [];
  for (const value of values) {
    if (validIds.has(value) && !normalized.includes(value)) {
      normalized.push(value);
    }
  }
  return normalized;
}

function findPoiAnchorForEncounterNode(
  poiAnchors: readonly ServerPoiAnchor[],
  nodeId: EncounterNodeId,
): ServerPoiAnchor | null {
  const node = EncounterNodes[nodeId];
  const normalizedNodeId = normalizeTextId(nodeId);
  const normalizedLabel = normalizeTextId(node.label);
  return (
    poiAnchors.find((poi) => normalizeTextId(poi.id) === normalizedNodeId) ??
    poiAnchors.find((poi) => normalizeTextId(poi.label) === normalizedLabel) ??
    null
  );
}

function cloneActiveMapMutation(mutation: ActiveMapMutation | null): ActiveMapMutation | null {
  if (!mutation) return null;
  return {
    targetNodeId: mutation.targetNodeId,
    config: {
      ...mutation.config,
      targetNodeIds: [...mutation.config.targetNodeIds],
      rewardEffect: { ...mutation.config.rewardEffect },
      extraSpawns: mutation.config.extraSpawns.map(([kind, x, y]) => [kind, x, y] as EnemySpawn),
    },
  };
}

function normalizeTextId(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/gu, "");
}

function normalizeAxis(x: number, y: number): ServerPoint {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { x: 0, y: 0 };
  const length = Math.hypot(x, y);
  if (length <= 1) return { x, y };
  return { x: x / length, y: y / length };
}

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function positiveModulo(value: number, modulo: number): number {
  return ((value % modulo) + modulo) % modulo;
}

function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index++) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return hash;
}

function seededUnit(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index++) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

function average(values: readonly number[]): number | null {
  const finiteValues = values.filter(Number.isFinite);
  if (finiteValues.length === 0) return null;
  return finiteValues.reduce((sum, value) => sum + value, 0) / finiteValues.length;
}

function minNullable(values: readonly number[]): number | null {
  const finiteValues = values.filter(Number.isFinite);
  if (finiteValues.length === 0) return null;
  return Math.round(Math.min(...finiteValues));
}

function roundTo(value: number, decimals: number): number {
  const scale = 10 ** Math.max(0, Math.floor(decimals));
  return Math.round(value * scale) / scale;
}

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
