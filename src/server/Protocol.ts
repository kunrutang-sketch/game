import type {
  AuthoritativeAttackRequest,
  AuthoritativeItemUseRequest,
  AuthoritativeLootClaimRequest,
  AuthoritativeMatchEvent,
  AuthoritativePlayerInput,
  AuthoritativePlayerReadyRequest,
  AuthoritativePoiInteractionRequest,
  AuthoritativeRewardClaimRequest,
  AuthoritativeReviveRequest,
  AuthoritativeServerSnapshot,
  AuthoritativeStartMatchRequest,
  JoinAuthoritativeMatchRequest,
} from "./AuthoritativeMatch";
import { ItemConfigs } from "../config/GameConfig";

export const AuthoritativeProtocolVersion = 1;
export const AuthoritativeClientVersion = "0.1.0";
export const AuthoritativeServerVersion = "0.1.0";
export const ProtocolVersionMismatchCode = "protocol-version-mismatch";

type CompatibleJoinRequestInput = Omit<JoinAuthoritativeMatchRequest, "protocolVersion" | "clientVersion"> &
  Partial<Pick<JoinAuthoritativeMatchRequest, "protocolVersion" | "clientVersion">>;

export type ClientToServerMessage =
  | {
      type: "join";
      requestId: string;
      payload: JoinAuthoritativeMatchRequest;
    }
  | {
      type: "input";
      requestId: string;
      payload: AuthoritativePlayerInput;
    }
  | {
      type: "attack";
      requestId: string;
      payload: AuthoritativeAttackRequest;
    }
  | {
      type: "claimLoot";
      requestId: string;
      payload: AuthoritativeLootClaimRequest;
    }
  | {
      type: "useItem";
      requestId: string;
      payload: AuthoritativeItemUseRequest;
    }
  | {
      type: "revive";
      requestId: string;
      payload: AuthoritativeReviveRequest;
    }
  | {
      type: "ready";
      requestId: string;
      payload: AuthoritativePlayerReadyRequest;
    }
  | {
      type: "start";
      requestId: string;
      payload: AuthoritativeStartMatchRequest;
    }
  | {
      type: "interactPoi";
      requestId: string;
      payload: AuthoritativePoiInteractionRequest;
    }
  | {
      type: "claimReward";
      requestId: string;
      payload: AuthoritativeRewardClaimRequest;
    }
  | {
      type: "ping";
      requestId: string;
      clientTimeMs: number;
    };

export type ServerToClientMessage =
  | {
      type: "welcome";
      requestId: string;
      playerId: string;
      sessionId?: string;
      recovered?: boolean;
      snapshot: AuthoritativeServerSnapshot;
    }
  | {
      type: "snapshot";
      snapshot: AuthoritativeServerSnapshot;
    }
  | {
      type: "event";
      event: AuthoritativeMatchEvent;
    }
  | {
      type: "reconcile";
      playerId: string;
      lastProcessedInputSequence: number;
      x: number;
      y: number;
      reason: "serverCorrection" | "inputRejected";
    }
  | {
      type: "pong";
      requestId: string;
      clientTimeMs: number;
      serverTimeMs: number;
    }
  | {
      type: "error";
      requestId?: string;
      code: string;
      message: string;
    };

export function createSnapshotMessage(snapshot: AuthoritativeServerSnapshot): ServerToClientMessage {
  return {
    type: "snapshot",
    snapshot,
  };
}

export function createReconcileMessage(options: {
  playerId: string;
  lastProcessedInputSequence: number;
  x: number;
  y: number;
  reason: "serverCorrection" | "inputRejected";
}): ServerToClientMessage {
  return {
    type: "reconcile",
    ...options,
  };
}

export function createCompatibleJoinRequest(request: CompatibleJoinRequestInput): JoinAuthoritativeMatchRequest {
  return {
    ...request,
    protocolVersion: request.protocolVersion ?? AuthoritativeProtocolVersion,
    clientVersion: request.clientVersion ?? AuthoritativeClientVersion,
  };
}

export function getProtocolCompatibilityError(request: JoinAuthoritativeMatchRequest): string | null {
  if (request.protocolVersion === AuthoritativeProtocolVersion) return null;

  const receivedProtocol =
    request.protocolVersion === undefined
      ? "missing"
      : Number.isFinite(request.protocolVersion)
        ? request.protocolVersion
        : "invalid";
  const clientVersion = request.clientVersion ?? "unknown";
  return `Protocol version mismatch. Expected ${AuthoritativeProtocolVersion}, received ${receivedProtocol}. Client version: ${clientVersion}; server version: ${AuthoritativeServerVersion}.`;
}

export type ClientMessageDecodeResult =
  | {
      ok: true;
      message: ClientToServerMessage;
    }
  | {
      ok: false;
      code: string;
      message: string;
      requestId?: string;
    };

export function decodeClientMessage(raw: string): ClientMessageDecodeResult {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      code: "invalid-json",
      message: "Message must be valid JSON.",
    };
  }

  if (!isRecord(value) || typeof value.type !== "string") {
    return {
      ok: false,
      code: "invalid-message",
      message: "Message must include a valid type.",
    };
  }

  const requestId = typeof value.requestId === "string" ? value.requestId : undefined;
  if (value.type !== "ping" && !requestId) {
    return {
      ok: false,
      code: "missing-request-id",
      message: "Message must include requestId.",
    };
  }

  if (value.type === "join" && requestId && isJoinPayload(value.payload)) {
    return {
      ok: true,
      message: {
        type: "join",
        requestId,
        payload: value.payload,
      },
    };
  }

  if (value.type === "input" && requestId && isInputPayload(value.payload)) {
    return {
      ok: true,
      message: {
        type: "input",
        requestId,
        payload: value.payload,
      },
    };
  }

  if (value.type === "attack" && requestId && isAttackPayload(value.payload)) {
    return {
      ok: true,
      message: {
        type: "attack",
        requestId,
        payload: value.payload,
      },
    };
  }

  if (value.type === "claimLoot" && requestId && isLootClaimPayload(value.payload)) {
    return {
      ok: true,
      message: {
        type: "claimLoot",
        requestId,
        payload: value.payload,
      },
    };
  }

  if (value.type === "useItem" && requestId && isItemUsePayload(value.payload)) {
    return {
      ok: true,
      message: {
        type: "useItem",
        requestId,
        payload: value.payload,
      },
    };
  }

  if (value.type === "revive" && requestId && isRevivePayload(value.payload)) {
    return {
      ok: true,
      message: {
        type: "revive",
        requestId,
        payload: value.payload,
      },
    };
  }

  if (value.type === "ready" && requestId && isReadyPayload(value.payload)) {
    return {
      ok: true,
      message: {
        type: "ready",
        requestId,
        payload: value.payload,
      },
    };
  }

  if (value.type === "start" && requestId && isStartPayload(value.payload)) {
    return {
      ok: true,
      message: {
        type: "start",
        requestId,
        payload: value.payload,
      },
    };
  }

  if (value.type === "interactPoi" && requestId && isInteractPoiPayload(value.payload)) {
    return {
      ok: true,
      message: {
        type: "interactPoi",
        requestId,
        payload: value.payload,
      },
    };
  }

  if (value.type === "claimReward" && requestId && isRewardClaimPayload(value.payload)) {
    return {
      ok: true,
      message: {
        type: "claimReward",
        requestId,
        payload: value.payload,
      },
    };
  }

  if (value.type === "ping" && requestId && isFiniteNumber(value.clientTimeMs)) {
    return {
      ok: true,
      message: {
        type: "ping",
        requestId,
        clientTimeMs: value.clientTimeMs,
      },
    };
  }

  return {
    ok: false,
    code: "invalid-payload",
    message: `Payload is invalid for message type "${value.type}".`,
    requestId,
  };
}

export function encodeServerMessage(message: ServerToClientMessage): string {
  if (message.type === "snapshot") {
    return JSON.stringify({
      t: "s",
      v: 1,
      s: compactSnapshotValue(message.snapshot),
    });
  }

  if (message.type === "welcome") {
    return JSON.stringify({
      t: "w",
      v: 1,
      r: message.requestId,
      p: message.playerId,
      sid: message.sessionId,
      rec: message.recovered,
      s: compactSnapshotValue(message.snapshot),
    });
  }

  return JSON.stringify(message);
}

export function decodeServerMessage(raw: string): ServerToClientMessage {
  const value = JSON.parse(raw) as unknown;
  if (isCompactServerSnapshotMessage(value)) {
    return {
      type: "snapshot",
      snapshot: expandSnapshotValue(value.s) as AuthoritativeServerSnapshot,
    };
  }
  if (isCompactServerWelcomeMessage(value)) {
    return {
      type: "welcome",
      requestId: value.r,
      playerId: value.p,
      sessionId: value.sid,
      recovered: value.rec,
      snapshot: expandSnapshotValue(value.s) as AuthoritativeServerSnapshot,
    };
  }
  return value as ServerToClientMessage;
}

const SnapshotKeyAliases: Record<string, string> = {
  activeBuffs: "ab",
  activeSkillEffects: "fx",
  affixIds: "ai",
  aimAngle: "aa",
  arenaBounds: "ar",
  attackBonusUntilMs: "abu",
  attackDamageBonus: "adb",
  attackDisabledUntilMs: "adu",
  attackDelayMultiplier: "adm",
  attackSpec: "as",
  action: "act",
  availableOpportunityCount: "aoc",
  averageDistanceToNearestOpponent: "adno",
  averageDistanceToSafeZoneEdge: "adsz",
  appliedBossCount: "abc",
  bossAttackDelayMultiplier: "badm",
  bossHealthMultiplier: "bhm",
  bossPhase: "bp",
  bossPoiseMultiplier: "bpm",
  buffs: "bf",
  buffsApplied: "ba",
  calamity: "ca",
  calamityTier: "cat",
  circleDownCount: "cdc",
  cleared: "clr",
  claimedAtMs: "cm",
  claimedByPlayerId: "cb",
  claimedPoiCount: "cpc",
  clientId: "ci",
  config: "cfg",
  control: "ct",
  counterUntilMs: "cu",
  contestedPoiCount: "ctc",
  count: "c",
  comboCount: "cc",
  comboWindowUntilMs: "cwu",
  createdAtMs: "cae",
  damage: "d",
  damageMultiplier: "dm",
  damagePerSecond: "dps",
  damageReduction: "dr",
  damageReductionUntilMs: "dru",
  dashUntilMs: "du",
  dashSkillDamageUntilMs: "dsu",
  dashX: "dx",
  dashY: "dy",
  description: "de",
  downedAtMs: "dat",
  downedBy: "db",
  downedCount: "dc",
  enemyHealthMultiplier: "ehm",
  enemyPoiseMultiplier: "epm",
  enemies: "en",
  expiresAtMs: "ea",
  extraPlayers: "xp",
  extraRouteSpawnBudget: "ersb",
  extraSpawns: "xs",
  facing: "f",
  firstClaimedAtMs: "fc",
  followOwner: "fo",
  guardStartedAtMs: "gs",
  healPerTick: "hp",
  health: "h",
  healthRestored: "hr",
  homeX: "hx",
  homeY: "hy",
  id: "i",
  immobilizedUntilMs: "imu",
  insightDamageBonus: "idb",
  insightDamageReduction: "idr",
  insightGuardCounterDamageBonus: "igc",
  insightHeavyPoiseBonus: "ihp",
  insightItemHealBonus: "iih",
  insightMaxPoiseBonus: "imp",
  insightMoveSpeedBonus: "imb",
  insightQiRegenBonus: "iqb",
  insightSkillCooldownReduction: "isc",
  interest: "in",
  inventory: "iv",
  invulnerableUntilMs: "ium",
  ironWallUntilMs: "iwu",
  isFinalPhase: "ifp",
  isGuarding: "ig",
  itemId: "iid",
  itemsUsed: "iu",
  joinedAtMs: "ja",
  kind: "k",
  knockback: "kb",
  label: "l",
  lastDamageTakenAtMs: "ldt",
  lastHitByPlayerId: "lhb",
  lastProcessedAttackSequence: "lpa",
  lastProcessedInputSequence: "lpi",
  lastProcessedItemSequence: "lpt",
  lastProcessedLootSequence: "lpl",
  lastProcessedPoiSequence: "lpp",
  lastProcessedRewardSequence: "lprw",
  lastProcessedReviveSequence: "lpr",
  lastUpdatedAtMs: "lu",
  lootClaimed: "lc",
  lootDrops: "ld",
  mapMutation: "mm",
  matchId: "m",
  maxHealth: "mh",
  maxPoise: "mp",
  maxQi: "mq",
  moveSpeedMultiplier: "msm",
  moveSpeedMultiplierUntilMs: "msu",
  moveX: "mx",
  moveY: "my",
  nearRadius: "nr",
  nearestDownedPlayerId: "ndp",
  nearestReviveDistance: "nrd",
  nearestReviverPlayerId: "nrp",
  nextAttackAtMs: "na",
  nextHeavyAttackAtMs: "nha",
  nextItemUseAtMs: "niu",
  nextLightAttackAtMs: "nla",
  nextQiAttackAtMs: "nqa",
  nextTickAtMs: "nt",
  nightlord: "nl",
  nightlordCoopScaling: "ncs",
  occupantPlayerIds: "oi",
  opportunityStates: "op",
  offersWithoutDefense: "owd",
  offersWithoutMobility: "owm",
  ownerPlayerId: "opid",
  ownerTeamId: "ot",
  offerId: "ofi",
  options: "ops",
  optionId: "opi",
  phaseDurationMs: "pdm",
  phaseElapsedMs: "pe",
  phaseId: "pid",
  phaseIndex: "pi",
  phaseLabel: "pl",
  phaseRemainingMs: "prm",
  pendingRewardOffer: "pro",
  players: "p",
  poiId: "poi",
  poiStates: "po",
  poise: "ps",
  poiseDamage: "pd",
  poiseRestored: "pr",
  previousRadius: "prr",
  progress: "pg",
  progression: "prg",
  pressureLabel: "prl",
  pressureLevel: "pvl",
  playerResults: "prs",
  qi: "q",
  qiAttacksUsed: "qau",
  qiRestored: "qr",
  qiSpent: "qs",
  radius: "r",
  ratio: "ra",
  reviveAvailableAtMs: "rat",
  reviveDelayMs: "rdm",
  reviveHealthRatio: "rhr",
  revivePressure: "rvp",
  reviveRadius: "rr",
  readyPlayerIds: "rpi",
  reason: "rsn",
  rewardEffect: "re",
  rewardKind: "rwk",
  rewardSeed: "rse",
  rewardSummary: "rws",
  rewardStats: "rs",
  recommendation: "rec",
  replacementRequired: "rrq",
  relics: "rl",
  relicDamageBonus: "rdb",
  relicDamageReduction: "rdr",
  relicItemHealBonus: "rih",
  relicMoveSpeedBonus: "rmb",
  relicPoiseDamageBonus: "rpb",
  relicQiRegenBonus: "rqb",
  relicSkillCooldownReduction: "rsc",
  routeDepth: "rd",
  runTreasures: "rt",
  runTreasureDamageBonus: "tdb",
  runTreasureDamageReduction: "tdr",
  runTreasureDashSkillDamageBonus: "tds",
  runTreasureFlawlessDamageBonus: "tfd",
  runTreasureFlawlessWindowMs: "tfw",
  runTreasureItemHealBonus: "tih",
  runTreasureLowHealthDamageBonus: "tlhd",
  runTreasureLowHealthLifeStealRatio: "tll",
  runTreasureMoveSpeedBonus: "tmb",
  runTreasurePoiseBreakCooldownRefundMs: "tpr",
  runTreasurePoiseDamageBonus: "tpd",
  runTreasureSkillCooldownReduction: "tsc",
  runTreasureSkillDamageBonus: "tsd",
  routeBadgeLabel: "rbl",
  safeZone: "sz",
  seed: "sd",
  sectId: "sid",
  sectDamageBonus: "sdb",
  sectMaxPoiseBonus: "smp",
  sectMoveSpeedBonus: "smb",
  sectQiRegenBonus: "sqb",
  selectedNodeIds: "sn",
  serverTimeMs: "tm",
  skillBar: "sb",
  skillCooldowns: "sc",
  skillEffects: "se",
  skillRewardOfferHistory: "sroh",
  skillRewardStats: "srs",
  skillId: "sk",
  skillLevels: "sl",
  skillMaxHealthBonus: "smhb",
  skillMaxQiBonus: "smqb",
  skillDamageBonus: "sdab",
  skillMoveSpeedBonus: "smsb",
  skillWeaponDamageBonus: "swdb",
  skillWeaponPoiseDamageBonus: "swpb",
  skillWeaponCooldownReduction: "swcr",
  skillsUsed: "sku",
  sourceEnemyId: "sei",
  spectatingAtMs: "sat",
  shortestReviveAvailableInMs: "srai",
  shortestReviveWindowMs: "srw",
  speedBonus: "sbn",
  speedBonusUntilMs: "sbu",
  startedAtMs: "sa",
  status: "st",
  statId: "stid",
  survivedMs: "sv",
  targetNodeId: "tni",
  targetNodeIds: "tns",
  targetPlayerId: "tp",
  targetRadius: "tr",
  telemetry: "te",
  tick: "tk",
  tickIndex: "tx",
  tickIntervalMs: "ti",
  tier: "trr",
  treasureId: "tid",
  updatedAtMs: "ua",
  visibleActiveSkillEffectIds: "vfx",
  visibleEnemyIds: "ve",
  visibleLootDropIds: "vl",
  partialCombatEntities: "pc",
  parryWindowUntilMs: "pwu",
  playerCount: "pcn",
  martialInsights: "mi",
  weaponKind: "wk",
  aliveCount: "ac",
  downedSpectateAfterMs: "dsa",
  distantSnapshotEveryTicks: "det",
  width: "w",
  x: "x",
  y: "y",
};

const SnapshotKeyExpansions: Record<string, string> = Object.fromEntries(
  Object.entries(SnapshotKeyAliases).map(([key, alias]) => [alias, key]),
);

const ZeroSnapshotKeysOmitted = new Set([
  "sectDamageBonus",
  "sectQiRegenBonus",
  "sectMoveSpeedBonus",
  "sectMaxPoiseBonus",
  "insightDamageBonus",
  "insightMaxPoiseBonus",
  "insightQiRegenBonus",
  "insightMoveSpeedBonus",
  "insightDamageReduction",
  "insightHeavyPoiseBonus",
  "insightSkillCooldownReduction",
  "insightItemHealBonus",
  "insightGuardCounterDamageBonus",
  "relicDamageBonus",
  "relicQiRegenBonus",
  "relicMoveSpeedBonus",
  "relicSkillCooldownReduction",
  "relicItemHealBonus",
  "relicPoiseDamageBonus",
  "relicDamageReduction",
  "runTreasureDamageBonus",
  "runTreasureSkillDamageBonus",
  "runTreasurePoiseDamageBonus",
  "runTreasureDamageReduction",
  "runTreasureMoveSpeedBonus",
  "runTreasureItemHealBonus",
  "runTreasureLowHealthDamageBonus",
  "runTreasureLowHealthLifeStealRatio",
  "runTreasureSkillCooldownReduction",
  "runTreasureDashSkillDamageBonus",
  "runTreasurePoiseBreakCooldownRefundMs",
  "runTreasureFlawlessDamageBonus",
  "runTreasureFlawlessWindowMs",
  "skillMaxHealthBonus",
  "skillMaxQiBonus",
  "skillDamageBonus",
  "skillMoveSpeedBonus",
  "offersWithoutDefense",
  "offersWithoutMobility",
]);

const EmptyArraySnapshotKeysOmitted = new Set(["martialInsights", "relics", "runTreasures"]);

interface CompactServerSnapshotMessage {
  t: "s";
  v: 1;
  s: unknown;
}

interface CompactServerWelcomeMessage {
  t: "w";
  v: 1;
  r: string;
  p: string;
  sid?: string;
  rec?: boolean;
  s: unknown;
}

function isCompactServerSnapshotMessage(value: unknown): value is CompactServerSnapshotMessage {
  return isRecord(value) && value.t === "s" && value.v === 1 && "s" in value;
}

function isCompactServerWelcomeMessage(value: unknown): value is CompactServerWelcomeMessage {
  return (
    isRecord(value) &&
    value.t === "w" &&
    value.v === 1 &&
    typeof value.r === "string" &&
    typeof value.p === "string" &&
    isOptionalString(value.sid) &&
    (value.rec === undefined || typeof value.rec === "boolean") &&
    "s" in value
  );
}

function compactSnapshotValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(compactSnapshotValue);
  if (!isPlainObject(value)) return value;
  if (
    isDefaultExpandedPlayerProgressionValue(value) ||
    isDefaultExpandedPlayerSkillRewardStatsValue(value) ||
    isDefaultExpandedPlayerSkillRewardOfferHistoryValue(value)
  ) {
    return {};
  }

  const compacted: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (entry === 0 && ZeroSnapshotKeysOmitted.has(key)) continue;
    if ((key === "comboCount" || key === "comboWindowUntilMs" || key === "dashSkillDamageUntilMs") && entry === 0) {
      continue;
    }
    if (key === "weaponKind" && entry === "sword") continue;
    if (key === "lastDamageTakenAtMs" && entry === value.joinedAtMs) continue;
    if (key === "lastProcessedRewardSequence" && entry === 0) continue;
    if (key === "pendingRewardOffer" && entry === null) continue;
    if (Array.isArray(entry) && entry.length === 0 && EmptyArraySnapshotKeysOmitted.has(key)) continue;
    const compactedEntry = compactSnapshotValue(entry);
    if (key === "progression" && isEmptyPlainObject(compactedEntry)) continue;
    if ((key === "skillRewardStats" || key === "skillRewardOfferHistory") && isEmptyPlainObject(compactedEntry)) {
      continue;
    }
    compacted[SnapshotKeyAliases[key] ?? key] = compactedEntry;
  }
  if (isDefaultEmptyProgressionValue(compacted)) return {};
  return compacted;
}

function expandSnapshotValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(expandSnapshotValue);
  if (!isPlainObject(value)) return value;

  const expanded: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    expanded[SnapshotKeyExpansions[key] ?? key] = expandSnapshotValue(entry);
  }
  return applyExpandedSnapshotDefaults(expanded);
}

const DefaultExpandedPlayerProgressionValue: Record<string, unknown> = {
  sectId: "wanderingSword",
  martialInsights: [],
  relics: [],
  runTreasures: [],
  sectDamageBonus: 0,
  sectQiRegenBonus: 0,
  sectMoveSpeedBonus: 0,
  sectMaxPoiseBonus: 0,
  insightDamageBonus: 0,
  insightMaxPoiseBonus: 0,
  insightQiRegenBonus: 0,
  insightMoveSpeedBonus: 0,
  insightDamageReduction: 0,
  insightHeavyPoiseBonus: 0,
  insightSkillCooldownReduction: 0,
  insightItemHealBonus: 0,
  insightGuardCounterDamageBonus: 0,
  relicDamageBonus: 0,
  relicQiRegenBonus: 0,
  relicMoveSpeedBonus: 0,
  relicSkillCooldownReduction: 0,
  relicItemHealBonus: 0,
  relicPoiseDamageBonus: 0,
  relicDamageReduction: 0,
  runTreasureDamageBonus: 0,
  runTreasureSkillDamageBonus: 0,
  runTreasurePoiseDamageBonus: 0,
  runTreasureDamageReduction: 0,
  runTreasureMoveSpeedBonus: 0,
  runTreasureItemHealBonus: 0,
  runTreasureLowHealthDamageBonus: 0,
  runTreasureLowHealthLifeStealRatio: 0,
  runTreasureSkillCooldownReduction: 0,
  runTreasureDashSkillDamageBonus: 0,
  runTreasurePoiseBreakCooldownRefundMs: 0,
  runTreasureFlawlessDamageBonus: 0,
  runTreasureFlawlessWindowMs: 0,
};

const DefaultExpandedPlayerSkillRewardStatsValue: Record<string, unknown> = {
  skillMaxHealthBonus: 0,
  skillMaxQiBonus: 0,
  skillDamageBonus: 0,
  skillMoveSpeedBonus: 0,
  skillWeaponDamageBonus: 0,
  skillWeaponPoiseDamageBonus: 0,
  skillWeaponCooldownReduction: 0,
};

const DefaultExpandedPlayerSkillRewardOfferHistoryValue: Record<string, unknown> = {
  offersWithoutDefense: 0,
  offersWithoutMobility: 0,
};

function applyExpandedSnapshotDefaults(value: Record<string, unknown>): Record<string, unknown> {
  if (isExpandedPlayerSnapshotValue(value)) {
    return {
      ...value,
      weaponKind: value.weaponKind ?? "sword",
      comboCount: value.comboCount ?? 0,
      comboWindowUntilMs: value.comboWindowUntilMs ?? 0,
      action: isPlainObject(value.action) ? normalizeExpandedPlayerAction(value.action) : value.action,
      progression: normalizeExpandedPlayerProgression(value.progression),
      skillRewardStats: normalizeExpandedPlayerSkillRewardStats(value.skillRewardStats),
      skillRewardOfferHistory: normalizeExpandedPlayerSkillRewardOfferHistory(value.skillRewardOfferHistory),
      pendingRewardOffer: value.pendingRewardOffer ?? null,
      lastProcessedRewardSequence: value.lastProcessedRewardSequence ?? 0,
      lastDamageTakenAtMs: value.lastDamageTakenAtMs ?? value.joinedAtMs,
    };
  }

  if (isExpandedPlayerActionSnapshotValue(value)) {
    return normalizeExpandedPlayerAction(value);
  }

  if (isExpandedPlayerProgressionSnapshotValue(value)) {
    return normalizeExpandedPlayerProgression(value);
  }

  if (isExpandedPlayerSkillRewardStatsSnapshotValue(value)) {
    return normalizeExpandedPlayerSkillRewardStats(value);
  }

  if (isExpandedPlayerSkillRewardOfferHistorySnapshotValue(value)) {
    return normalizeExpandedPlayerSkillRewardOfferHistory(value);
  }

  return value;
}

function normalizeExpandedPlayerAction(action: Record<string, unknown>): Record<string, unknown> {
  return {
    ...action,
    dashSkillDamageUntilMs: action.dashSkillDamageUntilMs ?? 0,
  };
}

function normalizeExpandedPlayerProgression(progression: unknown): Record<string, unknown> {
  if (!isPlainObject(progression)) return { ...DefaultExpandedPlayerProgressionValue };
  return {
    ...DefaultExpandedPlayerProgressionValue,
    ...progression,
    martialInsights: Array.isArray(progression.martialInsights) ? progression.martialInsights : [],
    relics: Array.isArray(progression.relics) ? progression.relics : [],
    runTreasures: Array.isArray(progression.runTreasures) ? progression.runTreasures : [],
  };
}

function normalizeExpandedPlayerSkillRewardStats(stats: unknown): Record<string, unknown> {
  if (!isPlainObject(stats)) return { ...DefaultExpandedPlayerSkillRewardStatsValue };
  return {
    ...DefaultExpandedPlayerSkillRewardStatsValue,
    ...stats,
  };
}

function normalizeExpandedPlayerSkillRewardOfferHistory(history: unknown): Record<string, unknown> {
  if (!isPlainObject(history)) return { ...DefaultExpandedPlayerSkillRewardOfferHistoryValue };
  return {
    ...DefaultExpandedPlayerSkillRewardOfferHistoryValue,
    ...history,
  };
}

function isDefaultExpandedPlayerProgressionValue(value: Record<string, unknown>): boolean {
  return isDefaultExpandedValue(value, DefaultExpandedPlayerProgressionValue, ["sectId"]);
}

function isDefaultExpandedPlayerSkillRewardStatsValue(value: Record<string, unknown>): boolean {
  return isDefaultExpandedValue(value, DefaultExpandedPlayerSkillRewardStatsValue, ["skillMaxHealthBonus"]);
}

function isDefaultExpandedPlayerSkillRewardOfferHistoryValue(value: Record<string, unknown>): boolean {
  return isDefaultExpandedValue(value, DefaultExpandedPlayerSkillRewardOfferHistoryValue, ["offersWithoutDefense"]);
}

function isDefaultExpandedValue(
  value: Record<string, unknown>,
  defaults: Record<string, unknown>,
  requiredKeys: readonly string[],
): boolean {
  if (!requiredKeys.every((key) => key in value)) return false;
  for (const key of Object.keys(value)) {
    if (!(key in defaults)) return false;
  }
  for (const [key, defaultValue] of Object.entries(defaults)) {
    const entry = value[key];
    if (Array.isArray(defaultValue)) {
      if (!Array.isArray(entry) || entry.length > 0) return false;
      continue;
    }
    if (entry !== defaultValue) return false;
  }
  return true;
}

function isExpandedPlayerSnapshotValue(value: Record<string, unknown>): boolean {
  return (
    typeof value.id === "string" &&
    typeof value.clientId === "string" &&
    typeof value.teamId === "string" &&
    typeof value.spawnId === "string" &&
    "joinedAtMs" in value &&
    isPlainObject(value.action)
  );
}

function isExpandedPlayerActionSnapshotValue(value: Record<string, unknown>): boolean {
  return (
    "dashX" in value &&
    "dashY" in value &&
    "dashUntilMs" in value &&
    "isGuarding" in value &&
    "guardStartedAtMs" in value &&
    "parryWindowUntilMs" in value &&
    "counterUntilMs" in value
  );
}

function isExpandedPlayerProgressionSnapshotValue(value: Record<string, unknown>): boolean {
  return (
    "sectId" in value ||
    "martialInsights" in value ||
    "relics" in value ||
    "runTreasures" in value ||
    "sectDamageBonus" in value ||
    "insightDamageBonus" in value ||
    "relicDamageBonus" in value ||
    "runTreasureDamageBonus" in value
  );
}

function isExpandedPlayerSkillRewardStatsSnapshotValue(value: Record<string, unknown>): boolean {
  return (
    "skillMaxHealthBonus" in value ||
    "skillMaxQiBonus" in value ||
    "skillDamageBonus" in value ||
    "skillMoveSpeedBonus" in value ||
    "skillWeaponDamageBonus" in value ||
    "skillWeaponPoiseDamageBonus" in value ||
    "skillWeaponCooldownReduction" in value
  );
}

function isExpandedPlayerSkillRewardOfferHistorySnapshotValue(value: Record<string, unknown>): boolean {
  return "offersWithoutDefense" in value || "offersWithoutMobility" in value;
}

function isJoinPayload(value: unknown): value is JoinAuthoritativeMatchRequest {
  return (
    isRecord(value) &&
    isOptionalNumber(value.protocolVersion) &&
    isOptionalString(value.clientVersion) &&
    typeof value.clientId === "string" &&
    isOptionalString(value.sessionId) &&
    isOptionalString(value.playerId) &&
    isOptionalString(value.teamId) &&
    isOptionalString(value.preferredSpawnId) &&
    isOptionalString(value.playerVariantId) &&
    isOptionalJoinProgressionPayload(value.progression)
  );
}

function isOptionalJoinProgressionPayload(value: unknown): boolean {
  if (value === undefined) return true;
  return (
    isRecord(value) &&
    isOptionalString(value.sectId) &&
    isOptionalStringArray(value.martialInsights) &&
    isOptionalStringArray(value.relics) &&
    isOptionalStringArray(value.runTreasures)
  );
}

function isInputPayload(value: unknown): value is AuthoritativePlayerInput {
  return (
    isRecord(value) &&
    typeof value.playerId === "string" &&
    isFiniteNumber(value.sequence) &&
    isFiniteNumber(value.moveX) &&
    isFiniteNumber(value.moveY) &&
    isOptionalBoolean(value.dash) &&
    isOptionalBoolean(value.guard) &&
    isOptionalNumber(value.aimAngle) &&
    isOptionalNumber(value.clientX) &&
    isOptionalNumber(value.clientY) &&
    isOptionalNumber(value.sentAtMs)
  );
}

function isAttackPayload(value: unknown): value is AuthoritativeAttackRequest {
  return (
    isRecord(value) &&
    typeof value.playerId === "string" &&
    isFiniteNumber(value.sequence) &&
    isAttackKind(value.attackKind) &&
    isOptionalString(value.weaponKind) &&
    isOptionalString(value.skillId) &&
    isOptionalNumber(value.skillSlot) &&
    isOptionalNumber(value.facing) &&
    isOptionalNumber(value.sentAtMs)
  );
}

function isLootClaimPayload(value: unknown): value is AuthoritativeLootClaimRequest {
  return (
    isRecord(value) &&
    typeof value.playerId === "string" &&
    typeof value.lootDropId === "string" &&
    isFiniteNumber(value.sequence) &&
    isOptionalNumber(value.sentAtMs)
  );
}

function isItemUsePayload(value: unknown): value is AuthoritativeItemUseRequest {
  return (
    isRecord(value) &&
    typeof value.playerId === "string" &&
    isItemId(value.itemId) &&
    isFiniteNumber(value.sequence) &&
    isOptionalNumber(value.sentAtMs)
  );
}

function isRevivePayload(value: unknown): value is AuthoritativeReviveRequest {
  return (
    isRecord(value) &&
    typeof value.playerId === "string" &&
    typeof value.targetPlayerId === "string" &&
    isFiniteNumber(value.sequence) &&
    isOptionalNumber(value.sentAtMs)
  );
}

function isReadyPayload(value: unknown): value is AuthoritativePlayerReadyRequest {
  return (
    isRecord(value) &&
    typeof value.playerId === "string" &&
    typeof value.ready === "boolean" &&
    isOptionalNumber(value.sentAtMs)
  );
}

function isStartPayload(value: unknown): value is AuthoritativeStartMatchRequest {
  return isRecord(value) && typeof value.playerId === "string" && isOptionalNumber(value.sentAtMs);
}

function isInteractPoiPayload(
  value: unknown,
): value is Extract<ClientToServerMessage, { type: "interactPoi" }>["payload"] {
  return (
    isRecord(value) &&
    typeof value.playerId === "string" &&
    typeof value.poiId === "string" &&
    isFiniteNumber(value.sequence) &&
    isOptionalNumber(value.sentAtMs)
  );
}

function isRewardClaimPayload(
  value: unknown,
): value is Extract<ClientToServerMessage, { type: "claimReward" }>["payload"] {
  return (
    isRecord(value) &&
    typeof value.playerId === "string" &&
    typeof value.offerId === "string" &&
    typeof value.optionId === "string" &&
    isFiniteNumber(value.sequence) &&
    isOptionalNumber(value.replaceSlot) &&
    isOptionalNumber(value.sentAtMs)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && Object.getPrototypeOf(value) === Object.prototype;
}

function isEmptyPlainObject(value: unknown): boolean {
  return isPlainObject(value) && Object.keys(value).length === 0;
}

function isDefaultEmptyProgressionValue(value: Record<string, unknown>): boolean {
  const keys = Object.keys(value);
  return keys.length === 1 && value.sid === "wanderingSword";
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

function isOptionalNumber(value: unknown): boolean {
  return value === undefined || isFiniteNumber(value);
}

function isOptionalBoolean(value: unknown): boolean {
  return value === undefined || typeof value === "boolean";
}

function isOptionalStringArray(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.every((entry) => typeof entry === "string"));
}

function isAttackKind(value: unknown): value is AuthoritativeAttackRequest["attackKind"] {
  return value === "light" || value === "heavy" || value === "qi" || value === "skill";
}

function isItemId(value: unknown): value is AuthoritativeItemUseRequest["itemId"] {
  return typeof value === "string" && value in ItemConfigs;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
