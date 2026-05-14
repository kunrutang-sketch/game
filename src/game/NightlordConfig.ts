import type { EnemyKind } from "../config/GameConfig";
import type { EncounterNodeId, EnemySpawn } from "./EncounterConfig";
import { EncounterNodeList, EncounterNodes } from "./EncounterConfig";
import { RunBalance } from "./RunBalance";
import {
  getBossPhase,
  getBossPhaseLabel,
  getBossPhaseRuntime,
  type BossPhase,
  type BossPhaseRuntime,
  type BossPhaseRuntimeOverrides,
} from "../combat/EnemyAI";

export type NightlordId = "inkBlade" | "bloodMoonGeneral" | "emptyTempleAbbot";

export interface NightlordRouteModifier {
  readonly nodeId: EncounterNodeId;
  readonly label: string;
  readonly description: string;
  readonly addSpawns?: readonly EnemySpawn[];
  readonly bossHealthMultiplier?: number;
  readonly attackDelayMultiplier?: number;
  readonly bossSpecialCooldownMultiplier?: number;
  readonly battlefieldPulseMultiplier?: number;
  readonly battlefieldColor?: number;
  readonly followupDelayMultiplier?: number;
  readonly followupDurationMultiplier?: number;
  readonly followupRadiusMultiplier?: number;
  readonly followupDamageMultiplier?: number;
  readonly followupQiDrainMultiplier?: number;
  readonly punishWindowMultiplier?: number;
}

export interface NightlordConfig {
  readonly id: NightlordId;
  readonly label: string;
  readonly theme: string;
  readonly bossKind: EnemyKind;
  readonly sealColor: number;
  readonly bossTint: number;
  readonly bossScaleMultiplier: number;
  readonly baseHealthMultiplier: number;
  readonly phaseThresholds: readonly number[];
  readonly bossPhaseRuntimes: BossPhaseRuntimeOverrides;
  readonly commercialSlicePhases?: readonly NightlordCommercialPhaseDesign[];
  readonly routeModifiers: readonly NightlordRouteModifier[];
}

export interface ResolvedNightlordRouteModifier {
  readonly nodeId: EncounterNodeId;
  readonly label: string;
  readonly description: string;
  readonly addSpawns: EnemySpawn[];
  readonly bossHealthMultiplier: number;
  readonly attackDelayMultiplier: number;
}

export interface NightlordRouteModifierPreview {
  readonly label: string;
  readonly effectLabel: string;
  readonly summaryLabel: string;
  readonly description: string;
}

export interface NightlordRouteModifierPreviewPanel {
  readonly summaryLabel: string;
  readonly highlightLabels: readonly string[];
  readonly labels: readonly string[];
}

export interface NightlordRoutePressureRuntime {
  readonly specialCooldownMultiplier: number;
  readonly battlefieldPulseMultiplier: number;
  readonly followupDelayMultiplier: number;
  readonly followupDurationMultiplier: number;
  readonly followupRadiusMultiplier: number;
  readonly followupDamageMultiplier: number;
  readonly followupQiDrainMultiplier: number;
  readonly punishWindowMultiplier: number;
  readonly addSpawnCount: number;
  readonly labels: readonly string[];
  readonly colors: readonly number[];
}

export type NightlordCommercialArenaPressureId =
  | "inkDuelRing"
  | "shadowCloneCrossfire"
  | "thousandCutLanes"
  | "bloodIronRing"
  | "bloodBannerGuard"
  | "redMoonAftershock"
  | "templeBellAnchor"
  | "scriptureWheelSeal"
  | "noSelfMandala";

export type NightlordFailureMechanicId =
  | "inkStepBackstab"
  | "shadowCloneSplit"
  | "thousandCutLanes"
  | "shadowChainFollowup"
  | "bloodMoonCleave"
  | "bloodBannerGuard"
  | "bloodMoonAftershock"
  | "heavyMoonRing"
  | "templePalmSeal"
  | "scriptureWheelSeal"
  | "qiSealAnchor"
  | "genericNightlordPressure";

export interface NightlordCommercialPhaseDesign {
  readonly phase: BossPhase;
  readonly phaseLabel: string;
  readonly signatureMoveId: string;
  readonly signatureLabel: string;
  readonly punishWindowLabel: string;
  readonly punishWindowMs: number;
  readonly routeModifierNodeId: EncounterNodeId;
  readonly routeModifierLabel: string;
  readonly arenaPressureId: NightlordCommercialArenaPressureId;
  readonly arenaPressureLabel: string;
  readonly failureMechanicId: NightlordFailureMechanicId;
  readonly failureCauseLabel: string;
  readonly tryNextLabel: string;
  readonly victoryMemoryLabel: string;
}

export interface NightlordFailureRecapInput {
  readonly phase?: number | null;
  readonly source?: string | null;
  readonly cause?: string | null;
}

export interface NightlordFailureRecap {
  readonly nightlordId: NightlordId;
  readonly mechanicId: NightlordFailureMechanicId;
  readonly phase: BossPhase;
  readonly mechanicLabel: string;
  readonly causeLabel: string;
  readonly tryNextLabel: string;
  readonly summaryLabel: string;
}

export const NightlordConfigs = {
  inkBlade: {
    id: "inkBlade",
    label: "墨刃夜枭",
    theme: "快速突进与召唤压迫，考验走位、清场和爆发窗口。",
    bossKind: "inkBladeNightlord",
    sealColor: 0x6f5fd6,
    bossTint: 0xffffff,
    bossScaleMultiplier: 1,
    baseHealthMultiplier: 0.96,
    phaseThresholds: [0.66, 0.33],
    bossPhaseRuntimes: {
      1: {
        label: "探影",
        shockwaveChance: 0.04,
        attackDelayMultiplier: 0.9,
        specialCooldownMultiplier: 0.92,
        telegraphScale: 0.94,
        chaseSpeedMultiplier: 1.1,
        strikeSpeedMultiplier: 1.12,
        windupMultiplier: 0.92,
        repositionChance: 0.12,
      },
      2: {
        label: "影回",
        shockwaveChance: 0.1,
        attackDelayMultiplier: 0.78,
        specialCooldownMultiplier: 0.78,
        telegraphScale: 1.02,
        summonKinds: ["assassin"],
        chaseSpeedMultiplier: 1.16,
        strikeSpeedMultiplier: 1.24,
        windupMultiplier: 0.86,
        rageDurationMs: 460,
        alphaPulse: true,
        repositionChance: 0.2,
      },
      3: {
        label: "千刃",
        shockwaveChance: 0.14,
        attackDelayMultiplier: 0.64,
        specialCooldownMultiplier: 0.64,
        telegraphScale: 1.12,
        summonKinds: ["assassin", "flowerThief"],
        chaseSpeedMultiplier: 1.24,
        strikeSpeedMultiplier: 1.36,
        windupMultiplier: 0.78,
        rageDurationMs: 620,
        alphaPulse: true,
        repositionChance: 0.3,
      },
    },
    commercialSlicePhases: [
      {
        phase: 1,
        phaseLabel: "P1 Probe Shadow",
        signatureMoveId: "inkShadowStep",
        signatureLabel: "Signature: Ink Step read",
        punishWindowLabel: "Punish: parry vanish, then hit the 620ms recovery",
        punishWindowMs: 620,
        routeModifierNodeId: "mountainStronghold",
        routeModifierLabel: "Stronghold Echo: melee adds contest the first punish",
        arenaPressureId: "inkDuelRing",
        arenaPressureLabel: "Arena: tight duel ring, short sidesteps stay safe",
        failureMechanicId: "inkStepBackstab",
        failureCauseLabel: "Ink Step backstab",
        tryNextLabel: "Hold guard through the vanish, parry the reappear, then commit one fast punish.",
        victoryMemoryLabel: "P1 memory: read the first vanish and answer with a clean counter.",
      },
      {
        phase: 2,
        phaseLabel: "P2 Mirror Return",
        signatureMoveId: "shadowCloneSplit",
        signatureLabel: "Signature: clone split into Ink Step",
        punishWindowLabel: "Punish: break clone focus before chasing the real body",
        punishWindowMs: 760,
        routeModifierNodeId: "ferryCrossing",
        routeModifierLabel: "Ferry Echo: diagonal flanks shorten the safe side",
        arenaPressureId: "shadowCloneCrossfire",
        arenaPressureLabel: "Arena: clone crossfire makes straight retreats unsafe",
        failureMechanicId: "shadowCloneSplit",
        failureCauseLabel: "Shadow clone split",
        tryNextLabel: "Clear or stagger the clone first; use the boss recovery only after the split is stable.",
        victoryMemoryLabel: "P2 memory: isolate the clone, then punish the real body's recovery.",
      },
      {
        phase: 3,
        phaseLabel: "P3 Thousand Cuts",
        signatureMoveId: "shadowChain",
        signatureLabel: "Signature: Thousand Cut shadow-chain followup",
        punishWindowLabel: "Punish: correct counter cancels the followup; missed counter creates lane pressure",
        punishWindowMs: 980,
        routeModifierNodeId: "graveField",
        routeModifierLabel: "Grave Echo: followups linger and hit harder",
        arenaPressureId: "thousandCutLanes",
        arenaPressureLabel: "Arena: diagonal ink lanes force lateral repositioning",
        failureMechanicId: "shadowChainFollowup",
        failureCauseLabel: "Thousand Cut followup",
        tryNextLabel: "Move sideways out of the ink lane, then save burst for the post-chain punish.",
        victoryMemoryLabel: "P3 memory: leave the diagonal lane and finish during the post-chain punish.",
      },
    ],
    routeModifiers: [
      {
        nodeId: "mountainStronghold",
        label: "山寨余党",
        description: "山寨路线让墨刃夜枭携带近战余党，压迫玩家清场节奏。",
        addSpawns: [
          ["raider", -230, 150],
          ["rogueSwordsman", 230, 150],
        ],
        attackDelayMultiplier: 0.98,
      },
      {
        nodeId: "oldTemple",
        label: "断香藏影",
        description: "古寺路线让夜枭借僧影牵制，轻微提高本体耐久。",
        addSpawns: [["shaolinTraitor", 0, 230]],
        bossHealthMultiplier: 1.03,
      },
      {
        nodeId: "medicineShop",
        label: "夺药续命",
        description: "药铺路线让夜枭获得小幅续战能力，但不额外拖长小怪压力。",
        bossHealthMultiplier: 1.05,
      },
      {
        nodeId: "oreCave",
        label: "碎矿飞刃",
        description: "矿洞路线让夜枭获得破势帮手，限制玩家站桩输出。",
        addSpawns: [["brute", 0, 240]],
        bossHealthMultiplier: 1.02,
      },
      {
        nodeId: "ferryCrossing",
        label: "渡口急袭",
        description: "渡口路线强化夜枭突进节奏，并带来快速小怪夹击。",
        addSpawns: [
          ["assassin", -220, 160],
          ["flowerThief", 220, 160],
        ],
        attackDelayMultiplier: 0.94,
        battlefieldColor: 0x6f8fc6,
        followupDelayMultiplier: 0.86,
        followupRadiusMultiplier: 0.92,
      },
      {
        nodeId: "graveField",
        label: "乱葬招魂",
        description: "乱葬岗路线让夜枭召来术士和快攻手，制造场面压力。",
        addSpawns: [
          ["wuxingAcolyte", -240, 180],
          ["tombTraitor", 240, 180],
        ],
        bossHealthMultiplier: 1.02,
        attackDelayMultiplier: 0.97,
        followupDurationMultiplier: 1.08,
        followupDamageMultiplier: 1.06,
      },
      {
        nodeId: "nightMarket",
        label: "伞影夜市",
        description: "夜市路线让墨刃夜枭夹入伞客与钩手，逼你在移动中拆分身压迫。",
        addSpawns: [
          ["ironUmbrellaGuest", -250, -150],
          ["boatHookRogue", 260, 150],
        ],
        attackDelayMultiplier: 0.96,
        battlefieldColor: 0x8d77d6,
        followupDelayMultiplier: 0.9,
      },
      {
        nodeId: "hundredTrades",
        label: "百业回锋",
        description: "百业暗市让夜枭把伞、琴与钩的节奏叠起来，路线记忆更难一招通吃。",
        addSpawns: [
          ["ironUmbrellaGuest", -260, -160],
          ["qinStringKiller", 260, 160],
        ],
        bossHealthMultiplier: 1.04,
        followupDamageMultiplier: 1.07,
      },
    ],
  },
  bloodMoonGeneral: {
    id: "bloodMoonGeneral",
    label: "血月刀魁",
    theme: "高架势、重击和慢压迫，考验削韧、格挡和重击节奏。",
    bossKind: "bloodMoonGeneral",
    sealColor: 0xb94a3d,
    bossTint: 0xffffff,
    bossScaleMultiplier: 1,
    baseHealthMultiplier: 1.12,
    phaseThresholds: [0.7, 0.42, 0.18],
    bossPhaseRuntimes: {
      1: {
        label: "铁进",
        shockwaveChance: 0.12,
        attackDelayMultiplier: 1.04,
        specialCooldownMultiplier: 1.06,
        telegraphScale: 1.14,
        chaseSpeedMultiplier: 0.92,
        strikeSpeedMultiplier: 0.96,
        windupMultiplier: 1.08,
      },
      2: {
        label: "血旌",
        shockwaveChance: 0.24,
        attackDelayMultiplier: 0.96,
        specialCooldownMultiplier: 0.96,
        telegraphScale: 1.26,
        summonKinds: ["brute"],
        chaseSpeedMultiplier: 0.96,
        strikeSpeedMultiplier: 1.04,
        windupMultiplier: 1.02,
        rageDurationMs: 560,
      },
      3: {
        label: "月斩",
        shockwaveChance: 0.38,
        attackDelayMultiplier: 0.86,
        specialCooldownMultiplier: 0.84,
        telegraphScale: 1.44,
        summonKinds: ["jinyiGuard", "shaolinTraitor"],
        chaseSpeedMultiplier: 1,
        strikeSpeedMultiplier: 1.12,
        windupMultiplier: 0.96,
        rageDurationMs: 780,
      },
      4: {
        label: "铁垒",
        shockwaveChance: 0.52,
        attackDelayMultiplier: 0.72,
        specialCooldownMultiplier: 0.72,
        telegraphScale: 1.62,
        summonKinds: ["brute", "jinyiGuard"],
        chaseSpeedMultiplier: 1.06,
        strikeSpeedMultiplier: 1.22,
        windupMultiplier: 0.88,
        rageDurationMs: 980,
        alphaPulse: true,
      },
    },
    commercialSlicePhases: [
      {
        phase: 1,
        phaseLabel: "P1 Iron Vanguard",
        signatureMoveId: "bloodMoonCleave",
        signatureLabel: "Signature: delayed Blood Moon cleave",
        punishWindowLabel: "Punish: late dodge the full-body cleave, then hit the planted-blade recovery",
        punishWindowMs: 1040,
        routeModifierNodeId: "oldTemple",
        routeModifierLabel: "Old Temple Echo: iron guards make greedy punish chains unsafe",
        arenaPressureId: "bloodIronRing",
        arenaPressureLabel: "Arena: heavy moon ring teaches inside/outside spacing",
        failureMechanicId: "bloodMoonCleave",
        failureCauseLabel: "Blood Moon cleave",
        tryNextLabel: "Do not block the red cleave; wait for the blade lift, dodge late, then spend one heavy punish.",
        victoryMemoryLabel: "P1 memory: dodge the planted cleave instead of blocking it, then punish the recovery.",
      },
      {
        phase: 2,
        phaseLabel: "P2 Blood Banner Guard",
        signatureMoveId: "bloodSacrificeGuard",
        signatureLabel: "Signature: blood banners guard the general",
        punishWindowLabel: "Punish: clear or stagger the guards before committing to the boss",
        punishWindowMs: 860,
        routeModifierNodeId: "oreCave",
        routeModifierLabel: "Ore Echo: outer aftershock makes the safe ring narrower",
        arenaPressureId: "bloodBannerGuard",
        arenaPressureLabel: "Arena: banner guards and red ring punish tunnel vision",
        failureMechanicId: "bloodBannerGuard",
        failureCauseLabel: "Blood banner guard",
        tryNextLabel: "Break the blood guards first; hit the boss only after the banner pressure drops.",
        victoryMemoryLabel: "P2 memory: remove the banner guard, then take the short boss punish.",
      },
      {
        phase: 3,
        phaseLabel: "P3 Red Moon Execution",
        signatureMoveId: "bloodAftershock",
        signatureLabel: "Signature: Red Moon aftershock",
        punishWindowLabel: "Punish: dodge the cleave and stand inside the aftershock ring before bursting",
        punishWindowMs: 1180,
        routeModifierNodeId: "hundredTrades",
        routeModifierLabel: "Hundred Trades Echo: mixed guards turn ring exits into contested lanes",
        arenaPressureId: "redMoonAftershock",
        arenaPressureLabel: "Arena: red moon ring forces close-safe or far-safe repositioning",
        failureMechanicId: "heavyMoonRing",
        failureCauseLabel: "Heavy Moon ring",
        tryNextLabel: "Choose inner-safe or far-safe before the ring lands; burst only after the red shock fades.",
        victoryMemoryLabel: "P3 memory: respect the red ring, then finish during the aftershock recovery.",
      },
    ],
    routeModifiers: [
      {
        nodeId: "mountainStronghold",
        label: "群盗拱卫",
        description: "山寨路线让刀魁带来肉盾和近战护卫，正面压力更厚。",
        addSpawns: [
          ["brute", -220, 150],
          ["beggarGangRogue", 220, 150],
        ],
        bossHealthMultiplier: 1.03,
      },
      {
        nodeId: "oldTemple",
        label: "铁佛护身",
        description: "古寺路线强化刀魁架势，终战更考验破势窗口。",
        addSpawns: [["fallenMonk", 0, 230]],
        bossHealthMultiplier: 1.08,
        attackDelayMultiplier: 1.02,
        followupDamageMultiplier: 1.08,
        punishWindowMultiplier: 0.96,
      },
      {
        nodeId: "medicineShop",
        label: "血药灌刀",
        description: "药铺路线让刀魁获得明显耐久收益，但不会额外召唤。",
        bossHealthMultiplier: 1.06,
      },
      {
        nodeId: "oreCave",
        label: "矿锤压阵",
        description: "矿洞路线强化重击压迫，小怪帮刀魁争取出手空间。",
        addSpawns: [["brute", 0, 245]],
        bossHealthMultiplier: 1.04,
        attackDelayMultiplier: 1.04,
        battlefieldColor: 0x9a7a4d,
        followupRadiusMultiplier: 1.08,
        followupDamageMultiplier: 1.1,
        punishWindowMultiplier: 0.94,
      },
      {
        nodeId: "ferryCrossing",
        label: "血帆截路",
        description: "渡口路线让刀魁获得机动护卫，弥补本体笨重感。",
        addSpawns: [
          ["assassin", -230, 165],
          ["rogueSwordsman", 230, 165],
        ],
        attackDelayMultiplier: 0.99,
        followupDelayMultiplier: 0.9,
      },
      {
        nodeId: "graveField",
        label: "月下葬军",
        description: "乱葬岗路线让刀魁召来术士，逼玩家处理远程干扰。",
        addSpawns: [
          ["wuxingAcolyte", -240, 180],
          ["shaolinTraitor", 240, 180],
        ],
        bossHealthMultiplier: 1.02,
      },
      {
        nodeId: "nightMarket",
        label: "血市拱卫",
        description: "夜市路线让刀魁带来缇骑和钩手，正面压力更厚，反制窗口更短。",
        addSpawns: [
          ["jinyiGuard", -240, -150],
          ["boatHookRogue", 260, 150],
        ],
        bossHealthMultiplier: 1.03,
        attackDelayMultiplier: 0.98,
        punishWindowMultiplier: 0.95,
      },
      {
        nodeId: "hundredTrades",
        label: "铁市围剿",
        description: "百业暗市让刀魁混入缇骑与琴杀，逼你在换位、格挡和重击之间取舍。",
        addSpawns: [
          ["jinyiGuard", -260, -160],
          ["qinStringKiller", 260, 160],
        ],
        bossHealthMultiplier: 1.05,
        battlefieldColor: 0xb85c5c,
        followupRadiusMultiplier: 1.1,
        followupDamageMultiplier: 1.08,
      },
    ],
  },
  emptyTempleAbbot: {
    id: "emptyTempleAbbot",
    label: "空寺无相僧",
    theme: "远近切换与内力压制，考验资源管理和反击窗口。",
    bossKind: "emptyTempleAbbot",
    sealColor: 0xd8bd83,
    bossTint: 0xffffff,
    bossScaleMultiplier: 1,
    baseHealthMultiplier: 1.04,
    phaseThresholds: [0.75, 0.5, 0.25],
    bossPhaseRuntimes: {
      1: {
        label: "钟守",
        shockwaveChance: 0.08,
        attackDelayMultiplier: 1,
        specialCooldownMultiplier: 1,
        telegraphScale: 1.06,
        chaseSpeedMultiplier: 0.94,
        strikeSpeedMultiplier: 0.98,
        windupMultiplier: 1.04,
      },
      2: {
        label: "掌封",
        shockwaveChance: 0.18,
        attackDelayMultiplier: 0.9,
        specialCooldownMultiplier: 0.88,
        telegraphScale: 1.2,
        summonKinds: ["wuxingAcolyte"],
        chaseSpeedMultiplier: 0.98,
        strikeSpeedMultiplier: 1.04,
        windupMultiplier: 1,
        rageDurationMs: 520,
      },
      3: {
        label: "经轮",
        shockwaveChance: 0.28,
        attackDelayMultiplier: 0.82,
        specialCooldownMultiplier: 0.76,
        telegraphScale: 1.36,
        summonKinds: ["tangmenDefector", "wuxingAcolyte"],
        chaseSpeedMultiplier: 1,
        strikeSpeedMultiplier: 1.08,
        windupMultiplier: 0.94,
        rageDurationMs: 680,
        repositionChance: 0.1,
      },
      4: {
        label: "无我",
        shockwaveChance: 0.36,
        attackDelayMultiplier: 0.74,
        specialCooldownMultiplier: 0.66,
        telegraphScale: 1.5,
        summonKinds: ["talismanDaoist", "shaolinTraitor"],
        chaseSpeedMultiplier: 1.04,
        strikeSpeedMultiplier: 1.14,
        windupMultiplier: 0.9,
        rageDurationMs: 840,
        alphaPulse: true,
        repositionChance: 0.16,
      },
    },
    commercialSlicePhases: [
      {
        phase: 1,
        phaseLabel: "P1 Bell Guard Anchor",
        signatureMoveId: "templePalmSeal",
        signatureLabel: "Signature: guarded Temple Palm seal",
        punishWindowLabel: "Punish: hold guard through the palm mark, then strike during the bell-breath recovery",
        punishWindowMs: 820,
        routeModifierNodeId: "oldTemple",
        routeModifierLabel: "Old Temple Echo: fallen monks protect the first guard punish",
        arenaPressureId: "templeBellAnchor",
        arenaPressureLabel: "Arena: bell anchor follows the player and taxes careless qi spending",
        failureMechanicId: "templePalmSeal",
        failureCauseLabel: "Temple Palm seal",
        tryNextLabel:
          "Save enough qi to guard the palm mark, then answer with one measured punish instead of a full combo.",
        victoryMemoryLabel: "P1 memory: guard the palm seal and punish only after the bell breath releases.",
      },
      {
        phase: 2,
        phaseLabel: "P2 Scripture Wheel Seal",
        signatureMoveId: "qiSealZone",
        signatureLabel: "Signature: scripture wheel drains qi inside the marked ground",
        punishWindowLabel: "Punish: step out of the scripture wheel, re-guard the palm, then spend the short opening",
        punishWindowMs: 900,
        routeModifierNodeId: "graveField",
        routeModifierLabel: "Grave Echo: acolytes widen the seal and make low-qi panic dodges unsafe",
        arenaPressureId: "scriptureWheelSeal",
        arenaPressureLabel: "Arena: scripture wheel creates a moving resource-management zone",
        failureMechanicId: "scriptureWheelSeal",
        failureCauseLabel: "Scripture Wheel seal",
        tryNextLabel:
          "Leave the wheel before spending dodge qi; recover footing, guard once, then punish the recovery.",
        victoryMemoryLabel: "P2 memory: do not fight inside the scripture wheel; reset qi, then take the guard punish.",
      },
      {
        phase: 3,
        phaseLabel: "P3 No-Self Mandala",
        signatureMoveId: "qiSealAnchor",
        signatureLabel: "Signature: No-Self qi anchor locks the next resource check",
        punishWindowLabel: "Punish: break the anchor with guard discipline, then burst before the mandala reforms",
        punishWindowMs: 1040,
        routeModifierNodeId: "hundredTrades",
        routeModifierLabel:
          "Hundred Trades Echo: talismans and strings turn every anchor exit into a route-memory lane",
        arenaPressureId: "noSelfMandala",
        arenaPressureLabel: "Arena: qi seal anchor forces pre-planned spacing and resource reserves",
        failureMechanicId: "qiSealAnchor",
        failureCauseLabel: "Qi seal anchor",
        tryNextLabel:
          "Pre-position outside the anchor, keep qi for the guard check, and burst only after the mandala cracks.",
        victoryMemoryLabel:
          "P3 memory: keep qi in reserve, step out of the anchor, and end during the cracked-mandala punish.",
      },
    ],
    routeModifiers: [
      {
        nodeId: "mountainStronghold",
        label: "盗火入禅",
        description: "山寨路线让无相僧带来贴身干扰，打断玩家蓄力节奏。",
        addSpawns: [
          ["raider", -220, 150],
          ["wudangOutcast", 220, 150],
        ],
        attackDelayMultiplier: 0.99,
      },
      {
        nodeId: "oldTemple",
        label: "旧寺残钟",
        description: "古寺路线让无相僧获得同门护法和小幅耐久。",
        addSpawns: [["shaolinTraitor", 0, 230]],
        bossHealthMultiplier: 1.05,
      },
      {
        nodeId: "medicineShop",
        label: "药香乱息",
        description: "药铺路线让无相僧延长资源压制时间。",
        bossHealthMultiplier: 1.04,
        attackDelayMultiplier: 0.99,
        followupDurationMultiplier: 1.12,
        followupQiDrainMultiplier: 1.1,
        punishWindowMultiplier: 0.96,
      },
      {
        nodeId: "oreCave",
        label: "洞中回响",
        description: "矿洞路线加入远程骚扰，迫使玩家移动中管理内力。",
        addSpawns: [["tangmenDefector", 0, 245]],
        bossHealthMultiplier: 1.02,
      },
      {
        nodeId: "ferryCrossing",
        label: "渡影无踪",
        description: "渡口路线让无相僧获得轻快护卫，强化远近切换。",
        addSpawns: [
          ["emeiRenegade", -230, 165],
          ["tombTraitor", 230, 165],
        ],
        attackDelayMultiplier: 0.96,
        followupDelayMultiplier: 0.9,
        followupRadiusMultiplier: 1.05,
      },
      {
        nodeId: "graveField",
        label: "孤魂诵经",
        description: "乱葬岗路线让无相僧获得术士助阵，放大内力压力。",
        addSpawns: [
          ["wuxingAcolyte", -240, 180],
          ["tangmenDefector", 240, 180],
        ],
        bossHealthMultiplier: 1.03,
        attackDelayMultiplier: 0.97,
        battlefieldColor: 0x83a65a,
        followupDurationMultiplier: 1.08,
        followupRadiusMultiplier: 1.08,
        followupQiDrainMultiplier: 1.12,
      },
      {
        nodeId: "nightMarket",
        label: "香市封息",
        description: "夜市路线让无相僧夹入纸符与蛊铃，断你贴身回气的节奏。",
        addSpawns: [
          ["talismanDaoist", -240, -150],
          ["miaoBellGushi", 260, 150],
        ],
        attackDelayMultiplier: 0.98,
        battlefieldColor: 0xd8a66d,
        followupQiDrainMultiplier: 1.08,
      },
      {
        nodeId: "hundredTrades",
        label: "百业无我",
        description: "百业暗市让无相僧把盐帮、琴杀和纸符卷进来，封息压制更明显。",
        addSpawns: [
          ["saltPoleFighter", -260, -160],
          ["qinStringKiller", 260, 160],
        ],
        bossHealthMultiplier: 1.03,
        attackDelayMultiplier: 0.97,
        battlefieldColor: 0xc9a96e,
        followupDurationMultiplier: 1.08,
        followupQiDrainMultiplier: 1.1,
      },
    ],
  },
} as const satisfies Record<NightlordId, NightlordConfig>;

export const NightlordList: readonly NightlordConfig[] = Object.values(NightlordConfigs);

export function getNightlordConfig(id: NightlordId): NightlordConfig {
  return NightlordConfigs[id];
}

export function getNightlordBossPhase(nightlordId: NightlordId, health: number, maxHealth: number): BossPhase {
  return getBossPhase(health, maxHealth, NightlordConfigs[nightlordId].phaseThresholds);
}

export function getNightlordBossPhaseRuntime(nightlordId: NightlordId, phase: BossPhase): BossPhaseRuntime {
  return getBossPhaseRuntime(phase, NightlordConfigs[nightlordId].bossPhaseRuntimes);
}

export function getNightlordBossPhaseLabel(nightlordId: NightlordId, phase: BossPhase): string {
  return getBossPhaseLabel(phase, NightlordConfigs[nightlordId].bossPhaseRuntimes);
}

export function getNightlordBossPhaseOverrides(nightlordId: NightlordId): BossPhaseRuntimeOverrides {
  return cloneBossPhaseRuntimes(NightlordConfigs[nightlordId].bossPhaseRuntimes);
}

export function getNightlordCommercialSlicePhases(nightlordId: NightlordId): NightlordCommercialPhaseDesign[] {
  return (getNightlordConfig(nightlordId).commercialSlicePhases ?? []).map(cloneCommercialPhaseDesign);
}

export function getNightlordCommercialPhaseDesign(
  nightlordId: NightlordId,
  phase: number,
): NightlordCommercialPhaseDesign | null {
  const targetPhase = clampBossPhaseNumber(phase);
  const design = pickCommercialPhaseDesign(getNightlordConfig(nightlordId).commercialSlicePhases ?? [], targetPhase);
  return design ? cloneCommercialPhaseDesign(design) : null;
}

export function getNightlordFailureRecap(
  nightlordId: NightlordId,
  input: NightlordFailureRecapInput = {},
): NightlordFailureRecap {
  const design =
    pickNightlordFailurePhaseDesign(nightlordId, input) ??
    getNightlordCommercialPhaseDesign(nightlordId, input.phase ?? 1) ??
    createGenericFailurePhaseDesign(nightlordId);
  const causeLabel = design.failureCauseLabel;
  const summaryLabel = `Mechanic: ${causeLabel}. Try next: ${design.tryNextLabel}`;

  return {
    nightlordId,
    mechanicId: design.failureMechanicId,
    phase: design.phase,
    mechanicLabel: design.signatureLabel,
    causeLabel,
    tryNextLabel: design.tryNextLabel,
    summaryLabel,
  };
}

export function getNightlordRouteModifier(
  nightlordId: NightlordId,
  nodeId: EncounterNodeId,
): NightlordRouteModifier | undefined {
  const modifier = NightlordConfigs[nightlordId].routeModifiers.find(
    (routeModifier) => routeModifier.nodeId === nodeId,
  );
  return cloneRouteModifier(modifier ?? createFallbackRouteModifier(nodeId));
}

export function getNightlordRouteModifierPreview(
  nightlordId: NightlordId,
  nodeId: EncounterNodeId,
): NightlordRouteModifierPreview {
  const modifier = getNightlordRouteModifier(nightlordId, nodeId);
  if (!modifier) {
    return {
      label: "夜封未变",
      effectLabel: "终战稳定",
      summaryLabel: "夜封未变（终战稳定）",
      description: "这条路线没有改写夜主封印。",
    };
  }

  const effectLabel = formatNightlordRouteModifierEffectLabel(modifier);
  return {
    label: modifier.label,
    effectLabel,
    summaryLabel: `${modifier.label}（${effectLabel}）`,
    description: modifier.description,
  };
}

export function getNightlordRouteModifierPreviewPanel(
  nightlordId: NightlordId,
  selectedNodeIds: readonly EncounterNodeId[],
): NightlordRouteModifierPreviewPanel {
  const labels = selectedNodeIds.map((nodeId) => {
    const routeLabel = EncounterNodes[nodeId].label;
    const preview = getNightlordRouteModifierPreview(nightlordId, nodeId);
    return `${routeLabel}: ${preview.summaryLabel}`;
  });

  if (labels.length === 0) {
    return {
      summaryLabel: "夜封未改写",
      highlightLabels: ["终战稳定"],
      labels,
    };
  }

  const actualAddSpawnCount = getNightlordAddSpawns(nightlordId, selectedNodeIds).length;
  const routeHealthMultiplier = getNightlordRouteBossHealthMultiplier(nightlordId, selectedNodeIds);
  const attackDelayMultiplier = getNightlordAttackDelayMultiplierForRoutes(nightlordId, selectedNodeIds);
  const highlightLabels = [
    actualAddSpawnCount > 0 ? `增援+${actualAddSpawnCount}` : "",
    routeHealthMultiplier !== 1 ? `体魄x${routeHealthMultiplier}` : "",
    attackDelayMultiplier !== 1 ? `出手x${attackDelayMultiplier}` : "",
  ].filter((label) => label.length > 0);

  return {
    summaryLabel: `累计改写 ${labels.length} 条`,
    highlightLabels: highlightLabels.length > 0 ? highlightLabels : ["终战稳定"],
    labels,
  };
}

export function getNightlordRouteModifiers(
  nightlordId: NightlordId,
  selectedNodeIds: readonly EncounterNodeId[],
): NightlordRouteModifier[] {
  const modifiers: NightlordRouteModifier[] = [];

  for (const nodeId of selectedNodeIds) {
    const modifier = getNightlordRouteModifier(nightlordId, nodeId);
    if (modifier) {
      modifiers.push(modifier);
    }
  }

  return modifiers;
}

export function getNightlordRoutePressureRuntime(
  nightlordId: NightlordId,
  selectedNodeIds: readonly EncounterNodeId[],
): NightlordRoutePressureRuntime {
  const modifiers = getNightlordRouteModifiers(nightlordId, selectedNodeIds);
  const addSpawnCount = modifiers.reduce((count, modifier) => count + (modifier.addSpawns?.length ?? 0), 0);
  const specialCooldownMultiplier = round(
    modifiers.reduce((multiplier, modifier) => multiplier * getRouteSpecialCooldownMultiplier(modifier), 1),
    3,
  );
  const battlefieldPulseMultiplier = round(
    modifiers.reduce((multiplier, modifier) => multiplier * getRouteBattlefieldPulseMultiplier(modifier), 1),
    3,
  );
  const followupDelayMultiplier = round(
    modifiers.reduce((multiplier, modifier) => multiplier * getRouteFollowupDelayMultiplier(modifier), 1),
    3,
  );
  const followupDurationMultiplier = round(
    modifiers.reduce((multiplier, modifier) => multiplier * getRouteFollowupDurationMultiplier(modifier), 1),
    3,
  );
  const followupRadiusMultiplier = round(
    modifiers.reduce((multiplier, modifier) => multiplier * getRouteFollowupRadiusMultiplier(modifier), 1),
    3,
  );
  const followupDamageMultiplier = round(
    modifiers.reduce((multiplier, modifier) => multiplier * getRouteFollowupDamageMultiplier(modifier), 1),
    3,
  );
  const followupQiDrainMultiplier = round(
    modifiers.reduce((multiplier, modifier) => multiplier * getRouteFollowupQiDrainMultiplier(modifier), 1),
    3,
  );
  const punishWindowMultiplier = round(
    modifiers.reduce((multiplier, modifier) => multiplier * getRoutePunishWindowMultiplier(modifier), 1),
    3,
  );

  return {
    specialCooldownMultiplier: clamp(specialCooldownMultiplier, 0.72, 1.18),
    battlefieldPulseMultiplier: clamp(battlefieldPulseMultiplier, 0.82, 1.4),
    followupDelayMultiplier: clamp(followupDelayMultiplier, 0.72, 1.18),
    followupDurationMultiplier: clamp(followupDurationMultiplier, 0.82, 1.3),
    followupRadiusMultiplier: clamp(followupRadiusMultiplier, 0.84, 1.26),
    followupDamageMultiplier: clamp(followupDamageMultiplier, 0.82, 1.28),
    followupQiDrainMultiplier: clamp(followupQiDrainMultiplier, 0.78, 1.3),
    punishWindowMultiplier: clamp(punishWindowMultiplier, 0.82, 1),
    addSpawnCount,
    labels: modifiers.map(formatNightlordRoutePressureLabel),
    colors: modifiers.map(getRouteBattlefieldColor),
  };
}

export function getResolvedNightlordRouteModifiers(
  nightlordId: NightlordId,
  selectedNodeIds: readonly EncounterNodeId[],
): ResolvedNightlordRouteModifier[] {
  return getNightlordRouteModifiers(nightlordId, selectedNodeIds).map((modifier) => ({
    ...modifier,
    addSpawns: cloneSpawns(modifier.addSpawns ?? []),
    bossHealthMultiplier: modifier.bossHealthMultiplier ?? 1,
    attackDelayMultiplier: modifier.attackDelayMultiplier ?? 1,
  }));
}

export function getNightlordAddSpawns(
  nightlordId: NightlordId,
  selectedNodeIds: readonly EncounterNodeId[],
  limit: number = RunBalance.nightlord.routeAddSpawnLimit,
): EnemySpawn[] {
  const spawnLimit = normalizeSpawnLimit(limit);
  const spawns = getNightlordRouteModifiers(nightlordId, selectedNodeIds)
    .flatMap((modifier) => modifier.addSpawns ?? [])
    .slice(0, spawnLimit);

  return cloneSpawns(spawns);
}

export function getNightlordBossHealthMultiplierForRoutes(
  nightlordId: NightlordId,
  selectedNodeIds: readonly EncounterNodeId[],
  runBossHealthMultiplier: number = RunBalance.nightlord.bossHealthMultiplier,
): number {
  const config = NightlordConfigs[nightlordId];
  const routeMultiplier = getNightlordRouteBossHealthMultiplier(nightlordId, selectedNodeIds);

  return round(config.baseHealthMultiplier * runBossHealthMultiplier * routeMultiplier, 3);
}

export function getNightlordRouteBossHealthMultiplier(
  nightlordId: NightlordId,
  selectedNodeIds: readonly EncounterNodeId[],
): number {
  return round(
    getNightlordRouteModifiers(nightlordId, selectedNodeIds).reduce(
      (multiplier, modifier) => multiplier * (modifier.bossHealthMultiplier ?? 1),
      1,
    ),
    3,
  );
}

export function getNightlordAttackDelayMultiplierForRoutes(
  nightlordId: NightlordId,
  selectedNodeIds: readonly EncounterNodeId[],
): number {
  const routeMultiplier = getNightlordRouteModifiers(nightlordId, selectedNodeIds).reduce(
    (multiplier, modifier) => multiplier * (modifier.attackDelayMultiplier ?? 1),
    1,
  );

  return round(routeMultiplier, 3);
}

export function getNightlordRouteNodeIds(): EncounterNodeId[] {
  return EncounterNodeList.map((node) => node.id);
}

function pickNightlordFailurePhaseDesign(
  nightlordId: NightlordId,
  input: NightlordFailureRecapInput,
): NightlordCommercialPhaseDesign | null {
  const designs = getNightlordConfig(nightlordId).commercialSlicePhases ?? [];
  if (designs.length === 0) return null;

  const source = `${input.source ?? ""} ${input.cause ?? ""}`.toLowerCase();
  const sourcePhase = getFailureSourcePhase(nightlordId, source);
  const targetPhase = clampBossPhaseNumber(sourcePhase ?? input.phase ?? 1);
  return pickCommercialPhaseDesign(designs, targetPhase);
}

function getFailureSourcePhase(nightlordId: NightlordId, source: string): BossPhase | null {
  switch (nightlordId) {
    case "inkBlade":
      if (source.includes("shadowchain") || source.includes("thousand") || source.includes("ink cut")) return 3;
      if (source.includes("clone") || source.includes("split")) return 2;
      if (source.includes("inkshadowstep") || source.includes("ink step") || source.includes("backstab")) return 1;
      return null;
    case "bloodMoonGeneral":
      if (
        source.includes("bloodaftershock") ||
        source.includes("aftershock") ||
        source.includes("red moon") ||
        source.includes("heavy moon") ||
        source.includes("heavymoonring") ||
        source.includes("moon ring")
      ) {
        return 3;
      }
      if (source.includes("sacrifice") || source.includes("banner") || source.includes("blood guard")) return 2;
      if (source.includes("bloodmooncleave") || source.includes("blood moon cleave") || source.includes("cleave")) {
        return 1;
      }
      return null;
    case "emptyTempleAbbot":
      if (
        source.includes("qisealanchor") ||
        source.includes("qi seal anchor") ||
        source.includes("anchor") ||
        source.includes("mandala") ||
        source.includes("no-self") ||
        source.includes("no self")
      ) {
        return 3;
      }
      if (
        source.includes("qisealzone") ||
        source.includes("qi seal zone") ||
        source.includes("scripture") ||
        source.includes("wheel")
      ) {
        return 2;
      }
      if (
        source.includes("templepalmseal") ||
        source.includes("temple palm") ||
        source.includes("palm seal") ||
        source.includes("seal palm")
      ) {
        return 1;
      }
      return null;
  }
}

function pickCommercialPhaseDesign(
  designs: readonly NightlordCommercialPhaseDesign[],
  targetPhase: BossPhase,
): NightlordCommercialPhaseDesign | null {
  return (
    designs.find((design) => design.phase === targetPhase) ??
    [...designs].reverse().find((design) => design.phase <= targetPhase) ??
    designs[0] ??
    null
  );
}

function createGenericFailurePhaseDesign(nightlordId: NightlordId): NightlordCommercialPhaseDesign {
  const nightlord = NightlordConfigs[nightlordId];
  return {
    phase: 1,
    phaseLabel: "Nightlord pressure",
    signatureMoveId: nightlord.bossKind,
    signatureLabel: "Signature: Nightlord pressure",
    punishWindowLabel: "Punish: wait for the recover window before committing",
    punishWindowMs: 700,
    routeModifierNodeId: "mountainStronghold",
    routeModifierLabel: "Route Echo: final fight pressure",
    arenaPressureId: "inkDuelRing",
    arenaPressureLabel: "Arena: watch the battlefield rule before attacking",
    failureMechanicId: "genericNightlordPressure",
    failureCauseLabel: "Nightlord pressure",
    tryNextLabel: "Slow down, identify the phase cue, then convert one punish window at a time.",
    victoryMemoryLabel: "Remember the phase cue that decided the fight.",
  };
}

function cloneCommercialPhaseDesign(design: NightlordCommercialPhaseDesign): NightlordCommercialPhaseDesign {
  return { ...design };
}

function cloneRouteModifier(modifier: NightlordRouteModifier): NightlordRouteModifier {
  return modifier.addSpawns ? { ...modifier, addSpawns: cloneSpawns(modifier.addSpawns) } : { ...modifier };
}

function formatNightlordRouteModifierEffectLabel(modifier: NightlordRouteModifier): string {
  const effects = [
    formatAddSpawnEffect(modifier.addSpawns?.length ?? 0),
    formatSignedPercentEffect("夜主体魄", modifier.bossHealthMultiplier),
    formatSignedPercentEffect("出手间隔", modifier.attackDelayMultiplier),
  ].filter((effect): effect is string => Boolean(effect));

  return effects.length > 0 ? effects.join(" / ") : "终战稳定";
}

function formatNightlordRoutePressureLabel(modifier: NightlordRouteModifier): string {
  const effects = [
    formatAddSpawnEffect(modifier.addSpawns?.length ?? 0),
    formatSignedPercentEffect("Special CD", getRouteSpecialCooldownMultiplier(modifier)),
    formatSignedPercentEffect("Field Pulse", getRouteBattlefieldPulseMultiplier(modifier)),
    formatSignedPercentEffect("Followup delay", getRouteFollowupDelayMultiplier(modifier)),
    formatSignedPercentEffect("Followup dmg", getRouteFollowupDamageMultiplier(modifier)),
    formatSignedPercentEffect("Followup radius", getRouteFollowupRadiusMultiplier(modifier)),
    formatSignedPercentEffect("Qi seal", getRouteFollowupQiDrainMultiplier(modifier)),
    formatSignedPercentEffect("Opening", getRoutePunishWindowMultiplier(modifier)),
  ].filter((effect): effect is string => Boolean(effect));

  return effects.length > 0 ? `${modifier.label}: ${effects.join(" / ")}` : `${modifier.label}: Field stable`;
}

function formatAddSpawnEffect(count: number): string | null {
  return count > 0 ? `终战增援 +${count}` : null;
}

function formatSignedPercentEffect(label: string, multiplier: number | undefined): string | null {
  if (multiplier === undefined) return null;
  const delta = Math.round((multiplier - 1) * 100);
  if (delta === 0) return null;
  return `${label} ${delta > 0 ? "+" : ""}${delta}%`;
}

function getRouteSpecialCooldownMultiplier(modifier: NightlordRouteModifier): number {
  if (modifier.bossSpecialCooldownMultiplier !== undefined) return modifier.bossSpecialCooldownMultiplier;

  const node = EncounterNodes[modifier.nodeId];
  let multiplier = 1;
  if ((modifier.attackDelayMultiplier ?? 1) < 1) multiplier *= Math.max(0.9, modifier.attackDelayMultiplier ?? 1);
  if ((modifier.addSpawns?.length ?? 0) >= 2) multiplier *= 0.97;

  switch (node.rewardKind) {
    case "attack":
      multiplier *= 0.97;
      break;
    case "mobility":
      multiplier *= 0.94;
      break;
    case "rare":
      multiplier *= 0.96;
      break;
    case "defense":
      multiplier *= 1.03;
      break;
    case "supply":
    case "qi":
      multiplier *= 0.99;
      break;
  }

  return round(clamp(multiplier, 0.82, 1.1), 3);
}

function getRouteBattlefieldPulseMultiplier(modifier: NightlordRouteModifier): number {
  if (modifier.battlefieldPulseMultiplier !== undefined) return modifier.battlefieldPulseMultiplier;

  const node = EncounterNodes[modifier.nodeId];
  let multiplier = 1 + node.risk * 0.025 + (modifier.addSpawns?.length ?? 0) * 0.03;
  if ((modifier.bossHealthMultiplier ?? 1) > 1) multiplier *= Math.min(1.12, modifier.bossHealthMultiplier ?? 1);
  return round(clamp(multiplier, 0.92, 1.22), 3);
}

function getRouteFollowupDelayMultiplier(modifier: NightlordRouteModifier): number {
  if (modifier.followupDelayMultiplier !== undefined) return modifier.followupDelayMultiplier;

  const node = EncounterNodes[modifier.nodeId];
  let multiplier = 1;
  if ((modifier.attackDelayMultiplier ?? 1) < 1) multiplier *= 0.96;
  if ((modifier.addSpawns?.length ?? 0) >= 2) multiplier *= 0.97;

  switch (node.rewardKind) {
    case "mobility":
      multiplier *= 0.92;
      break;
    case "rare":
      multiplier *= 0.96;
      break;
    case "defense":
      multiplier *= 1.03;
      break;
    default:
      break;
  }

  return round(clamp(multiplier, 0.82, 1.1), 3);
}

function getRouteFollowupDurationMultiplier(modifier: NightlordRouteModifier): number {
  if (modifier.followupDurationMultiplier !== undefined) return modifier.followupDurationMultiplier;

  const node = EncounterNodes[modifier.nodeId];
  let multiplier = 1 + node.risk * 0.012;
  if ((modifier.bossHealthMultiplier ?? 1) > 1) multiplier *= 1.02;
  if ((modifier.addSpawns?.length ?? 0) >= 2) multiplier *= 1.03;
  if (node.rewardKind === "supply") multiplier *= 0.98;

  return round(clamp(multiplier, 0.9, 1.14), 3);
}

function getRouteFollowupRadiusMultiplier(modifier: NightlordRouteModifier): number {
  if (modifier.followupRadiusMultiplier !== undefined) return modifier.followupRadiusMultiplier;

  const node = EncounterNodes[modifier.nodeId];
  let multiplier = 1 + (modifier.addSpawns?.length ?? 0) * 0.015;
  if (node.risk >= 3) multiplier *= 1.04;
  if (node.rewardKind === "mobility") multiplier *= 0.96;

  return round(clamp(multiplier, 0.92, 1.14), 3);
}

function getRouteFollowupDamageMultiplier(modifier: NightlordRouteModifier): number {
  if (modifier.followupDamageMultiplier !== undefined) return modifier.followupDamageMultiplier;

  const node = EncounterNodes[modifier.nodeId];
  let multiplier = 1 + node.risk * 0.012;
  if (node.rewardKind === "attack") multiplier *= 1.04;
  if (node.rewardKind === "rare") multiplier *= 1.03;
  if (node.rewardKind === "defense") multiplier *= 0.98;

  return round(clamp(multiplier, 0.92, 1.14), 3);
}

function getRouteFollowupQiDrainMultiplier(modifier: NightlordRouteModifier): number {
  if (modifier.followupQiDrainMultiplier !== undefined) return modifier.followupQiDrainMultiplier;

  const node = EncounterNodes[modifier.nodeId];
  let multiplier = 1;
  if (node.rewardKind === "qi") multiplier *= 1.04;
  if (node.rewardKind === "rare") multiplier *= 1.05;
  if (node.rewardKind === "supply") multiplier *= 0.97;
  if (node.risk >= 3) multiplier *= 1.04;

  return round(clamp(multiplier, 0.9, 1.16), 3);
}

function getRoutePunishWindowMultiplier(modifier: NightlordRouteModifier): number {
  if (modifier.punishWindowMultiplier !== undefined) return modifier.punishWindowMultiplier;

  const node = EncounterNodes[modifier.nodeId];
  let multiplier = 1 - node.risk * 0.012;
  if ((modifier.addSpawns?.length ?? 0) >= 2) multiplier *= 0.98;
  if (node.rewardKind === "defense" || node.rewardKind === "supply") multiplier *= 1.01;

  return round(clamp(multiplier, 0.9, 1), 3);
}

function getRouteBattlefieldColor(modifier: NightlordRouteModifier): number {
  if (modifier.battlefieldColor !== undefined) return modifier.battlefieldColor;

  switch (EncounterNodes[modifier.nodeId].rewardKind) {
    case "attack":
      return 0xb94a3d;
    case "defense":
      return 0xd8bd83;
    case "mobility":
      return 0x6f8fc6;
    case "qi":
      return 0x6f5fd6;
    case "rare":
      return 0xc98fd8;
    case "supply":
      return 0x7aa05b;
  }
}

function cloneBossPhaseRuntimes(runtimes: BossPhaseRuntimeOverrides): BossPhaseRuntimeOverrides {
  const cloned: BossPhaseRuntimeOverrides = {};
  for (const key of Object.keys(runtimes)) {
    const phase = Number(key) as BossPhase;
    const runtime = runtimes[phase];
    if (runtime) {
      cloned[phase] = {
        ...runtime,
        summonKinds: runtime.summonKinds ? [...runtime.summonKinds] : undefined,
      };
    }
  }
  return cloned;
}

function createFallbackRouteModifier(nodeId: EncounterNodeId): NightlordRouteModifier {
  const node = EncounterNodes[nodeId];
  return {
    nodeId,
    label: `${node.label}余波`,
    description: `${node.label}路线暂未配置专属夜主变化时，沿用路线自带的终战余波。`,
    addSpawns: node.nightlordAddSpawns,
    bossHealthMultiplier: node.risk === 3 ? 1.02 : undefined,
    attackDelayMultiplier: node.rewardKind === "mobility" ? 0.98 : undefined,
  };
}

function cloneSpawns(spawns: readonly EnemySpawn[]): EnemySpawn[] {
  return spawns.map(([kind, x, y]) => [kind, x, y]);
}

function normalizeSpawnLimit(limit: number): number {
  if (!Number.isFinite(limit)) return RunBalance.nightlord.routeAddSpawnLimit;
  return Math.max(0, Math.floor(limit));
}

function clampBossPhaseNumber(phase: number): BossPhase {
  if (!Number.isFinite(phase)) return 1;
  return Math.min(4, Math.max(1, Math.round(phase))) as BossPhase;
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
