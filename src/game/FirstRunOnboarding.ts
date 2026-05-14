export type FirstRunOnboardingStepId = "movement" | "attack" | "dodge" | "skill" | "routeChoice" | "nightlordObjective";

export type FirstRunOnboardingSignal = FirstRunOnboardingStepId | "skip";

export type FirstRunOnboardingSnapshot = {
  active: boolean;
  skipped: boolean;
  completed: boolean;
  stepId: FirstRunOnboardingStepId | null;
  title: string;
  detail: string;
  progressLabel: string;
  skipLabel: string;
  completedStepIds: FirstRunOnboardingStepId[];
};

export type FirstRunOnboardingState = {
  skipped: boolean;
  completedStepIds: FirstRunOnboardingStepId[];
};

export type FirstRunOnboardingContext = {
  routeChoiceActive?: boolean;
  nightlordObjectiveActive?: boolean;
  isNightlord?: boolean;
};

export const FirstRunOnboardingStorageKey = "ink-wuxia-first-run-onboarding-v1";

const StepOrder: FirstRunOnboardingStepId[] = [
  "movement",
  "attack",
  "dodge",
  "skill",
  "routeChoice",
  "nightlordObjective",
];

const StepCopy: Record<FirstRunOnboardingStepId, { title: string; detail: string }> = {
  movement: {
    title: "先动起来",
    detail: "WASD 或方向键移动，跟随地图线索推进。",
  },
  attack: {
    title: "出招清场",
    detail: "左键轻击，F 重击；先把近身敌人打退。",
  },
  dodge: {
    title: "身法避险",
    detail: "Space 闪避。看到红圈、蓄力或冲锋时侧向离开。",
  },
  skill: {
    title: "用门派技能",
    detail: "按住 1/2/3 预览，松开释放；技能会消耗内力。",
  },
  routeChoice: {
    title: "选择路线",
    detail: "清完本段后，走向路线灯标，在风险和奖励之间做选择。",
  },
  nightlordObjective: {
    title: "追猎夜主",
    detail: "完成路线后跟随夜主目标，进入终局并读懂破绽窗口。",
  },
};

export function createFirstRunOnboardingState(
  stored: string | null = readOnboardingStorage(),
  search = getCurrentSearch(),
): FirstRunOnboardingState {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  if (params.get("onboarding") === "1" || params.get("resetOnboarding") === "1") {
    return { skipped: false, completedStepIds: [] };
  }
  return parseFirstRunOnboardingState(stored);
}

export function recordFirstRunOnboardingSignal(
  state: FirstRunOnboardingState,
  signal: FirstRunOnboardingSignal,
): FirstRunOnboardingState {
  if (state.skipped || hasCompletedAllSteps(state)) return state;
  if (signal === "skip") return { ...state, skipped: true };
  const currentStepId = StepOrder.find((id) => !state.completedStepIds.includes(id)) ?? null;
  if (signal !== currentStepId) return state;
  if (state.completedStepIds.includes(signal)) return state;
  return { ...state, completedStepIds: [...state.completedStepIds, signal] };
}

export function getFirstRunOnboardingSnapshot(
  state: FirstRunOnboardingState,
  context: FirstRunOnboardingContext = {},
): FirstRunOnboardingSnapshot {
  const completedStepIds = [...state.completedStepIds];
  const completed = hasCompletedAllSteps(state);
  if (state.skipped || completed) {
    return {
      active: false,
      skipped: state.skipped,
      completed,
      stepId: null,
      title: "",
      detail: "",
      progressLabel: `${completedStepIds.length}/${StepOrder.length}`,
      skipLabel: "",
      completedStepIds,
    };
  }

  const stepId = StepOrder.find((id) => !completedStepIds.includes(id)) ?? null;
  const copy = stepId ? getStepCopy(stepId, context) : { title: "", detail: "" };
  return {
    active: stepId !== null,
    skipped: false,
    completed: false,
    stepId,
    title: copy.title,
    detail: copy.detail,
    progressLabel: `${completedStepIds.length + 1}/${StepOrder.length}`,
    skipLabel: "跳过",
    completedStepIds,
  };
}

export function serializeFirstRunOnboardingState(state: FirstRunOnboardingState): string {
  return JSON.stringify({
    skipped: state.skipped,
    completedStepIds: state.completedStepIds.filter((id) => StepOrder.includes(id)),
  });
}

export function saveFirstRunOnboardingState(state: FirstRunOnboardingState, storage = getCurrentStorage()) {
  try {
    storage?.setItem(FirstRunOnboardingStorageKey, serializeFirstRunOnboardingState(state));
  } catch {
    // Storage may be unavailable in hardened browser contexts.
  }
}

function parseFirstRunOnboardingState(raw: string | null): FirstRunOnboardingState {
  if (!raw) return { skipped: false, completedStepIds: [] };
  try {
    const parsed = JSON.parse(raw) as Partial<FirstRunOnboardingState>;
    return {
      skipped: parsed.skipped === true,
      completedStepIds: normalizeCompletedStepIds(parsed.completedStepIds),
    };
  } catch {
    return { skipped: false, completedStepIds: [] };
  }
}

function normalizeCompletedStepIds(ids: unknown): FirstRunOnboardingStepId[] {
  if (!Array.isArray(ids)) return [];
  return StepOrder.filter((id) => ids.includes(id));
}

function hasCompletedAllSteps(state: FirstRunOnboardingState): boolean {
  return StepOrder.every((id) => state.completedStepIds.includes(id));
}

function getStepCopy(stepId: FirstRunOnboardingStepId, context: FirstRunOnboardingContext) {
  if (stepId === "routeChoice" && context.routeChoiceActive) {
    return {
      title: "选择路线",
      detail: "走到最近的路线灯标，确认奖励、风险和敌群预览。",
    };
  }
  if (stepId === "nightlordObjective" && (context.nightlordObjectiveActive || context.isNightlord)) {
    return {
      title: "追猎夜主",
      detail: "走向夜主目标或终局首领，留意阶段提示和反制窗口。",
    };
  }
  return StepCopy[stepId];
}

function readOnboardingStorage(): string | null {
  try {
    return getCurrentStorage()?.getItem(FirstRunOnboardingStorageKey) ?? null;
  } catch {
    return null;
  }
}

function getCurrentStorage(): Storage | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

function getCurrentSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}
