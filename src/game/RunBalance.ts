export const RunBalance = {
  structure: {
    routeEncounterCount: 4,
    routeChoiceCount: 3,
    nightlordWaveOffset: 1,
  },
  targets: {
    standardRun: {
      minMs: 15 * 60 * 1000,
      maxMs: 20 * 60 * 1000,
    },
    routeEncounter: {
      minMs: 150 * 1000,
      maxMs: 240 * 1000,
    },
    nightlord: {
      minMs: 180 * 1000,
      maxMs: 300 * 1000,
    },
  },
  nightTide: {
    minAttackDelayMs: 180,
    pressures: {
      quiet: {
        level: 0,
        enemyHealthMultiplier: 1,
        enemyPoiseMultiplier: 1,
        attackDelayMultiplier: 1,
      },
      rising: {
        level: 1,
        enemyHealthMultiplier: 1.1,
        enemyPoiseMultiplier: 1.05,
        attackDelayMultiplier: 0.9,
      },
      surging: {
        level: 2,
        enemyHealthMultiplier: 1.22,
        enemyPoiseMultiplier: 1.12,
        attackDelayMultiplier: 0.8,
      },
      nightlord: {
        level: 3,
        enemyHealthMultiplier: 1.3,
        enemyPoiseMultiplier: 1.16,
        attackDelayMultiplier: 0.74,
      },
    },
  },
  encounter: {
    riskPressureMultiplier: {
      1: 0.94,
      2: 1,
      3: 1.12,
    },
  },
  contentDensity: {
    soloSpawnRetentionRatio: 0.9,
    duoSpawnRetentionRatio: 1,
    lateRouteSpawnBudget: 2,
    finaleRouteSpawnBudget: 3,
    maxRouteOpportunityAmbushCount: 3,
    minActiveMapSignals: 3,
    maxEmptyTravelStretchMs: 60_000,
  },
  nightlord: {
    bossHealthMultiplier: 1,
    routeAddSpawnLimit: 3,
  },
  playtest: {
    sampleLimit: 20,
    reliableSampleCount: 3,
    lowClearRate: 0.3,
    highClearRate: 0.8,
    highFinalHealthRatio: 0.55,
  },
} as const;

export type EncounterRiskLevel = keyof typeof RunBalance.encounter.riskPressureMultiplier;
export type NightTidePressureBalanceId = keyof typeof RunBalance.nightTide.pressures;
export type RunBalancePresetId = "standard" | "faster" | "pressure";

export interface RunBalancePresetOption {
  id: RunBalancePresetId;
  label: string;
  description: string;
}

type NightTidePressureOverride = Partial<{
  enemyHealthMultiplier: number;
  enemyPoiseMultiplier: number;
  attackDelayMultiplier: number;
}>;

type RunBalancePresetOverride = {
  nightTide?: {
    pressures?: Partial<Record<NightTidePressureBalanceId, NightTidePressureOverride>>;
  };
  encounter?: {
    riskPressureMultiplier?: Partial<Record<EncounterRiskLevel, number>>;
  };
  nightlord?: {
    bossHealthMultiplier?: number;
  };
};

export const RunBalancePresetStorageKey = "ink-wuxia-run-balance-preset-v1";

const RunBalancePresetOptions: Record<RunBalancePresetId, RunBalancePresetOption> = {
  standard: {
    id: "standard",
    label: "标准",
    description: "当前正式数值，用作对照组。",
  },
  faster: {
    id: "faster",
    label: "快节奏",
    description: "保留短局调试预设，降低中后段压力，用来对照 12 到 15 分钟快节奏版本。",
  },
  pressure: {
    id: "pressure",
    label: "强压力",
    description: "强化中后段密度和夜主压力，验证 15 到 20 分钟版本的高潮强度。",
  },
};

const RunBalancePresetOverrides: Record<RunBalancePresetId, RunBalancePresetOverride> = {
  standard: {},
  faster: {
    nightTide: {
      pressures: {
        rising: {
          enemyHealthMultiplier: 1.04,
          enemyPoiseMultiplier: 1.02,
          attackDelayMultiplier: 0.94,
        },
        surging: {
          enemyHealthMultiplier: 1.14,
          enemyPoiseMultiplier: 1.06,
          attackDelayMultiplier: 0.86,
        },
        nightlord: {
          enemyHealthMultiplier: 1.2,
          enemyPoiseMultiplier: 1.1,
          attackDelayMultiplier: 0.8,
        },
      },
    },
    nightlord: {
      bossHealthMultiplier: 0.92,
    },
  },
  pressure: {
    nightTide: {
      pressures: {
        rising: {
          enemyHealthMultiplier: 1.14,
          attackDelayMultiplier: 0.88,
        },
        surging: {
          enemyHealthMultiplier: 1.3,
          enemyPoiseMultiplier: 1.16,
          attackDelayMultiplier: 0.76,
        },
        nightlord: {
          enemyHealthMultiplier: 1.38,
          enemyPoiseMultiplier: 1.2,
          attackDelayMultiplier: 0.7,
        },
      },
    },
    encounter: {
      riskPressureMultiplier: {
        1: 0.98,
        3: 1.18,
      },
    },
    nightlord: {
      bossHealthMultiplier: 1.08,
    },
  },
};

export function getNightlordWaveNumber(): number {
  return RunBalance.structure.routeEncounterCount + RunBalance.structure.nightlordWaveOffset;
}

export function getRunBalancePresetOptions(): RunBalancePresetOption[] {
  return Object.values(RunBalancePresetOptions);
}

export function parseRunBalancePresetId(raw: string | null | undefined): RunBalancePresetId {
  return raw === "faster" || raw === "pressure" ? raw : "standard";
}

export function getActiveRunBalancePresetId(): RunBalancePresetId {
  try {
    if (typeof localStorage === "undefined") return "standard";
    return parseRunBalancePresetId(localStorage.getItem(RunBalancePresetStorageKey));
  } catch {
    return "standard";
  }
}

export function setActiveRunBalancePresetId(id: string): RunBalancePresetId {
  const presetId = parseRunBalancePresetId(id);
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(RunBalancePresetStorageKey, presetId);
    }
  } catch {
    /* ignore storage failures */
  }
  return presetId;
}

export function getActiveRunBalancePresetOption(): RunBalancePresetOption {
  return getRunBalancePresetOption(getActiveRunBalancePresetId());
}

export function getRunBalancePresetOption(id: RunBalancePresetId): RunBalancePresetOption {
  return RunBalancePresetOptions[id];
}

export function getRunBalanceNightTidePressure(
  id: NightTidePressureBalanceId,
  presetId: RunBalancePresetId = getActiveRunBalancePresetId(),
) {
  return {
    ...RunBalance.nightTide.pressures[id],
    ...RunBalancePresetOverrides[presetId].nightTide?.pressures?.[id],
  };
}

export function getNightlordBossHealthMultiplier(presetId: RunBalancePresetId = getActiveRunBalancePresetId()): number {
  return (
    RunBalancePresetOverrides[presetId].nightlord?.bossHealthMultiplier ?? RunBalance.nightlord.bossHealthMultiplier
  );
}

export function getEncounterRiskPressureMultiplier(
  risk: EncounterRiskLevel,
  presetId: RunBalancePresetId = getActiveRunBalancePresetId(),
): number {
  return (
    RunBalancePresetOverrides[presetId].encounter?.riskPressureMultiplier?.[risk] ??
    RunBalance.encounter.riskPressureMultiplier[risk]
  );
}
