# Run Tempo Estimate

This file explains the offline tempo guardrail used before human playtests are available.

## Goal

The estimator checks whether balance presets still point toward an 8-12 minute run. It is a heuristic guardrail, not a replacement for real playtest feeling.

Use it when:

- enemy health, poise, route spawns, night tide, or preset values change;
- there is no time for a 9-run playtest pass;
- you want to compare `standard`, `faster`, and `pressure` before locking a value.

## What It Reads

- Route structure and route spawns from `src/game/EncounterConfig.ts`.
- Enemy health and poise from `src/config/GameConfig.ts`.
- Night tide and preset multipliers from `src/game/RunBalance.ts`.
- Nightlord boss multiplier and route add limits from `RunBalance`.

It does not read localStorage, player input, art files, or Phaser scene state.

## Route Plans

The comparison estimates each preset under three route patterns:

- `safe`: one supply node, then two normal-risk fights.
- `mixed`: three normal-risk fights.
- `risky`: late high-risk node, used to catch pressure spikes.

## Output

In development builds:

```js
window.__inkWuxiaTuning.getTempoPanelSummary();
window.__inkWuxiaTuning.getTempoEstimateSummary();
window.__inkWuxiaTuning.copyTempoEstimate();
```

The report shows:

- estimated total run length;
- average route encounter length;
- nightlord length;
- whether each estimate is `under`, `within`, or `over` target;
- warnings for route or nightlord segments outside the target window.
- the closest `mixed` route preset to the 10-minute center point.

## How To Use

1. Run the automated check after balance changes.
2. If `standard/mixed` leaves the 8-12 minute window, adjust values before playtesting.
3. If only `risky` is over target, inspect high-risk route multipliers or late night tide.
4. If `faster` is not shorter than `standard`, the preset is no longer doing its job.
5. If `pressure` is not longer or harder than `standard`, check route risk and nightlord multipliers.
6. Use `closest mixed` as the next playtest candidate, not as final proof.

After real playtest samples exist, trust playtest data over this model.
