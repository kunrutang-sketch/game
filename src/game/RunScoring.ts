export type ScoreGrade = "S" | "A" | "B" | "C";

export interface RunScoreBreakdown {
  offense: { score: number; grade: ScoreGrade; label: string };
  survival: { score: number; grade: ScoreGrade; label: string };
  mobility: { score: number; grade: ScoreGrade; label: string };
  build: { score: number; grade: ScoreGrade; label: string };
  overall: { score: number; grade: ScoreGrade; label: string };
}

export interface RunScoreInput {
  totalDamageDealt: number;
  criticalHitCount: number;
  skillHitRate: number;
  damageTaken: number;
  nearDeathCount: number;
  effectiveBlockRate: number;
  perfectDodgeCount: number;
  dodgeSuccessRate: number;
  distanceMoved: number;
  insightSynergyCount: number;
  hybridActiveCount: number;
  routeCompletionCount: number;
  totalRoutes: number;
  nightlordDefeated: boolean;
  totalTimeMs: number;
}

const GradeThresholds: Record<ScoreGrade, number> = {
  S: 90,
  A: 75,
  B: 55,
  C: 0,
};

function computeOffenseScore(input: RunScoreInput): number {
  let score = 50;
  score += Math.min(25, input.totalDamageDealt / 1000);
  score += Math.min(15, input.criticalHitCount * 3);
  score += input.skillHitRate * 20;
  if (input.nightlordDefeated) score += 10;
  return Math.min(100, Math.round(score));
}

function computeSurvivalScore(input: RunScoreInput): number {
  let score = 70;
  score -= Math.min(40, input.damageTaken / 200);
  score -= input.nearDeathCount * 15;
  score += input.effectiveBlockRate * 30;
  if (input.damageTaken === 0) score = 100;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function computeMobilityScore(input: RunScoreInput): number {
  let score = 50;
  score += Math.min(20, input.perfectDodgeCount * 4);
  score += input.dodgeSuccessRate * 20;
  score += Math.min(10, input.distanceMoved / 10000);
  return Math.min(100, Math.round(score));
}

function computeBuildScore(input: RunScoreInput): number {
  let score = 40;
  score += input.insightSynergyCount * 8;
  score += input.hybridActiveCount * 15;
  score += (input.routeCompletionCount / Math.max(1, input.totalRoutes)) * 50;
  if (input.nightlordDefeated) score += 10;
  return Math.min(100, Math.round(score));
}

export function computeRunScore(input: RunScoreInput): RunScoreBreakdown {
  const offense = computeOffenseScore(input);
  const survival = computeSurvivalScore(input);
  const mobility = computeMobilityScore(input);
  const build = computeBuildScore(input);
  const overall = Math.round((offense + survival + mobility + build) / 4);

  return {
    offense: { score: offense, grade: toGrade(offense), label: "输出" },
    survival: { score: survival, grade: toGrade(survival), label: "生存" },
    mobility: { score: mobility, grade: toGrade(mobility), label: "机动" },
    build: { score: build, grade: toGrade(build), label: "构筑" },
    overall: { score: overall, grade: toGrade(overall), label: "综合" },
  };
}

export function getGradeGradient(grade: ScoreGrade): { start: string; end: string } {
  switch (grade) {
    case "S":
      return { start: "#ffd700", end: "#ff8c00" };
    case "A":
      return { start: "#c0c0c0", end: "#808080" };
    case "B":
      return { start: "#cd7f32", end: "#8b4513" };
    case "C":
      return { start: "#6c5f4d", end: "#4a4035" };
  }
}

export function getGradeLabel(grade: ScoreGrade): string {
  switch (grade) {
    case "S":
      return "绝顶高手";
    case "A":
      return "一方豪侠";
    case "B":
      return "江湖新秀";
    case "C":
      return "初入江湖";
  }
}

function toGrade(score: number): ScoreGrade {
  if (score >= GradeThresholds.S) return "S";
  if (score >= GradeThresholds.A) return "A";
  if (score >= GradeThresholds.B) return "B";
  return "C";
}
