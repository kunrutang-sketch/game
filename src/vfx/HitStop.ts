const MinimumTimeScale = 0.001;

export function normalizeHitStopTimeScale(timeScale: number): number {
  if (!Number.isFinite(timeScale)) return MinimumTimeScale;
  return Math.max(MinimumTimeScale, timeScale);
}

export function getHitStopRestoreTimerScale(timeScale: number): number {
  return 1 / normalizeHitStopTimeScale(timeScale);
}
