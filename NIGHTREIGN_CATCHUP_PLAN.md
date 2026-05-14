# Nightreign-Like Catch-Up Plan

Created: 2026-05-09
Owner split: Codex builds code and integration. User produces IMAGE2 art assets and places them at the specified paths.

## Purpose

This document is the shared execution plan for pushing the current game from a playable systems prototype toward a commercially credible, Nightreign-inspired wuxia survival action roguelite.

The target is not to clone any copyrighted game. The target is to match the player-facing pillars:

- 15-20 minute expedition structure with constant routing pressure.
- Distinct playable character identities.
- Readable, satisfying melee/skill combat.
- Boss/Nightlord fights with learnable phases, punish windows, and route-history consequences.
- 1-3 player session flow that can survive real network conditions.
- Clear long-term progression and reason to replay.
- Original wuxia visual identity, not direct Elden Ring/Nightreign art imitation.

## Current Baseline

As of 2026-05-09, the project is not an empty prototype. It already has:

- 6 player art variants.
- 6 weapons.
- 30 skills.
- 30 enemy kinds.
- 8 route nodes.
- 4 route encounters before Nightlord.
- 3 Nightlords.
- 18 run treasure configs.
- 8 treasure pair synergies.
- 10 treasure set-bonus tags.
- 5 relics and relic unlocks.
- Local/server netplay foundations.
- Automated player weapon art audit already passed for 6 characters x 6 weapons x run/light/heavy x 8 directions.
- Run polish audit currently passes.
- Run balance simulation currently reports 10 healthy rows and 2 too-punishing rows.

Commercial-equivalence estimate before this plan:

| Dimension                                    | Current | Target After Plan |
| -------------------------------------------- | ------: | ----------------: |
| Content richness                             |     25% |            65-75% |
| Fun/playability                              |     20% |            60-70% |
| Commercial readiness                         |  10-12% |            45-60% |
| Overall commercial Nightreign-like readiness |     18% |            55-65% |

The plan below is ordered by return on effort. We improve one complete vertical slice first, then widen content.

## Collaboration Rules

- Codex owns code, data wiring, tests, balance scripts, manifests, and verification.
- User owns IMAGE2 art generation and can replace rough assets with final art.
- Codex will provide exact prompts and target paths when an asset is needed.
- User should keep filenames exactly as specified unless Codex updates the path in this document.
- After every completed evolution round, Codex updates this file by changing `[ ]` to `[x]` and adding a dated note under `Evolution Log`.
- A round is not complete until code, art integration, automated checks, and at least one visual/browser smoke pass are done.

## Standard Verification

Use `npm.cmd` on this Windows machine.

Core checks for every code round:

```powershell
npm.cmd run format:check
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Focused checks used when relevant:

```powershell
npm.cmd run audit:player-weapon-art
npm.cmd run audit:run-polish
npm.cmd run audit:run-balance
npm.cmd run audit:grass-map-traversal
npm.cmd run smoke:mechanics
npm.cmd run smoke:netplay-room
```

Visual smoke expectations:

- Start Vite with `npm.cmd run dev`.
- Check the game in browser at `http://127.0.0.1:5173/`.
- Use screenshots or runtime debug output to confirm that art is not blank, oversized, misaligned, or blocking gameplay readability.

## IMAGE2 Global Art Rules

Use these constraints for all generated art unless a round says otherwise:

- Original wuxia survival fantasy, no Elden Ring names, logos, armor silhouettes, UI, text, watermark, or direct copying.
- Top-down or three-quarter top-down game asset readability.
- Transparent background for sprites, VFX sheets, props, icons, and UI ornaments.
- No baked shadows that hide feet or weapon silhouettes unless requested.
- Strong silhouette, clean frame boundaries, consistent camera angle.
- Avoid tiny facial detail that becomes noise at gameplay size.
- Avoid dark low-contrast art on dark backgrounds.
- For spritesheets: evenly spaced frames in one horizontal row, no frame grid lines, no text.

## Asset Intake Paths

User-produced source art goes here first:

```text
public/assets/inbox/image2/
```

Codex will process or wire final assets into one of these production areas:

```text
public/assets/characters/player/
public/assets/characters/player/weapon_variants/
public/assets/characters/enemies/
public/assets/maps/night-reign-art/base/
public/assets/maps/night-reign-art/poi/
public/assets/maps/night-reign-art/props/
public/assets/vfx/
public/assets/ui/
```

Do not overwrite existing production files unless the current round explicitly says to replace them.

## Round 0 - Baseline Lock

Goal: freeze the current baseline so every later change can be measured.

Status:

- [x] Create a one-command baseline audit script that runs content counts, run polish, run balance, player weapon art, typecheck, and selected tests.
- [x] Save the baseline report under `output/catchup-baseline/`.
- [x] Add a short `current_percent_estimate` block to the generated report.
- [x] Confirm which one character, one weapon, one biome, and one Nightlord are the first vertical-slice focus.

Recommended vertical-slice focus:

- Character: `default`
- Weapon: `sword`
- Biome: `grass`
- Nightlord: `inkBlade`

Baseline outputs:

- `output/catchup-baseline/catchup-baseline.json`
- `output/catchup-baseline/catchup-baseline.md`

Art needed: none.

Acceptance:

- Baseline script produces JSON and MD output.
- No gameplay changes yet.
- This document is updated with baseline file paths.

## Round 1 - 15-20 Minute Vertical Slice

Goal: make one complete run feel intentional from start to Nightlord, instead of feeling like connected systems.

Status:

- [x] Add a `verticalSlice` preset for one curated expedition.
- [x] Curate 2-3 route branches with clear risk/reward identity.
- [x] Make rewards preview the resulting build direction before selection.
- [x] Tighten route timing so normal completion lands in 15-20 minutes.
- [x] Add route-summary text that explains what changed because of player choices.
- [x] Add run recap lines: route identity, build identity, best combat highlight, failure/clear reason.

Code focus:

- `src/game/EncounterConfig.ts`
- `src/game/RunBalance.ts`
- `src/game/RunBuildRecap.ts`
- `src/game/RunRecap.ts`
- `src/scenes/UIScene.ts`
- Related tests under `src/game/__tests__/`

Art needed:

1. Vertical slice loading/key art, optional but useful.

Target path:

```text
public/assets/inbox/image2/vertical-slice-key-art-grass-inkblade.png
```

IMAGE2 prompt:

```text
Create original wuxia survival action game key art, top-down playable world mood, moonlit grassland martial-arts battlefield, ink-black sword energy traces, distant ruined shrine, no characters in the foreground, readable terrain, atmospheric but not too dark, commercial indie game quality, painterly, no logo, no text, no watermark, no Elden Ring style armor, no copied IP, 16:9.
```

Acceptance:

- A complete run has at least 4 meaningful decisions.
- The player can understand why a route is dangerous before choosing it.
- Recap can describe the run in one sentence.
- `audit:run-polish`, `audit:run-balance`, typecheck, tests, and build pass.

Round 1 outputs:

- `src/game/RunPresets.ts`
- `scripts/smoke-vertical-slice-route.mjs`
- `output/vertical-slice-smoke/vertical-slice-route-choice.png`
- `output/vertical-slice-smoke/vertical-slice-route-choice.json`

Target readiness after round: overall 22-25%.

## Round 2 - Combat Feel And Readability

Goal: raise moment-to-moment fun. This is the highest-priority gameplay round.

Status:

- [x] Add readable enemy windup telegraphs for heavy hits, grabs, ranged shots, and elite specials.
- [x] Improve hit confirmation: hitstop, camera impulse, hit spark, poise break burst, damage number hierarchy.
- [x] Add near-miss dodge feedback.
- [x] Add perfect guard/parry feedback if existing mechanics support it; otherwise add a smaller timed-block feedback layer.
- [x] Improve weapon-specific normal attack VFX and sound event mapping.
- [x] Ensure combat feedback is intense but not visually noisy at 720p.

Code focus:

- `src/vfx/CombatClarity.ts`
- `src/vfx/HitStop.ts`
- `src/vfx/VFXManager.ts`
- `src/combat/EnemyAI.ts`
- `src/entities/Enemy.ts`
- `src/entities/Player.ts`
- `src/scenes/GameScene.ts`

Art needed:

1. Poise break burst sheet.

Target path:

```text
public/assets/inbox/image2/vfx-poise-break-burst-sheet.png
```

IMAGE2 prompt:

```text
Create a transparent-background 8-frame horizontal spritesheet for a wuxia action game poise-break burst. Top-down readable golden-white impact ring with fractured ink brush shards, expands outward then fades, no text, no grid lines, no character, no weapon, each frame same size, clean alpha, high contrast but not blinding.
```

2. Perfect dodge crescent flash sheet.

Target path:

```text
public/assets/inbox/image2/vfx-perfect-dodge-crescent-sheet.png
```

IMAGE2 prompt:

```text
Create a transparent-background 8-frame horizontal spritesheet for a perfect dodge cue in a wuxia action game. Pale cyan crescent afterimage and small cloth-motion streaks, quick side-step arc, clean alpha, no character body, no text, no grid, readable at small size, top-down action readability.
```

3. Enemy heavy attack warning ring.

Target path:

```text
public/assets/inbox/image2/vfx-enemy-heavy-warning-ring-sheet.png
```

IMAGE2 prompt:

```text
Create a transparent-background 6-frame horizontal spritesheet for an enemy heavy attack warning marker. Red-orange brush circle on the ground, starts dim, tightens and brightens before impact, top-down readable, no text, no UI icons, no character, no grid lines, clean alpha.
```

Acceptance:

- Every dangerous enemy action has a visible tell before damage.
- Normal hits, poise breaks, dodges, and heavy hits are visually distinct.
- Player can tell what hurt them without reading debug text.
- Combat smoke screenshots show no overlapping unreadable VFX wall.
- Typecheck, focused VFX/combat tests, full tests, and build pass.

Round 2 outputs:

- `src/vfx/CombatClarity.ts`
- `src/vfx/VFXManager.ts`
- `src/combat/CombatResolver.ts`
- `src/scenes/GameScene.ts`
- `src/entities/Enemy.ts`
- `src/vfx/__tests__/combatClarity.test.ts`
- `scripts/smoke-combat-readability.mjs`
- `output/combat-readability-round2/smoke-combat-readability-matrix.png`

Target readiness after round: overall 28-32%.

## Round 3 - One Nightlord To Commercial Slice Quality

Goal: make `inkBlade` a memorable boss with learnable phases, not just a tuned enemy.

Status:

- [x] Rework `inkBlade` into 3 clear phases.
- [x] Each phase gets one signature move, one punish window, and one route-history modifier.
- [x] Add boss phase transition presentation.
- [x] Add boss-specific arena pressure that changes player positioning.
- [x] Add failure recap: what killed the player and what to try next.
- [x] Add boss training/debug shortcut for fast iteration.

Code focus:

- `src/game/NightlordConfig.ts`
- `src/game/NightlordBattlefield.ts`
- `src/vfx/BossPhaseTransition.ts`
- `src/scenes/GameScene.ts`
- `src/scenes/UIScene.ts`
- `src/game/__tests__/nightlordConfig.test.ts`
- `src/game/__tests__/nightlordBattlefield.test.ts`

Art needed:

1. InkBlade phase transition card background.

Target path:

```text
public/assets/inbox/image2/nightlord-inkblade-phase-card.png
```

IMAGE2 prompt:

```text
Create an original wuxia boss phase transition background, ink-black blade energy crossing a moonlit grass battlefield, abstract enough for UI overlay, no readable text, no logo, no character face, no copied IP, cinematic but clean, 16:9, dark edges with readable center.
```

2. Ink step ground mark VFX.

Target path:

```text
public/assets/inbox/image2/vfx-inkblade-ink-step-ground-sheet.png
```

IMAGE2 prompt:

```text
Create a transparent-background 8-frame horizontal spritesheet for an ink-step teleport ground mark. Black ink splash blooms on the ground with sharp silver blade flecks, then evaporates into small particles, top-down readable, clean alpha, no character, no text, no grid lines.
```

3. InkBlade slash hazard.

Target path:

```text
public/assets/inbox/image2/vfx-inkblade-slash-hazard-sheet.png
```

IMAGE2 prompt:

```text
Create a transparent-background 8-frame horizontal spritesheet for a boss slash hazard in an original wuxia action game. Long diagonal black-and-silver blade trail, clearly directional, expands then fades, top-down readable, no character, no text, no logo, no grid lines, clean alpha.
```

Acceptance:

- InkBlade fight lasts 180-300 seconds in the target run.
- The fight has at least 3 readable phase changes.
- Route choices can visibly change the final fight.
- Player failure recap names the actual mechanic.
- `audit:run-polish`, `audit:run-balance`, Nightlord tests, full tests, and build pass.

Round 3 outputs:

- `src/game/NightlordConfig.ts`
- `src/game/NightlordBattlefield.ts`
- `src/combat/WaveManager.ts`
- `src/game/RunRecapLegacy.ts`
- `src/game/NightlordTrials.ts`
- `src/vfx/BossPhaseTransition.ts`
- `src/scenes/GameScene.ts`
- `src/game/__tests__/nightlordConfig.test.ts`
- `src/game/__tests__/nightlordBattlefield.test.ts`
- `src/game/__tests__/nightlordTrials.test.ts`
- `src/game/__tests__/runRecapLegacy.test.ts`
- `scripts/smoke-inkblade-commercial-slice.mjs`
- `output/inkblade-commercial-slice-round3/smoke-inkblade-commercial-slice.json`
- `output/inkblade-commercial-slice-round3/smoke-inkblade-commercial-slice-matrix.png`
- `output/inkblade-commercial-slice-round3/smoke-inkblade-commercial-p1-probe-shadow.png`
- `output/inkblade-commercial-slice-round3/smoke-inkblade-commercial-p2-mirror-return.png`
- `output/inkblade-commercial-slice-round3/smoke-inkblade-commercial-p3-thousand-cuts.png`

Art integration note: Round 3 does not block on IMAGE2 delivery. Current code uses procedural/fallback phase-card and slash-lane readability; the listed IMAGE2 targets remain user-owned replacement art paths.

Target readiness after round: overall 35-40%.

## Round 4 - Character Identity And Build Fantasy

Goal: make 6 characters feel like different playstyles, not only different art variants.

Status:

- [x] Give each character a fixed skill baseline and role-readable starting kit.
- [x] Add character-specific passive or ultimate identity.
- [x] Make character selection show role, starting weapon, fixed skills, and difficulty.
- [x] Make rewards bias toward character-compatible build paths without removing randomness.
- [x] Add run recap build labels: burst, sustain, poison, guard, mobility, ranged, control.

Code focus:

- `src/game/CharacterFixedSkillBaseline.ts`
- `src/game/RogueliteSystemPreview.ts`
- `src/combat/SkillLoadout.ts`
- `src/progression/RunTreasures.ts`
- `src/scenes/UIScene.ts`
- `src/entities/Player.ts`

Art needed:

1. Character role portrait set, 6 icons.

Target paths:

```text
public/assets/inbox/image2/portrait-default-wuxia-balanced.png
public/assets/inbox/image2/portrait-female-mobility.png
public/assets/inbox/image2/portrait-monk-poise.png
public/assets/inbox/image2/portrait-nun-guard.png
public/assets/inbox/image2/portrait-tangmen-ranged.png
public/assets/inbox/image2/portrait-wudu-poison.png
```

IMAGE2 prompt template:

```text
Create an original wuxia game character portrait icon for [ROLE]. Bust portrait, clean silhouette, readable at small UI size, painterly but sharp, transparent background, no text, no logo, no watermark, no copied IP, 512x512. Character details: [DETAILS].
```

Use these details:

- default balanced: black-and-red wandering swordsman, calm stance, balanced offense and defense.
- female mobility: white and pale-pink female martial artist, light cloth ribbons, agile footwork identity.
- monk poise: rugged martial monk, earth-toned robe, heavy stance, resilient poise-break identity.
- nun guard: quiet grey-blue martial nun, defensive palm stance, calm guard and counter identity.
- tangmen ranged: teal hidden-weapon specialist, mechanical crossbow/needle tools, tactical ranged identity.
- wudu poison: green herbal bell master, poison mist and charm bells, survival and status identity.

Acceptance:

- Each character has a different recommended playstyle.
- A new player can understand the difference before starting.
- At least 3 consecutive runs can produce clearly different build identities.
- Character baseline tests and reward bias tests pass.

Round 4 outputs:

- `src/game/CharacterIdentity.ts`
- `src/scenes/CharacterSelectScene.ts`
- `src/entities/Player.ts`
- `src/combat/SkillLoadout.ts`
- `src/progression/RunTreasures.ts`
- `src/game/RunEventRewards.ts`
- `src/combat/WaveManager.ts`
- `src/game/CombatJuice.ts`
- `src/game/RunRecap.ts`
- `src/game/RunRecapLegacy.ts`
- `src/scenes/GameScene.ts`
- `src/scenes/UIScene.ts`
- `src/game/CharacterFixedSkillBaseline.ts`
- `src/game/RogueliteSystemPreview.ts`
- `src/game/__tests__/characterIdentity.test.ts`
- `scripts/smoke-character-identity-round4.mjs`
- `output/character-identity-round4/smoke-character-identity-round4.json`
- `output/character-identity-round4/smoke-character-identity-tangmen.png`
- `output/character-identity-round4/smoke-character-identity-wudu.png`

Art integration note: Round 4 does not block on IMAGE2 portrait delivery. Current code uses the existing character art variants and shared identity data; the listed IMAGE2 portrait targets remain user-owned replacement art paths.

Target readiness after round: overall 42-47%.

## Round 5 - Map Density And Expedition Pressure

Goal: make the map feel like a dangerous expedition rather than a large arena.

Status:

- [x] Add more POI event types: shrine bargain, wounded scout, trapped caravan, cursed cache, duel marker, ambush camp.
- [x] Add dynamic route pressure: optional high-risk detours, time pressure, contested rewards.
- [x] Make safe-zone pressure readable in world and HUD.
- [x] Ensure every 45-60 seconds has a decision, threat, or reward.
- [x] Add map density telemetry.

Code focus:

- `src/game/WorldOpportunities.ts`
- `src/game/RoutePressureEvents.ts`
- `src/game/RouteMiniObjectives.ts`
- `src/game/MapPings.ts`
- `src/game/SafeZone.ts`
- `src/arenas/TilemapArena.ts`

Art needed:

1. Six POI prop plates.

Target paths:

```text
public/assets/inbox/image2/poi-shrine-bargain.webp
public/assets/inbox/image2/poi-wounded-scout.webp
public/assets/inbox/image2/poi-trapped-caravan.webp
public/assets/inbox/image2/poi-cursed-cache.webp
public/assets/inbox/image2/poi-duel-marker.webp
public/assets/inbox/image2/poi-ambush-camp.webp
```

IMAGE2 prompt template:

```text
Create original top-down wuxia survival map prop art for [POI_NAME]. Transparent background, decorative POI plate, gameplay readable, no characters, no monsters, no UI, no labels, no readable text, no logo, no watermark, no hard rectangular border. Keep the center partly walkable and do not create a sealed obstacle ring. 1024x1024.
```

POI details:

- shrine bargain: small ruined roadside shrine, candle bowls, torn prayer ribbons, moonlit stone.
- wounded scout: abandoned courier satchel, broken spear, bloodless cloth bundle, signal lantern.
- trapped caravan: two broken handcarts, scattered crates, clear gaps for walking.
- cursed cache: cracked stone chest, faint green-black mist, talisman scraps.
- duel marker: circular practice ground, sword stakes, red cloth strips, open center.
- ambush camp: low tents, extinguished fire pit, supply sacks, clear approach lanes.

Acceptance:

- Route preview and map pings show opportunity type and cost.
- World art improves orientation but does not block combat readability.
- Map density telemetry confirms fewer empty travel stretches.
- Grass traversal audit, run polish, typecheck, tests, and build pass.

Round 5 outputs:

- `src/game/WorldOpportunities.ts`
- `src/game/RoutePressureEvents.ts`
- `src/game/RouteMiniObjectives.ts`
- `src/game/MapDensityTelemetry.ts`
- `src/game/SafeZone.ts`
- `src/combat/WaveManager.ts`
- `src/scenes/GameScene.ts`
- `src/scenes/UIScene.ts`
- `src/game/__tests__/worldOpportunities.test.ts`
- `src/game/__tests__/routePressureEvents.test.ts`
- `src/game/__tests__/routeMiniObjectives.test.ts`
- `src/game/__tests__/safeZone.test.ts`
- `src/game/__tests__/mapDensityTelemetry.test.ts`
- `scripts/smoke-map-density-round5.mjs`
- `output/map-density-round5/smoke-map-density-round5.json`
- `output/map-density-round5/smoke-map-density-route-choice.png`
- `output/map-density-round5/smoke-map-density-opportunities.png`

Art integration note: Round 5 does not block on IMAGE2 POI prop plates. Current code uses procedural POI/world markers plus existing map art; the listed IMAGE2 POI target paths remain user-owned replacement art paths and are already represented as metadata in the POI event configs.

Target readiness after round: overall 48-53%.

## Round 6 - Enemy Roster Upgrade

Goal: make enemy groups create tactical problems, not just health pools.

Status:

- [x] Group enemies into tactical families: charger, guard, ranged, disruptor, summoner, elite.
- [x] Add at least 6 elite variants with distinctive behavior.
- [x] Add enemy-family telegraphs and UI/debug labels.
- [x] Add encounter composition rules so route nodes feel different.
- [x] Add death/poise-break payoff for elites.

Code focus:

- `src/config/GameConfig.ts`
- `src/combat/EnemyAI.ts`
- `src/entities/Enemy.ts`
- `src/game/EncounterConfig.ts`
- `src/game/NightBossConfig.ts`

Art needed:

1. Elite enemy visual silhouettes, 6 sprites or portraits.

Target paths:

```text
public/assets/inbox/image2/enemy-elite-iron-guard-sheet.png
public/assets/inbox/image2/enemy-elite-red-archer-sheet.png
public/assets/inbox/image2/enemy-elite-shadow-assassin-sheet.png
public/assets/inbox/image2/enemy-elite-bell-cultist-sheet.png
public/assets/inbox/image2/enemy-elite-poison-hermit-sheet.png
public/assets/inbox/image2/enemy-elite-banner-captain-sheet.png
```

IMAGE2 prompt template:

```text
Create an original wuxia top-down enemy spritesheet for [ENEMY]. Transparent background, 8-frame horizontal idle/combat-ready loop, strong silhouette, readable weapon/tool, no text, no logo, no watermark, no grid lines, consistent frame size, not copied from any existing game.
```

Acceptance:

- At least 4 encounter compositions force different player responses.
- Dangerous enemies are readable before they attack.
- Elite deaths produce meaningful combat payoff.
- Enemy config and encounter tests pass.

Round 6 outputs:

- `src/config/GameConfig.ts`
- `src/combat/EnemyAI.ts`
- `src/entities/Enemy.ts`
- `src/combat/CombatResolver.ts`
- `src/game/EncounterConfig.ts`
- `src/game/NightBossConfig.ts`
- `src/combat/WaveManager.ts`
- `src/scenes/GameScene.ts`
- `src/scenes/UIScene.ts`
- `src/vfx/CombatClarity.ts`
- `src/assets/EnemyArt.ts`
- `src/assets/VfxArt.ts`
- `src/config/__tests__/gameconfig.test.ts`
- `src/combat/__tests__/enemyAI.test.ts`
- `src/game/__tests__/encounterConfig.test.ts`
- `src/game/__tests__/nightBossConfig.test.ts`
- `src/vfx/__tests__/combatClarity.test.ts`
- `src/assets/__tests__/enemyArt.test.ts`
- `scripts/smoke-enemy-roster-round6.mjs`
- `output/enemy-roster-round6/smoke-enemy-roster-round6.json`
- `output/enemy-roster-round6/smoke-enemy-roster-route-composition.png`
- `output/enemy-roster-round6/smoke-enemy-roster-elite-matrix.png`

Art integration note: Round 6 does not block on IMAGE2 delivery. The six elite target paths are recorded in config metadata, while runtime uses procedural silhouettes/fallback VFX until the user-provided spritesheets arrive.

Target readiness after round: overall 52-57%.

## Round 7 - Three-Player Netplay Slice

Goal: make the local/server netplay foundation feel like a real cooperative session.

Status:

- [x] Define a three-player vertical-slice room preset.
- [x] Make lobby ready/start flow understandable without debug wording.
- [x] Show teammate role, health, distance, downed/revive state.
- [x] Make shared reward claims and replacement decisions readable.
- [x] Add revive pressure and Nightlord co-op scaling rules.
- [x] Add desync/reconnect reporting that is useful but not intrusive.

Code focus:

- `src/server/localRoomServer.ts`
- `src/game/MultiplayerRoomClient.ts`
- `src/scenes/GameScene.ts`
- `src/scenes/UIScene.ts`
- server-side room/match files under `src/server/`

Art needed:

1. Co-op HUD role badges.

Target paths:

```text
public/assets/inbox/image2/ui-role-badge-damage.png
public/assets/inbox/image2/ui-role-badge-guard.png
public/assets/inbox/image2/ui-role-badge-support.png
public/assets/inbox/image2/ui-role-badge-control.png
```

IMAGE2 prompt:

```text
Create transparent-background wuxia game HUD role badge icons, 256x256 each, painterly but crisp, readable at 32px, no text, no logo, no watermark. Icons: damage blade spark, guard shield/palm ring, support lotus light, control binding silk/ink seal. Consistent style, restrained color, not neon.
```

Acceptance:

- Two or three local clients can join, ready, start, fight, revive, claim rewards, and finish a match.
- Network HUD communicates important state without looking like a debug console.
- `smoke:netplay-room`, multiplayer tests, typecheck, full tests, and build pass.

Target readiness after round: overall 55-60%.

## Round 8 - Commercial Shell

Goal: make the game feel like a product someone can try without a developer explaining it.

Status:

- [x] Replace debug-first start flow with clean play flow.
- [x] Add first-run onboarding for movement, attack, dodge, skill, route choice, and Nightlord objective.
- [x] Add settings panel: volume, screen scale/fullscreen, keybinds, gamepad hints.
- [x] Add save slot/progression screen.
- [x] Add run history and unlock preview.
- [x] Add crash/error fallback message that does not expose raw dev noise.

Code focus:

- `src/scenes/BootScene.ts`
- `src/scenes/UIScene.ts`
- `src/input/InputManager.ts`
- `src/progression/`
- `src/audio/AudioManager.ts`

Art needed:

1. Main menu background.

Target path:

```text
public/assets/inbox/image2/ui-main-menu-background.png
```

IMAGE2 prompt:

```text
Create original wuxia survival action game main menu background, moonlit martial world map table with ink route marks, distant grassland shrine, subtle weapon silhouettes, no characters in focus, no text, no logo, no watermark, 16:9, readable center-left for menu buttons, premium but restrained.
```

2. Progression relic icon set, 8 icons.

Target paths:

```text
public/assets/inbox/image2/relic-icon-old-medicine-gourd.png
public/assets/inbox/image2/relic-icon-tide-lantern.png
public/assets/inbox/image2/relic-icon-broken-sword-tassel.png
public/assets/inbox/image2/relic-icon-iron-buddha-beads.png
public/assets/inbox/image2/relic-icon-moon-shadow-needle-box.png
public/assets/inbox/image2/relic-icon-ghost-market-coin.png
public/assets/inbox/image2/relic-icon-mountain-seal-talisman.png
public/assets/inbox/image2/relic-icon-gu-mother-bell.png
```

IMAGE2 prompt template:

```text
Create a transparent-background wuxia roguelite relic icon for [RELIC]. 512x512, readable at 48px, painterly object icon, subtle glow, no text, no logo, no watermark, no character, consistent premium fantasy style.
```

Acceptance:

- A new player can start, understand basics, finish or fail a run, and see what progressed.
- Debug tools are hidden unless explicit dev mode is enabled.
- Settings and keybind persistence work.
- Typecheck, UI tests, full tests, and build pass.

Target readiness after round: overall 58-63%.

## Round 9 - Content Widening

Goal: widen only after one slice is fun.

Status:

- [x] Bring the second Nightlord to the Round 3 quality bar.
- [x] Bring the third Nightlord to the Round 3 quality bar.
- [x] Add one more biome with distinct route identity.
- [x] Add 2-3 new route event chains.
- [x] Add 10-15 new treasures/relic upgrades only if they create new playstyles.
- [x] Add daily/seeded challenge mode if the core run is stable.

Art needed:

1. Second biome world master.

Target path:

```text
public/assets/inbox/image2/biome-world-master-rain-canal-v2.png
```

IMAGE2 prompt:

```text
Create original top-down wuxia survival map base art for a rainy canal town biome. Walkable stone streets, shallow canals, wet rooftile reflections, old market platforms, no characters, no monsters, no UI, no labels, no text, no logo, no watermark, no hard tile grid, no high horizon perspective. Must be gameplay-readable and not too dark. 4096x4096.
```

2. Rainy canal route key art, user-owned IMAGE2 replacement for the route identity card / future loading plate.

Target path:

```text
public/assets/inbox/image2/biome-rain-canal-town-key-art.png
```

IMAGE2 prompt:

```text
Create original top-down wuxia survival map key art for a rainy canal town biome: wet stone lanes, narrow arched bridges, market awnings, canal shortcuts, readable combat paths, dusk rain reflections, no characters, no UI, no text, no logo, no copied IP, 16:9.
```

Art integration note: Round 9 rainy canal code does not block on IMAGE2 delivery. Current code uses the existing rainy canal map surface plus procedural route beacons/opportunity markers; the listed key-art target remains a user-owned replacement path.

3. BloodMoon phase art, user-owned IMAGE2 replacements for the Round 9 first slice.

Target paths:

```text
public/assets/inbox/image2/nightlord-bloodmoon-phase-card.png
public/assets/inbox/image2/vfx-bloodmoon-cleave-ring-sheet.png
public/assets/inbox/image2/vfx-bloodmoon-heavy-ring-warning-sheet.png
```

IMAGE2 prompts:

```text
Create an original wuxia boss phase transition background for BloodMoon General, red moonlight over a trampled grass battlefield, heavy saber silhouette energy, blood-banner shapes as abstract UI backdrop, no readable text, no logo, no copied IP, cinematic but clean, 16:9, readable center, dark edges.
```

```text
Create a transparent-background 8-frame horizontal spritesheet for a BloodMoon cleave warning in a top-down wuxia action game. Wide red-orange circular saber pressure ring, delayed heavy strike buildup, clear inner/outer safe spacing, no character, no text, no logo, no grid lines, clean alpha.
```

```text
Create a transparent-background 8-frame horizontal spritesheet for a heavy moon ring arena hazard. Red moon ring expands outward, bright rim and dim interior band, readable at gameplay scale, top-down, no character, no text, no logo, no grid lines, clean alpha.
```

Art integration note: Round 9 BloodMoon code does not block on IMAGE2 delivery. Current code uses procedural/fallback red-ring, phase-card, and status-text readability; the listed IMAGE2 targets remain user-owned replacement art paths.

4. EmptyTemple phase art, user-owned IMAGE2 replacements for the Round 9 second slice.

Target paths:

```text
public/assets/inbox/image2/nightlord-emptytemple-phase-card.png
public/assets/inbox/image2/vfx-emptytemple-palm-seal-sheet.png
public/assets/inbox/image2/vfx-emptytemple-qi-anchor-warning-sheet.png
```

IMAGE2 prompts:

```text
Create an original wuxia boss phase transition background for EmptyTemple Abbot, silent ruined temple courtyard, pale gold bell light, scripture-wheel mandala shapes, calm but threatening qi-seal atmosphere, no readable text, no logo, no copied IP, cinematic but clean, 16:9, readable center, dark edges.
```

```text
Create a transparent-background 8-frame horizontal spritesheet for an EmptyTemple palm seal warning in a top-down wuxia action game. Pale gold palm-print seal expands from the ground with thin scripture strokes and bell-ripple arcs, readable at gameplay scale, no character, no text, no logo, no grid lines, clean alpha.
```

```text
Create a transparent-background 8-frame horizontal spritesheet for a qi seal anchor arena hazard. Pale gold mandala anchor ring locks onto the ground, bright rim, scripture cross-lines, subtle cracked-bell sparks as it detonates, top-down readable, no character, no text, no logo, no grid lines, clean alpha.
```

Art integration note: Round 9 EmptyTemple code does not block on IMAGE2 delivery. Current code uses procedural/fallback palm-seal, scripture-wheel, qi-anchor, phase-card, and status-text readability; the listed IMAGE2 targets remain user-owned replacement art paths.

Acceptance:

- New content increases replay variety without lowering clarity.
- At least 3 Nightlords are commercial-slice quality.
- Build variety improves over 5 consecutive runs.
- Run polish, run balance, tests, and build pass.

Target readiness after round: overall 62-68%.

Round 9 partial outputs:

- `package.json`
- `src/game/NightlordConfig.ts`
- `src/game/NightlordMechanics.ts`
- `src/game/NightlordBattlefield.ts`
- `src/game/NightlordTrials.ts`
- `src/game/BiomeRouteIdentity.ts`
- `src/game/RouteEventChains.ts`
- `src/game/DailyChallenge.ts`
- `src/game/EncounterConfig.ts`
- `src/game/NightBossConfig.ts`
- `src/game/RunPresets.ts`
- `src/game/WorldOpportunities.ts`
- `src/game/RoutePressureEvents.ts`
- `src/game/RouteMiniObjectives.ts`
- `src/game/BiomeCollisionShapes.ts`
- `src/combat/WaveManager.ts`
- `src/server/LocalRoomDefaults.ts`
- `src/game/bootstrap.ts`
- `src/scenes/CharacterSelectScene.ts`
- `src/scenes/GameScene.ts`
- `src/scenes/UIScene.ts`
- `src/game/__tests__/nightlordConfig.test.ts`
- `src/game/__tests__/nightlordBattlefield.test.ts`
- `src/game/__tests__/nightlordTrials.test.ts`
- `src/game/__tests__/runRecapLegacy.test.ts`
- `src/game/__tests__/biomeRouteIdentity.test.ts`
- `src/game/__tests__/routeEventChains.test.ts`
- `src/game/__tests__/dailyChallenge.test.ts`
- `src/game/__tests__/biomeCollision.test.ts`
- `src/server/__tests__/localRoomDefaults.test.ts`
- `scripts/smoke-bloodmoon-commercial-slice.mjs`
- `scripts/smoke-emptytemple-commercial-slice.mjs`
- `scripts/smoke-rain-canal-biome-round9.mjs`
- `scripts/smoke-route-event-chains-round9.mjs`
- `scripts/smoke-daily-challenge-round9.mjs`
- `output/bloodmoon-commercial-slice-round9/smoke-bloodmoon-commercial-slice.json`
- `output/bloodmoon-commercial-slice-round9/smoke-bloodmoon-commercial-slice-matrix.png`
- `output/bloodmoon-commercial-slice-round9/smoke-bloodmoon-commercial-p1-iron-vanguard.png`
- `output/bloodmoon-commercial-slice-round9/smoke-bloodmoon-commercial-p2-blood-banner-guard.png`
- `output/bloodmoon-commercial-slice-round9/smoke-bloodmoon-commercial-p3-red-moon-execution.png`
- `output/emptytemple-commercial-slice-round9/smoke-emptytemple-commercial-slice.json`
- `output/emptytemple-commercial-slice-round9/smoke-emptytemple-commercial-slice-matrix.png`
- `output/emptytemple-commercial-slice-round9/smoke-emptytemple-commercial-p1-bell-guard-anchor.png`
- `output/emptytemple-commercial-slice-round9/smoke-emptytemple-commercial-p2-scripture-wheel-seal.png`
- `output/emptytemple-commercial-slice-round9/smoke-emptytemple-commercial-p3-no-self-mandala.png`
- `output/rain-canal-biome-round9/smoke-rain-canal-biome-round9.json`
- `output/rain-canal-biome-round9/smoke-rain-canal-route-choice.png`
- `output/rain-canal-biome-round9/smoke-rain-canal-opportunities.png`
- `output/route-event-chains-round9/smoke-route-event-chains-round9.json`
- `output/route-event-chains-round9/smoke-route-event-chains-route-choice.png`
- `output/route-event-chains-round9/smoke-route-event-chains-opportunity.png`
- `output/daily-challenge-round9/smoke-daily-challenge-round9.json`
- `output/daily-challenge-round9/daily-challenge-main-menu.png`
- `output/daily-challenge-round9/daily-challenge-route-choice.png`
- `output/web-game-bloodmoon-round9/shot-1.png`
- `output/web-game-bloodmoon-round9/state-1.json`
- `output/web-game-emptytemple-round9/shot-1.png`
- `output/web-game-emptytemple-round9/state-1.json`
- `output/web-game-rain-canal-round9/state-2.json`
- `output/web-game-rain-canal-round9-headed/state-1.json`
- `output/web-game-route-event-chains-round9/shot-1.png`
- `output/web-game-route-event-chains-round9/state-1.json`
- `output/web-game-daily-challenge-round9/shot-1.png`
- `output/web-game-daily-challenge-round9/state-1.json`

## Round 10 - Beta Hardening And Release Readiness

Goal: stop adding features and make the game survivable for real players.

Status:

- [x] Define minimum PC/browser/packaging target.
- [x] Add performance budgets: FPS, memory, asset load time, network bandwidth.
- [x] Add soak tests for repeated runs.
- [x] Add save migration tests.
- [x] Add asset missing-file audit for all manifests.
- [x] Add localization pass for visible Chinese text and future English.
- [x] Add legal/IP checklist: original names, original art, no copied terms, no third-party unlicensed assets.
- [x] Add public demo checklist.

Round 10 outputs:

- `src/game/ReleaseReadiness.ts`
- `scripts/copy-release-assets.mjs`
- `scripts/audit-release-readiness.ts`
- `scripts/audit-missing-assets.ts`
- `scripts/smoke-release-soak-round10.mjs`
- `output/release-readiness-round10/release-readiness.md`
- `output/release-readiness-round10/release-readiness.json`
- `output/release-readiness-round10/missing-assets.json`
- `output/release-build-round10/release-build-assets.json`
- `output/release-soak-round10/release-soak-round10.json`
- `output/release-soak-round10/release-soak-normal-menu.png`
- `output/release-soak-round10/release-soak-run-10.png`
- `output/web-game-release-soak-round10/shot-1.png`
- `output/web-game-release-soak-round10/state-1.json`

Art needed:

- Only polish replacements. No large content art unless a blocking visual problem is found.

Acceptance:

- 10 repeated local runs without crash.
- Multiplayer soak passes target thresholds.
- No missing manifest assets.
- No raw debug text in normal mode.
- Release candidate build can be handed to an external tester.

Target readiness after round: overall 65%+ for an indie demo, not a full 3A competitor.

## Round 11 - Demo Packaging / External Tester Readiness

Goal: make the built `dist/` package verifiable and handoff-ready for a small external tester group without expanding gameplay scope.

Status:

- [x] Decide whether the current release package size is acceptable.
- [x] Add smoke coverage that runs against the built `dist/` through `vite preview`, not only the dev server.
- [x] Add an external tester package manifest with dist size, asset counts, known warnings, target browsers, commands, and tester instructions.
- [x] Add an initial third-party / generated / user-owned asset license inventory policy.
- [x] Add screenshot summary reporting for release preview smoke and keep develop-web-game text-state smoke coverage.

Round 11 outputs:

- `src/game/DemoPackageReadiness.ts`
- `src/game/__tests__/demoPackageReadiness.test.ts`
- `scripts/smoke-dist-preview-round11.mjs`
- `scripts/audit-demo-package-round11.ts`
- `output/dist-preview-round11/dist-preview-round11.json`
- `output/dist-preview-round11/dist-preview-main-menu.png`
- `output/dist-preview-round11/dist-preview-combat.png`
- `output/demo-package-round11/demo-package-manifest.json`
- `output/demo-package-round11/demo-package-manifest.md`
- `output/web-game-demo-package-round11/shot-1.png`
- `output/web-game-demo-package-round11/state-1.json`

Art needed:

- None. This round only defines the handoff policy for generated, procedural, dependency, and user-owned IMAGE2 assets.

Acceptance:

- `npm.cmd run build` still produces the lightweight runtime release and remains under the 1200 MB beta budget.
- `npm.cmd run smoke:dist-preview` passes against the built `dist/` package.
- `npm.cmd run audit:demo-package` passes and writes a tester-facing manifest.
- Core checks, release readiness audit, missing asset audit, and visual smoke pass.

Target readiness after round: stronger closed-external-tester readiness; public-web-demo readiness still depends on optional asset-pack trimming and final feedback intake.

## Round 12 - Public Demo Slimming / Feedback Handoff Polish

Goal: reduce the default public-demo `dist/` footprint without deleting user IMAGE2/source assets or breaking the closed-test build flow.

Status:

- [x] Measure release asset footprint and list the largest `dist/assets` directories and files.
- [x] Change the default release copier to include player art and weapon variants from runtime manifests instead of copying source/staging/backups.
- [x] Preserve the full-public escape hatch through `build:full-public`.
- [x] Add a release footprint audit for public-demo package budgets and optional-source leakage.
- [x] Add a feedback intake placeholder and tester report template to the demo package manifest.
- [x] Re-run build, release audits, dist preview smoke, and develop-web-game visual/text smoke.

Round 12 outputs:

- `scripts/copy-release-assets.mjs`
- `scripts/audit-release-footprint-round12.ts`
- `scripts/audit-demo-package-round11.ts`
- `scripts/smoke-dist-preview-round11.mjs`
- `src/game/DemoPackageReadiness.ts`
- `src/game/__tests__/demoPackageReadiness.test.ts`
- `package.json`
- `output/release-build-round12/release-build-assets.json`
- `output/release-footprint-round12/release-footprint.json`
- `output/release-footprint-round12/release-footprint.md`
- `output/dist-preview-round12/dist-preview-round12.json`
- `output/dist-preview-round12/dist-preview-main-menu.png`
- `output/dist-preview-round12/dist-preview-combat.png`
- `output/demo-package-round12/demo-package-manifest.json`
- `output/demo-package-round12/demo-package-manifest.md`
- `output/web-game-public-demo-round12/shot-1.png`
- `output/web-game-public-demo-round12/state-1.json`

Art needed:

- None. User-owned IMAGE2/source/staging assets remain in `public/`; the default release now copies only runtime-manifest assets.

Acceptance:

- Default `npm.cmd run build` produces a smaller `dist/` than Round 11 while keeping runtime manifests valid.
- `npm.cmd run audit:release-footprint` passes and reports largest directories/files.
- `npm.cmd run audit:missing-assets`, `npm.cmd run smoke:dist-preview`, and develop-web-game smoke pass.
- Demo package manifest includes feedback intake placeholder and tester report template.

Target readiness after round: public-web-demo package readiness improves; next savings should target optional/lazy background or enemy animation packs if a sub-400 MB public demo is required.

## Round 13 - Feedback Intake / Public Demo Final Polish / Text-State Cleanup

Goal: make the public demo handoff clearer for testers and remove tester-visible placeholder or mojibake-style copy from the main menu, daily challenge state, error fallback, and map-art text state.

Status:

- [x] Keep the feedback link placeholder because no real feedback form / issue link was provided, but mark the external owner and handoff note clearly in readiness data and the demo package manifest.
- [x] Polish player-facing daily challenge and main-menu copy by replacing exposed `seed` wording with `路线种子`.
- [x] Localize the non-debug error fallback title, message, detail, and actions into Chinese while still hiding raw diagnostics outside explicit debug mode.
- [x] Replace shipped map-art `????` labels and `Near ...` route anchors with readable Chinese labels so `render_game_to_text()` does not expose question-mark landmarks.
- [x] Add focused tests for feedback intake ownership, daily challenge copy, error fallback copy, map-art manifest labels, and nearby route-anchor labels.
- [x] Re-run build, release audits, dist preview smoke, demo-package audit, and develop-web-game visual/text smoke.

Round 13 outputs:

- `src/game/DemoPackageReadiness.ts`
- `src/game/DailyChallenge.ts`
- `src/game/ErrorFallback.ts`
- `src/game/MapEncounterPlacement.ts`
- `src/scenes/CharacterSelectScene.ts`
- `src/assets/__tests__/mapArt.test.ts`
- `src/game/__tests__/dailyChallenge.test.ts`
- `src/game/__tests__/demoPackageReadiness.test.ts`
- `src/game/__tests__/errorFallback.test.ts`
- `src/game/__tests__/mapEncounterPlacement.test.ts`
- `public/assets/maps/night-reign-art/manifest.json`
- `scripts/copy-release-assets.mjs`
- `scripts/audit-release-footprint-round12.ts`
- `scripts/audit-demo-package-round11.ts`
- `scripts/smoke-dist-preview-round11.mjs`
- `output/release-build-round13/release-build-assets.json`
- `output/release-footprint-round13/release-footprint.json`
- `output/release-footprint-round13/release-footprint.md`
- `output/dist-preview-round13/dist-preview-round13.json`
- `output/dist-preview-round13/dist-preview-main-menu.png`
- `output/dist-preview-round13/dist-preview-combat.png`
- `output/demo-package-round13/demo-package-manifest.json`
- `output/demo-package-round13/demo-package-manifest.md`
- `output/web-game-public-demo-round13/shot-1.png`
- `output/web-game-public-demo-round13/state-1.json`

Art needed:

- None. This round only changes tester-facing copy, manifest metadata, release reports, and validation coverage.

Acceptance:

- Demo package manifest keeps `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` but clearly names the external feedback owner and replacement requirement.
- Main menu and daily challenge text use `路线种子` instead of raw `seed`.
- Error fallback is Chinese in non-debug mode and still hides stack/module details.
- `render_game_to_text()` no longer exposes `????` map-art labels or `Near ...` route-anchor labels for the default smoke route.
- Core checks, release audits, dist preview smoke, demo-package audit, and develop-web-game visual/text smoke pass.

Target readiness after round: public demo handoff polish is stronger; remaining public-blocker is still the real external feedback intake URL, plus optional pack splitting only if a sub-400 MB web demo is required.

## Round 15 - Public Demo Sub-400 MB Core Pack

Goal: bring the default public demo `dist/` below 400 MB without deleting or overwriting user-owned IMAGE2/source/staging assets, and keep gameplay/resource-loading behavior stable.

Status:

- [x] Replace random loading-screen reserve PNG usage with lightweight core route dawn WebP backgrounds.
- [x] Copy only active/core background assets in the default release: all time-of-day WebP frames plus seven core level noon PNGs; leave unused reserve backgrounds as optional public assets.
- [x] Rewrite the default dist weapon-variant manifest to include only each playable role's starting weapon integrated sheets: default/sword, female/spear, monk/saber, nun/whisk, tangmen/crossbow, and wudu/bell.
- [x] Keep non-starting weapon variants in `public/` as optional assets and make omitted variants fall back to base character art/procedural weapon pose instead of breaking combat visuals.
- [x] Roll release build, footprint audit, dist-preview smoke, and demo-package audit outputs forward to Round 15.
- [x] Add/update focused coverage for lightweight loading backgrounds and Round 15 package readiness.
- [x] Re-run format, lint, typecheck, full tests, build, release audits, dist preview smoke, demo-package audit, and develop-web-game visual/text smoke.

Round 15 outputs:

- `src/assets/BackgroundArt.ts`
- `src/game/DocumentLoadingOverlay.ts`
- `src/style.css`
- `src/entities/Player.ts`
- `src/game/DemoPackageReadiness.ts`
- `src/assets/__tests__/backgroundArt.test.ts`
- `src/game/__tests__/demoPackageReadiness.test.ts`
- `scripts/copy-release-assets.mjs`
- `scripts/audit-release-footprint-round12.ts`
- `scripts/audit-demo-package-round11.ts`
- `scripts/smoke-dist-preview-round11.mjs`
- `output/release-build-round15/release-build-assets.json`
- `output/release-footprint-round15/release-footprint.json`
- `output/release-footprint-round15/release-footprint.md`
- `output/dist-preview-round15/dist-preview-round15.json`
- `output/dist-preview-round15/dist-preview-main-menu.png`
- `output/dist-preview-round15/dist-preview-combat.png`
- `output/demo-package-round15/demo-package-manifest.json`
- `output/demo-package-round15/demo-package-manifest.md`
- `output/web-game-public-demo-round15/actions.json`
- `output/web-game-public-demo-round15/shot-1.png`
- `output/web-game-public-demo-round15/shot-2.png`
- `output/web-game-public-demo-round15/state-1.json`
- `output/web-game-public-demo-round15/state-2.json`

Art needed:

- None. This round changes only default release packaging and runtime fallback behavior. User IMAGE2/source/staging assets remain in `public/`.

Acceptance:

- Default `npm.cmd run build` produces a `dist/` below 400 MB.
- Default `dist/` does not include unused reserve background PNGs or the full 1728-entry weapon-variant pack.
- The release weapon-variant manifest remains valid and references only copied files.
- `npm.cmd run audit:release-footprint` enforces the sub-400 MB target and optional-pack exclusions.
- Core checks, release audits, dist preview smoke, demo-package audit, and develop-web-game visual/text smoke pass.

Target readiness after round: public-web-demo package size moves from 553.77 MB to 375.85 MB; remaining major size hotspot is enemy animation sheets if a future package needs to be much smaller.

## Round 16 - Dist Preview True Gameplay Smoke Hardening

Goal: make the built `dist/` smoke test prove the public tester flow reaches a real playable combat scene, not just menu, role selection, loadout selection, or the run-staging overlay.

Status:

- [x] Start `npm.cmd run smoke:dist-preview` from the real public menu with no query flags.
- [x] Click through the complete public flow: new expedition, role confirmation, starting loadout confirmation, and starting relic/run-staging confirmation.
- [x] Capture separate screenshots for menu, role selection, loadout selection, run staging, and final gameplay.
- [x] Fail the smoke if the run-staging screenshot and final gameplay screenshot are visually too similar.
- [x] Keep production debug hooks hidden and console/page errors at zero in the built dist preview.
- [x] Roll release build, footprint audit, dist-preview smoke, and demo-package audit outputs forward to Round 16.
- [x] Add focused readiness coverage for the Round 16 smoke-hardened public demo handoff.
- [x] Re-run format, lint, typecheck, full tests, build, release audits, dist preview smoke, demo-package audit, and develop-web-game visual/text smoke.

Round 16 outputs:

- `scripts/smoke-dist-preview-round11.mjs`
- `scripts/copy-release-assets.mjs`
- `scripts/audit-release-footprint-round12.ts`
- `scripts/audit-demo-package-round11.ts`
- `src/game/DemoPackageReadiness.ts`
- `src/game/__tests__/demoPackageReadiness.test.ts`
- `output/release-build-round16/release-build-assets.json`
- `output/release-footprint-round16/release-footprint.json`
- `output/release-footprint-round16/release-footprint.md`
- `output/dist-preview-round16/dist-preview-round16.json`
- `output/dist-preview-round16/dist-preview-main-menu.png`
- `output/dist-preview-round16/dist-preview-character-select.png`
- `output/dist-preview-round16/dist-preview-loadout-select.png`
- `output/dist-preview-round16/dist-preview-run-staging.png`
- `output/dist-preview-round16/dist-preview-combat.png`
- `output/demo-package-round16/demo-package-manifest.json`
- `output/demo-package-round16/demo-package-manifest.md`
- `output/web-game-public-demo-round16/actions.json`
- `output/web-game-public-demo-round16/shot-0.png`
- `output/web-game-public-demo-round16/state-0.json`

Art needed:

- None. This round changes only release validation/reporting and uses existing runtime art.

Acceptance:

- Dist-preview smoke begins on the public menu and reaches a playable gameplay scene.
- Final gameplay screenshot differs from the run-staging overlay by the visual delta guard.
- Demo package manifest points at Round 16 reports and includes the smoke-hardened public demo label.
- Default `dist/` remains below 400 MB and keeps the Round 15 core asset subset.
- Core checks, release audits, dist preview smoke, demo-package audit, and develop-web-game visual/text smoke pass.

Target readiness after round: public demo verification is more trustworthy because the built package now proves the actual tester click path reaches gameplay.

## Round 17 - Tester Handoff Copy Encoding Cleanup

Goal: clean the remaining tester-facing demo package handoff copy so the external package manifest no longer exposes mojibake in feedback ownership, tester instructions, or tester report templates.

Status:

- [x] Keep the feedback intake link as `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` because no real external form or issue link has been provided.
- [x] Replace the demo package feedback owner label, handoff note, tester instructions, tester report template, and pending dist-size decision fallback with readable Chinese.
- [x] Add focused readiness coverage that rejects the old mojibake fragments in tester-facing demo package handoff copy.
- [x] Roll release build, footprint audit, dist-preview smoke, and demo-package audit outputs forward to Round 17.
- [x] Preserve the Round 15 public-demo core asset subset and Round 16 true public-flow dist smoke behavior.
- [x] Re-run npm install, format, lint, typecheck, full tests, build, release audits, dist preview smoke, demo-package audit, and dev visual/text smoke.

Round 17 outputs:

- `scripts/smoke-dist-preview-round11.mjs`
- `scripts/copy-release-assets.mjs`
- `scripts/audit-release-footprint-round12.ts`
- `scripts/audit-demo-package-round11.ts`
- `src/game/DemoPackageReadiness.ts`
- `src/game/__tests__/demoPackageReadiness.test.ts`
- `output/release-build-round17/release-build-assets.json`
- `output/release-footprint-round17/release-footprint.json`
- `output/release-footprint-round17/release-footprint.md`
- `output/dist-preview-round17/dist-preview-round17.json`
- `output/dist-preview-round17/dist-preview-main-menu.png`
- `output/dist-preview-round17/dist-preview-character-select.png`
- `output/dist-preview-round17/dist-preview-loadout-select.png`
- `output/dist-preview-round17/dist-preview-run-staging.png`
- `output/dist-preview-round17/dist-preview-combat.png`
- `output/demo-package-round17/demo-package-manifest.json`
- `output/demo-package-round17/demo-package-manifest.md`
- `output/web-game-public-demo-round17/actions.json`
- `output/web-game-public-demo-round17/shot-0.png`
- `output/web-game-public-demo-round17/state-0.json`

Art needed:

- None. This round changes only release validation/reporting text and uses existing runtime art.

Acceptance:

- Demo package manifest shows readable Chinese for feedback owner, handoff note, tester instructions, and tester report template.
- The focused readiness test rejects the old mojibake fragments in tester-facing handoff copy.
- Demo package manifest points at Round 17 reports.
- Default `dist/` remains below 400 MB and keeps the Round 15 core asset subset.
- Core checks, release audits, dist preview smoke, demo-package audit, and dev visual/text smoke pass.

Target readiness after round: public demo handoff quality improves; packaging and gameplay readiness remain stable while waiting for a real feedback intake link.

## Round 18 - Public Text-State Encoding Guard

Goal: make the dev public-flow smoke prove that the first playable run's tester-facing text state is valid UTF-8 Chinese and does not expose the previously suspected mojibake fragments.

Status:

- [x] Confirmed with Node/UTF-8 parsing that the Round 17 `state-0.json` public text state was readable Chinese; the earlier apparent mojibake was PowerShell display/code-page output, not the JSON file contents.
- [x] Added `npm.cmd run smoke:public-flow-dev` as a repeatable dev smoke for the no-query public flow.
- [x] The dev smoke starts Vite, clicks through new expedition, role confirmation, starting loadout confirmation, and starting relic/run-staging confirmation.
- [x] The dev smoke writes a screenshot, `state-0.json`, and `actions.json`.
- [x] The dev smoke verifies `mode: "combat"`, `routeChoices.active`, 3 route choices, nonblank screenshot stats, no console/page errors, no Round 14 blocked fragments, and no common mojibake markers in first-run public text-state surfaces.
- [x] Roll release build, footprint audit, dist-preview smoke, and demo-package audit outputs forward to Round 18.
- [x] Preserve the Round 15 public-demo core asset subset and Round 16 true public-flow dist smoke behavior.
- [x] Re-run format, lint, typecheck, full tests, build, release audits, dist preview smoke, demo-package audit, and dev visual/text smoke.

Round 18 outputs:

- `package.json`
- `scripts/smoke-public-flow-dev-round18.mjs`
- `scripts/smoke-dist-preview-round11.mjs`
- `scripts/copy-release-assets.mjs`
- `scripts/audit-release-footprint-round12.ts`
- `scripts/audit-demo-package-round11.ts`
- `src/game/DemoPackageReadiness.ts`
- `src/game/__tests__/demoPackageReadiness.test.ts`
- `output/release-build-round18/release-build-assets.json`
- `output/release-footprint-round18/release-footprint.json`
- `output/release-footprint-round18/release-footprint.md`
- `output/dist-preview-round18/dist-preview-round18.json`
- `output/dist-preview-round18/dist-preview-main-menu.png`
- `output/dist-preview-round18/dist-preview-character-select.png`
- `output/dist-preview-round18/dist-preview-loadout-select.png`
- `output/dist-preview-round18/dist-preview-run-staging.png`
- `output/dist-preview-round18/dist-preview-combat.png`
- `output/demo-package-round18/demo-package-manifest.json`
- `output/demo-package-round18/demo-package-manifest.md`
- `output/web-game-public-demo-round18/actions.json`
- `output/web-game-public-demo-round18/shot-0.png`
- `output/web-game-public-demo-round18/state-0.json`

Art needed:

- None. This round changes only validation/reporting and uses existing runtime art.

Acceptance:

- `npm.cmd run smoke:public-flow-dev` reaches playable combat from the no-query public menu.
- The dev smoke verifies the selected first-run public text-state surfaces have no common mojibake markers.
- Demo package manifest points at Round 18 reports.
- Default `dist/` remains below 400 MB and keeps the Round 15 core asset subset.
- Core checks, release audits, dist preview smoke, demo-package audit, and dev visual/text smoke pass.

Target readiness after round: public demo verification is stronger because text-state encoding is now checked automatically instead of relying on terminal rendering.

## Round 19 - Enemy Art Footprint Prep

Goal: prepare the next public-demo size reduction decision by auditing enemy art at a pack/action/kind level, without deleting assets or changing gameplay/resource loading.

Status:

- [x] Rolled release build, release-footprint, dist-preview, and demo-package report outputs forward to Round 19.
- [x] Extended `npm.cmd run audit:release-footprint` with an enemy art footprint section.
- [x] The footprint audit now reports total enemy art size, flat runtime root size, nested pack sizes, action-group sizes, largest enemy kinds, largest files, optional-pack candidates, and unclassified files.
- [x] Classified packed enemy sheets correctly: `enemy_*_attack_sheet.png` -> `attackSheet`, `enemy_*_run_sheet.png` -> `runSheet`, and `enemy_*_directions_sheet.png` -> `directionSheet`.
- [x] Preserved the Round 15 public-demo core asset subset, Round 16 built-dist public-flow smoke, and Round 18 dev text-state smoke.
- [x] Rolled `npm.cmd run smoke:public-flow-dev` output to `output/web-game-public-demo-round19/`.

Round 19 outputs:

- `scripts/audit-release-footprint-round12.ts`
- `scripts/copy-release-assets.mjs`
- `scripts/smoke-dist-preview-round11.mjs`
- `scripts/smoke-public-flow-dev-round18.mjs`
- `scripts/audit-demo-package-round11.ts`
- `src/game/DemoPackageReadiness.ts`
- `src/game/__tests__/demoPackageReadiness.test.ts`
- `output/release-build-round19/release-build-assets.json`
- `output/release-footprint-round19/release-footprint.json`
- `output/release-footprint-round19/release-footprint.md`
- `output/dist-preview-round19/dist-preview-round19.json`
- `output/dist-preview-round19/dist-preview-main-menu.png`
- `output/dist-preview-round19/dist-preview-character-select.png`
- `output/dist-preview-round19/dist-preview-loadout-select.png`
- `output/dist-preview-round19/dist-preview-run-staging.png`
- `output/dist-preview-round19/dist-preview-combat.png`
- `output/demo-package-round19/demo-package-manifest.json`
- `output/demo-package-round19/demo-package-manifest.md`
- `output/web-game-public-demo-round19/actions.json`
- `output/web-game-public-demo-round19/shot-0.png`
- `output/web-game-public-demo-round19/state-0.json`

Art needed:

- None. This round is audit/reporting only and does not remove or rewrite user IMAGE2/source/staging assets.

Acceptance:

- Enemy art footprint shows `dist/assets/characters/enemies` at 218.25 MB / 815 files.
- Optional-pack candidates identify `attack-sheets` 63.28 MB, `run-sheets` 61.16 MB, `sheets` 58.15 MB, flat `run` 16.09 MB, and flat `attack` 15.51 MB.
- Largest enemy kinds are grouped by real kind, led by `emei_renegade` 8.15 MB, `wudang_outcast` 7.87 MB, and `beggar_gang_rogue` 7.83 MB.
- Default `dist/` remains below 400 MB and keeps the Round 15 core asset subset.
- Core checks, release audits, dist preview smoke, demo-package audit, and dev visual/text smoke pass.

Target readiness after round: no gameplay readiness change; packaging decision quality improves because the next enemy optional-pack split now has measured hotspots.

## Round 20 - Enemy Master Sheet Optional Pack

Goal: cut the public-demo package size by excluding enemy source/intermediate master-sheet packs from the default release `dist/`, while keeping all flat runtime enemy action frames that gameplay actually loads.

Status:

- [x] Updated the default release copier to exclude `public/assets/characters/enemies/attack-sheets`, `run-sheets`, and `sheets` from `dist/`.
- [x] Preserved runtime enemy art loading paths such as `/assets/characters/enemies/enemy_<kind>_<direction>.png`, `/enemy_<kind>_run_<direction>.png`, and `/enemy_<kind>_attack_<direction>.png`.
- [x] Added release report fields for enemy optional-pack directories, optional-pack size, excluded size, and release policy.
- [x] Hardened `npm.cmd run audit:release-footprint` so the expected excluded enemy nested packs fail the audit if they leak back into `dist`.
- [x] Rolled release build, release-footprint, dist-preview, demo-package, and dev public-flow smoke outputs forward to Round 20.
- [x] Left user IMAGE2/source/staging assets untouched; no public source assets were deleted or moved.

Round 20 outputs:

- `scripts/copy-release-assets.mjs`
- `scripts/audit-release-footprint-round12.ts`
- `scripts/smoke-dist-preview-round11.mjs`
- `scripts/smoke-public-flow-dev-round18.mjs`
- `scripts/audit-demo-package-round11.ts`
- `src/game/DemoPackageReadiness.ts`
- `src/game/__tests__/demoPackageReadiness.test.ts`
- `output/release-build-round20/release-build-assets.json`
- `output/release-footprint-round20/release-footprint.json`
- `output/release-footprint-round20/release-footprint.md`
- `output/dist-preview-round20/dist-preview-round20.json`
- `output/dist-preview-round20/dist-preview-main-menu.png`
- `output/dist-preview-round20/dist-preview-character-select.png`
- `output/dist-preview-round20/dist-preview-loadout-select.png`
- `output/dist-preview-round20/dist-preview-run-staging.png`
- `output/dist-preview-round20/dist-preview-combat.png`
- `output/demo-package-round20/demo-package-manifest.json`
- `output/demo-package-round20/demo-package-manifest.md`
- `output/web-game-public-demo-round20/actions.json`
- `output/web-game-public-demo-round20/shot-0.png`
- `output/web-game-public-demo-round20/state-0.json`

Art needed:

- None. This round changes release packaging only and does not alter gameplay art manifests or source assets.

Acceptance:

- Default `dist/` is reduced from 375.85 MB / 1681 files to 193.29 MB / 1591 files.
- Release copier reports 1586 copied files / 190.84 MB and enemy art in `dist` at 35.69 MB.
- Enemy optional master-sheet packs excluded from default `dist`: `attack-sheets` 63.27 MB, `run-sheets` 61.16 MB, and `sheets` 58.13 MB.
- Direct filesystem checks confirm `dist/assets/characters/enemies/attack-sheets`, `run-sheets`, and `sheets` are absent.
- `npm.cmd run audit:release-footprint` passes with enemy nested packs empty and Round 11 reduction 622.29 MB.
- Built-dist smoke and dev public-flow smoke both reach playable combat with 0 console errors.

Target readiness after round: public demo distribution is materially stronger because the default external handoff is now about 193 MB while preserving the gameplay-facing enemy action art set.

## Round 21 - Enemy Runtime Lazy-Load Audit

Goal: quantify the remaining flat enemy `run` / `attack` runtime art as future lazy-load candidates, while keeping those gameplay-facing frames in the default release until the loader has an optional-pack manifest, fallback behavior, and missing-pack smoke coverage.

Status:

- [x] Rolled release build, release-footprint, dist-preview, demo-package, and dev public-flow smoke outputs forward to Round 21.
- [x] Added `enemyArt.runtimeLazyLoadFeasibility` to `npm.cmd run audit:release-footprint`.
- [x] The footprint audit now reports lazy-load candidate actions, candidate size, estimated future dist size, idle baseline size, current loading model, blockers before exclusion, required loader work before exclusion, action breakdown, and largest candidate kinds.
- [x] Preserved the Round 20 default release subset: enemy master-sheet packs remain excluded, but flat idle/run/attack runtime enemy frames remain in `dist`.
- [x] Confirmed no nested enemy master-sheet directories leaked back into `dist`.

Round 21 outputs:

- `scripts/copy-release-assets.mjs`
- `scripts/audit-release-footprint-round12.ts`
- `scripts/smoke-dist-preview-round11.mjs`
- `scripts/smoke-public-flow-dev-round18.mjs`
- `scripts/audit-demo-package-round11.ts`
- `src/game/DemoPackageReadiness.ts`
- `src/game/__tests__/demoPackageReadiness.test.ts`
- `output/release-build-round21/release-build-assets.json`
- `output/release-footprint-round21/release-footprint.json`
- `output/release-footprint-round21/release-footprint.md`
- `output/dist-preview-round21/dist-preview-round21.json`
- `output/dist-preview-round21/dist-preview-main-menu.png`
- `output/dist-preview-round21/dist-preview-character-select.png`
- `output/dist-preview-round21/dist-preview-loadout-select.png`
- `output/dist-preview-round21/dist-preview-run-staging.png`
- `output/dist-preview-round21/dist-preview-combat.png`
- `output/demo-package-round21/demo-package-manifest.json`
- `output/demo-package-round21/demo-package-manifest.md`
- `output/web-game-public-demo-round21/actions.json`
- `output/web-game-public-demo-round21/shot-0.png`
- `output/web-game-public-demo-round21/state-0.json`

Art needed:

- None. This round is audit/reporting only and does not alter gameplay art manifests, source assets, or enemy loading behavior.

Acceptance:

- Default `dist/` remains 193.29 MB / 1591 files with 1586 copied release files / 190.84 MB.
- Enemy nested master-sheet packs remain absent from `dist`: `attack-sheets`, `run-sheets`, and `sheets`.
- Runtime lazy-load feasibility reports flat `run` + `attack` as planning-only candidates: 31.60 MB / 480 files.
- The report estimates a possible future default `dist` of 161.69 MB if those candidates are moved later, but lists loader/fallback blockers before any exclusion.
- Idle baseline remains in the default dist: 4.36 MB / 240 files.
- Built-dist smoke and dev public-flow smoke both reach playable combat with 0 console errors.

Target readiness after round: no gameplay readiness change; packaging decision quality improves because the next enemy runtime-art trim now has explicit blocker and implementation requirements before any gameplay-facing asset is removed.

## Round 22 - Enemy Animated-Art Manifest Fallback

Goal: add an enemy animated-art manifest and idle fallback path so future optional-pack work can move flat enemy `run` / `attack` frames out of the default release only after missing-pack behavior is proven safe.

Status:

- [x] Added runtime flag support for `?enemyAnimatedPack=missing` and `?simulateEnemyAnimatedPack=off|missing|none`.
- [x] Added `public/assets/characters/enemies/enemy_animated_manifest.json` and wired BootScene to preload/configure it before enemy animations are created.
- [x] Updated `EnemyArt.loadEnemyAnimatedArt` so `run` / `attack` sheet URLs resolve through the manifest base URL and missing-pack mode skips animated loads while falling back to idle art.
- [x] Exposed `enemyAnimatedArt` runtime state through `render_game_to_text()`.
- [x] Added focused runtime flag, enemy art, and demo package readiness tests.
- [x] Added `npm.cmd run smoke:enemy-animated-fallback` to prove the dev public flow reaches combat when the animated pack is simulated missing.
- [x] Rolled release build, release-footprint, dist-preview, demo-package, and dev public-flow smoke outputs forward to Round 22.
- [x] Preserved flat enemy `run` / `attack` frames in the default `dist`; no user IMAGE2/source/staging assets were deleted or moved.

Round 22 outputs:

- `src/game/RuntimeFlags.ts`
- `src/game/__tests__/runtimeFlags.test.ts`
- `src/assets/EnemyArt.ts`
- `src/assets/__tests__/enemyArt.test.ts`
- `public/assets/characters/enemies/enemy_animated_manifest.json`
- `src/scenes/BootScene.ts`
- `src/scenes/GameScene.ts`
- `scripts/smoke-public-flow-dev-round18.mjs`
- `scripts/copy-release-assets.mjs`
- `scripts/audit-release-footprint-round12.ts`
- `scripts/audit-demo-package-round11.ts`
- `scripts/audit-missing-assets.ts`
- `src/game/DemoPackageReadiness.ts`
- `src/game/__tests__/demoPackageReadiness.test.ts`
- `output/release-build-round22/release-build-assets.json`
- `output/release-footprint-round22/release-footprint.json`
- `output/release-footprint-round22/release-footprint.md`
- `output/dist-preview-round22/dist-preview-round22.json`
- `output/dist-preview-round22/dist-preview-main-menu.png`
- `output/dist-preview-round22/dist-preview-character-select.png`
- `output/dist-preview-round22/dist-preview-loadout-select.png`
- `output/dist-preview-round22/dist-preview-run-staging.png`
- `output/dist-preview-round22/dist-preview-combat.png`
- `output/demo-package-round22/demo-package-manifest.json`
- `output/demo-package-round22/demo-package-manifest.md`
- `output/web-game-public-demo-round22/actions.json`
- `output/web-game-public-demo-round22/shot-0.png`
- `output/web-game-public-demo-round22/state-0.json`
- `output/web-game-enemy-animated-fallback-round22/actions.json`
- `output/web-game-enemy-animated-fallback-round22/shot-0.png`
- `output/web-game-enemy-animated-fallback-round22/state-0.json`

Art needed:

- None. This round adds loader/manifest/fallback support only. Flat runtime enemy idle/run/attack art remains in `dist`, and user IMAGE2/source/staging assets remain untouched.

Acceptance:

- Default `dist/` remains 193.29 MB with 1592 files; release copier reports 1587 copied files / 190.84 MB.
- Enemy art in `dist` remains 35.69 MB and now includes the 1-file animated-art manifest.
- `npm.cmd run audit:missing-assets` passes with 3169 runtime/manifest assets.
- `npm.cmd run audit:release-footprint` reports runtime lazy-load feasibility as `fallback-ready` while still requiring a separate optional pack and built-dist optional-pack smokes before exclusion.
- Built-dist smoke reaches playable combat from the real no-query public menu with 0 console errors.
- Dev public-flow smoke reaches combat with `enemyAnimatedArt.mode: "default"`, 144 queued loads, and 144 created animations.
- Enemy animated fallback smoke reaches combat with `enemyAnimatedArt.mode: "missing"`, 144 skipped loads (`run`: 72, `attack`: 72), 0 queued loads, and 0 created animations.

Target readiness after round: the next enemy runtime-art trim is safer because the loader can now tolerate a missing animated-art pack, but default `dist` still keeps flat run/attack frames until an actual optional pack artifact and built-dist pack-available/missing smokes exist.

## Round 23 - Enemy Animated-Art Optional Pack Split

Goal: move flat enemy `run` / `attack` runtime sheets out of the default release into a separate optional pack, while keeping default dist playable through idle fallback and proving both missing-pack and available-pack behavior against built production assets.

Status:

- [x] Updated the default release copier to exclude flat enemy `run` / `attack` PNGs from `dist/assets/characters/enemies`.
- [x] Emitted `output/enemy-animated-art-pack-round23` with 480 flat enemy run/attack spritesheets plus an available companion `enemy_animated_manifest.json`.
- [x] Rewrote the default dist `enemy_animated_manifest.json` to point at `/enemy-animated-pack/assets/characters/enemies/`, mark `available: false`, and keep `fallbackToIdle: true`.
- [x] Added built-dist optional-pack smokes for missing-pack fallback and available-pack loading.
- [x] Updated release-footprint audit to fail if flat enemy `run` / `attack` files leak back into default `dist`.
- [x] Rolled release build, release-footprint, dist-preview, demo-package, normal dev public-flow, dev fallback, and built-dist optional-pack smoke outputs forward to Round 23.
- [x] Left user IMAGE2/source/staging assets untouched; this round only changes release packaging, manifest output, smoke scripts, and reports.

Round 23 outputs:

- `scripts/copy-release-assets.mjs`
- `scripts/audit-release-footprint-round12.ts`
- `scripts/audit-demo-package-round11.ts`
- `scripts/smoke-dist-preview-round11.mjs`
- `scripts/smoke-public-flow-dev-round18.mjs`
- `scripts/smoke-dist-enemy-animated-pack-round23.mjs`
- `package.json`
- `src/assets/EnemyArt.ts`
- `public/assets/characters/enemies/enemy_animated_manifest.json`
- `src/game/DemoPackageReadiness.ts`
- `src/game/__tests__/demoPackageReadiness.test.ts`
- `output/release-build-round23/release-build-assets.json`
- `output/enemy-animated-art-pack-round23/enemy-animated-art-pack-manifest.json`
- `output/enemy-animated-art-pack-round23/assets/characters/enemies/enemy_animated_manifest.json`
- `output/release-footprint-round23/release-footprint.json`
- `output/release-footprint-round23/release-footprint.md`
- `output/dist-preview-round23/dist-preview-round23.json`
- `output/dist-preview-round23/dist-preview-main-menu.png`
- `output/dist-preview-round23/dist-preview-character-select.png`
- `output/dist-preview-round23/dist-preview-loadout-select.png`
- `output/dist-preview-round23/dist-preview-run-staging.png`
- `output/dist-preview-round23/dist-preview-combat.png`
- `output/dist-enemy-animated-missing-round23/dist-enemy-animated-pack-round23.json`
- `output/dist-enemy-animated-missing-round23/dist-enemy-animated-menu.png`
- `output/dist-enemy-animated-missing-round23/dist-enemy-animated-combat.png`
- `output/dist-enemy-animated-available-round23/dist-enemy-animated-pack-round23.json`
- `output/dist-enemy-animated-available-round23/dist-enemy-animated-menu.png`
- `output/dist-enemy-animated-available-round23/dist-enemy-animated-combat.png`
- `output/demo-package-round23/demo-package-manifest.json`
- `output/demo-package-round23/demo-package-manifest.md`
- `output/web-game-public-demo-round23/actions.json`
- `output/web-game-public-demo-round23/shot-0.png`
- `output/web-game-public-demo-round23/state-0.json`
- `output/web-game-enemy-animated-fallback-round23/actions.json`
- `output/web-game-enemy-animated-fallback-round23/shot-0.png`
- `output/web-game-enemy-animated-fallback-round23/state-0.json`

Art needed:

- None. Existing flat enemy run/attack art is repackaged into the optional pack. Source/public IMAGE2 and staging assets are not deleted or moved.

Acceptance:

- Default `dist/` is reduced from 193.29 MB / 1592 files to 161.73 MB / 1112 files.
- Release copier reports 1107 copied files / 159.28 MB and optional enemy animated pack output at 31.56 MB / 481 files.
- Default `dist/assets/characters/enemies` contains 0 flat `run` PNGs and 0 flat `attack` PNGs; the optional pack contains 240 `run` and 240 `attack` PNGs.
- Enemy art in default `dist` is reduced to 4.14 MB / 246 files: 240 idle files, 5 legacy static files, and 1 fallback manifest.
- `npm.cmd run audit:release-footprint` reports runtime lazy-load feasibility as `optional-pack-split`, with 480 candidate files moved to `output/enemy-animated-art-pack-round23`.
- Built-dist missing-pack smoke reaches combat with 0 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
- Built-dist available-pack smoke reaches combat with 144 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
- Dev public-flow smoke reaches combat with `enemyAnimatedArt.mode: "default"`, 144 queued loads, and 144 created animations.
- Dev enemy animated fallback smoke reaches combat with `enemyAnimatedArt.mode: "missing"`, 144 skipped loads (`run`: 72, `attack`: 72), 0 queued loads, and 0 created animations.
- Full validation passes: format check, lint, typecheck, 92 test files / 731 tests, build, release readiness, missing-assets audit, release-footprint audit, dist-preview smoke, both built-dist optional-pack smokes, both dev public-flow smokes, and demo-package audit.

Target readiness after round: the default public-demo package is materially smaller and remains playable without the optional animation pack; teams that want enemy run/attack animation can deploy `output/enemy-animated-art-pack-round23` plus its available manifest overlay and are covered by a built-dist smoke.

## Completion Gates

A round can be checked off only when:

- [ ] Code implementation is complete.
- [ ] Required art is present or the round explicitly has no art dependency.
- [ ] Art is wired into manifests or loaders.
- [ ] Automated checks pass.
- [ ] Browser visual smoke is completed.
- [ ] This document is updated with a dated log entry.

## Evolution Log

### 2026-05-09

- [x] Created this catch-up plan.
- [x] Round 0 completed. Added `npm.cmd run audit:catchup-baseline`; generated `output/catchup-baseline/catchup-baseline.json` and `output/catchup-baseline/catchup-baseline.md`. Baseline passed 5/5 checks: run polish, run balance, player weapon art, typecheck, and selected tests.
- [x] Verification note: full `npm.cmd test` passed 73 files / 636 tests. Full `npm.cmd run build` was not accepted as a Round 0 gate because `public/` is about 5.18 GB and Vite copies it into `dist`; the attempted build was stopped after it stayed active past the timeout. The partial `dist` output was removed.
- [x] Round 1 completed. Added optional `?preset=verticalSlice` / `?runPreset=verticalSlice` curated expedition for `default` + `sword` + `grass` + `inkBlade`, with main route `mountainStronghold -> medicineShop -> ferryCrossing -> graveField` and three choices at each route step.
- [x] Round 1 route timing guardrail added through `RunTempoEstimate`: the vertical-slice route estimates at about 19.5 minutes, inside the 15-20 minute target. Note: first two route segments are intentionally short, and the final high-risk route is long; this is a tuning note for Round 2/3 feel work.
- [x] Round 1 UI/recap completed. Route choices now expose build-direction preview text, route identity is summarized for recap, and the legacy recap bridge fills route identity, build identity, best highlight, and outcome suggestion fields.
- [x] Round 1 verification passed: `npm.cmd run typecheck`; focused tests for presets, tempo, route preview, recap, encounter config, and EnemyAI; full `npm.cmd test` passed 75 files / 646 tests; `npm.cmd run audit:catchup-baseline` passed 5/5; `npm.cmd run smoke:vertical-slice-route` produced `output/vertical-slice-smoke/vertical-slice-route-choice.png`. Full `npm.cmd run build` remains blocked by the known 5GB `public/` copy behavior from Round 0, not by Round 1 code.
- [x] Round 2 completed. Added combat clarity rules for enemy telegraph categories, hit confirmation tiers, near-miss dodge windows, and weapon-specific normal attack cues; wired them into enemy windups/strikes, player/enemy damage feedback, parry/dodge-adjacent feedback, and six-weapon normal attack VFX/audio mapping.
- [x] Round 2 verification passed: `npm.cmd run typecheck`; focused `CombatClarity`, hitstop, combat juice, and EnemyAI tests; full `npm.cmd test` passed 76 files / 650 tests; `npm.cmd run smoke:combat-readability -- --output-dir output\combat-readability-round2` produced `output/combat-readability-round2/smoke-combat-readability-matrix.png`; `npm.cmd run audit:catchup-baseline` passed 5/5. Full `npm.cmd run build` remains the known non-hard gate because of the 5GB `public/` copy behavior.
- [x] Round 3 completed. Reworked `inkBlade` into a three-phase commercial slice with P1 Ink Step read, P2 clone split, and P3 Thousand Cut lane pressure; each phase now has signature labels, punish windows, route-memory modifiers, arena-pressure labels, failure recap mapping, victory memory, and dedicated dev trial shortcuts.
- [x] Round 3 verification passed: `npm.cmd run lint`; `npm.cmd run format:check`; `npm.cmd run typecheck`; full `npm.cmd test` passed 77 files / 654 tests; `npm.cmd run audit:run-polish` passed; `npm.cmd run audit:run-balance` reported 10 healthy / 0 generous / 2 punishing rows; `npm.cmd run audit:catchup-baseline` passed 5/5; `npm.cmd run smoke:inkblade-commercial-slice -- --output-dir output\inkblade-commercial-slice-round3` produced `output/inkblade-commercial-slice-round3/smoke-inkblade-commercial-slice-matrix.png` and JSON. Full `npm.cmd run build` remains the known non-hard gate because of the 5GB `public/` copy behavior.
- [x] Round 4 completed. Added shared six-character identity data for default, female, monk, nun, tangmen, and wudu; each now owns a sect, starting weapon, fixed three-skill kit, passive/ultimate summary, difficulty, playstyle labels, and build fantasy tags (`burst`, `sustain`, `poison`, `guard`, `mobility`, `ranged`, `control`).
- [x] Round 4 verification passed: `npm.cmd run lint`; `npm.cmd run format:check`; `npm.cmd run typecheck`; full `npm.cmd test` passed 78 files / 658 tests; `npm.cmd run audit:run-polish` passed; `npm.cmd run audit:run-balance` reported 10 healthy / 0 generous / 2 punishing rows; `npm.cmd run audit:catchup-baseline` passed 5/5; `npm.cmd run smoke:character-identity -- --output-dir output\character-identity-round4` verified Tangmen and Wudu identity loadouts and produced JSON plus screenshots. Full `npm.cmd run build` remains the known non-hard gate because of the 5GB `public/` copy behavior.
- [x] Round 5 completed. Added six POI event types with explicit type/cost/art metadata; route previews, active opportunity points, map pings, and HUD text now expose POI bargains, wounded scouts, trapped caravans, cursed caches, duel markers, ambush camps, timed detours, contested rewards, and safe-zone pressure.
- [x] Round 5 map density telemetry added. `MapDensityTelemetry` tracks active signals, decisions, rewards, threats, timed windows, next timer, cadence pass/fail, and empty-stretch risk; HUD and `render_game_to_text()` now expose the telemetry so the 45-60 second decision/threat/reward target can be audited.
- [x] Round 5 verification passed: `npm.cmd run lint`; `npm.cmd run format:check`; `npm.cmd run typecheck`; full `npm.cmd test` passed 79 files / 663 tests; `npm.cmd run audit:grass-map-traversal` passed with one connected walkable component and no islands; `npm.cmd run audit:run-polish` passed; `npm.cmd run audit:run-balance` reported 10 healthy / 0 generous / 2 punishing rows; `npm.cmd run audit:catchup-baseline` passed 5/5; `npm.cmd run smoke:map-density -- --output-dir output\map-density-round5` produced JSON plus route-choice and opportunity screenshots. Full `npm.cmd run build` remains the known non-hard gate because of the 5GB `public/` copy behavior.
- [x] Round 6 completed. Added tactical enemy families (`charger`, `guard`, `ranged`, `disruptor`, `summoner`, `elite`) with shared runtime metadata, family labels, telegraph labels, counterplay labels, route composition previews, and HUD/debug exposure through `render_game_to_text()`.
- [x] Round 6 elite roster completed. Added six elite variants: Iron Guard, Red Archer, Shadow Assassin, Bell Cultist, Poison Hermit, and Banner Captain. They now have distinct behavior hooks: armored damage reduction, longer ranged lanes, stealth strike-retreat, summon bursts, qi/poise drain, and rally aura.
- [x] Round 6 encounter and payoff pass completed. Route nodes now preview composition/counterplay, watch bosses use the new elite variants, and elite death/poise-break events trigger variant-driven burst payoff. IMAGE2 spritesheets remain user-owned replacement art; code currently uses procedural silhouettes and metadata target paths.
- [x] Round 6 verification passed: `npm.cmd run lint`; `npm.cmd run format:check`; `npm.cmd run typecheck`; full `npm.cmd test` passed 79 files / 668 tests; `npm.cmd run audit:grass-map-traversal` passed; `npm.cmd run audit:run-polish` passed with 36 enemy kinds; `npm.cmd run audit:run-balance` reported 10 healthy / 0 generous / 2 punishing rows; `npm.cmd run audit:catchup-baseline` passed 5/5; `npm.cmd run smoke:enemy-roster -- --output-dir output\enemy-roster-round6` produced JSON plus route composition and six-elite matrix screenshots. Full `npm.cmd run build` remains the known non-hard gate because of the 5GB `public/` copy behavior.
- [x] Round 7 checkpoint completed for the three-player netplay first slice. Added `threePlayerSlice` local room preset with 3-player cap, curated vertical-slice route memory, `inkBlade`, co-op revive tuning, and a `ROOM_PRESET=threePlayerSlice` local server path. The lobby now presents a player-facing `组队远征` ready/start flow, hides the room panel after launch, and avoids showing raw network diagnostics while waiting.
- [x] Round 7 teammate HUD basics completed. Multiplayer HUD state now summarizes same-team allies with role badge category, role label, health, distance, alive/downed/spectating state, revive availability/window, downed source, and pending reward labels; `render_game_to_text()` exposes the same data for browser smoke assertions.
- [x] Round 7 checkpoint verification passed: `npm.cmd run lint`; `npm.cmd run format:check`; `npm.cmd run typecheck`; full `npm.cmd test` passed 80 files / 671 tests; `npm.cmd run smoke:netplay-three-player` passed with one browser client plus two WebSocket teammates joining, readying 3/3, starting, and exposing teammate HUD state; `npm.cmd run smoke:netplay-room -- --output-dir output\netplay-room-round7-regression` passed as a regression check. Visual artifacts: `output/netplay-three-player-round7/netplay-three-player-ready.png`, `output/netplay-three-player-round7/netplay-three-player-running.png`, and JSON state files. Full `npm.cmd run build` remains the known non-hard gate because of the 5GB `public/` copy behavior.

- [x] Round 7 revive pressure and Nightlord co-op scaling completed. Authoritative snapshots now expose revive pressure only when there is an actual downed-player decision, the HUD shows ready/urgent rescue distance and window text, the client uses the server revive radius for auto-revive, and a gated debug smoke endpoint can force a teammate down for browser validation. Nightlord co-op scaling now applies start-of-match boss health, poise, and attack-cadence multipliers from actual party size, with HUD/text state exposing the scaling summary.
- [x] Round 7 revive/scaling verification passed: `npm.cmd run lint`; `npm.cmd run format:check`; `npm.cmd run typecheck`; full `npm.cmd test` passed 80 files / 674 tests; `npm.cmd run smoke:netplay-revive-pressure` passed with one browser client plus two WebSocket teammates, a forced downed teammate, visible rescue pressure, auto-revive, and recovery; `npm.cmd run smoke:netplay-three-player` and `npm.cmd run smoke:netplay-room -- --output-dir output\netplay-room-round7-revive-regression` passed as regressions. Visual artifacts inspected: `output/netplay-revive-pressure-round7/netplay-revive-pressure-downed.png`, `output/netplay-revive-pressure-round7/netplay-revive-pressure-revived.png`, `output/netplay-three-player-round7/netplay-three-player-running.png`, and `output/netplay-room-round7-revive-regression/netplay-room-running.png`. Full `npm.cmd run build` remains the known non-hard gate because of the 5GB `public/` copy behavior.
- [x] Round 7 shared reward readability completed. Authoritative `rewardClaimed` events now include reward offer kind/label, option kind/label, replacement requirement, and selected replacement slot; the client exposes a `teamReward` HUD/text snapshot with local and teammate pending choices, replacement decision labels, and a cached recent claim so fast follow-up reward offers do not erase the previous claim readability.
- [x] Round 7 reward readability verification passed: `npm.cmd run lint`; `npm.cmd run format:check`; `npm.cmd run typecheck`; full `npm.cmd test` passed 80 files / 676 tests; `npm.cmd run smoke:netplay-room -- --reward-check --reward-replacement-check --output-dir output\netplay-reward-readability-round7` passed normal reward, full-skill replacement, full-treasure replacement, and treasure conversion checks; `npm.cmd run smoke:netplay-three-player` passed as a regression. Visual artifacts inspected: `output/netplay-reward-readability-round7/netplay-reward-offer.png`, `output/netplay-reward-readability-round7/netplay-reward-after-claim.png`, `output/netplay-reward-readability-round7/netplay-reward-full-skill-replacement.png`, `output/netplay-reward-readability-round7/netplay-reward-full-treasure-conversion-after-claim.png`, plus `output/netplay-three-player-round7/netplay-three-player-ready.png` and `output/netplay-three-player-round7/netplay-three-player-running.png`. Full `npm.cmd run build` remains the known non-hard gate because of the 5GB `public/` copy behavior.
- [x] Round 7 desync/reconnect reporting completed. Multiplayer HUD state now exposes a quiet `networkReport` surface that stays hidden during stable sessions and only appears for useful states: reconnecting, recovered sync, connection error/offline, meaningful prediction correction, or actionable network-quality pressure in actual multiplayer. `render_game_to_text()` exposes the same state, and the debug smoke hook can force an unexpected netplay disconnect without requiring real network failure.
- [x] Round 7 final verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 80 files / 676 tests; `npm.cmd run smoke:netplay-network-report` passed and produced `output/netplay-network-report-round7/netplay-room-running.png`, `output/netplay-network-report-round7/netplay-network-reconnecting.png`, and `output/netplay-network-report-round7/netplay-network-recovered.png`; `npm.cmd run smoke:netplay-three-player` passed as a regression; `npm.cmd run smoke:netplay-room -- --reward-check --reward-replacement-check --output-dir output\netplay-reward-readability-round7-regression` passed sequentially after the earlier parallel smoke port conflict. Full `npm.cmd run build` remains the known non-hard gate because of the 5GB `public/` copy behavior.

2026-05-10

- [x] Round 8 clean play flow completed. The default launch now lands on a player-facing `墨影江湖` shell with Continue, New Expedition, Settings, and Progress entries; character select sits behind New Expedition; debug/dev panels are hidden unless an explicit debug/dev/tools query flag is present. Existing test hooks remain available in dev for smoke coverage.
- [x] Round 8 first-run onboarding completed for movement, attack, dodge, skill, route choice, and Nightlord objective. The HUD shows a compact skippable panel, `render_game_to_text()` exposes onboarding state for automation, onboarding progress persists locally, and future context signals no longer skip visible steps out of order.
- [x] Round 8 commercial shell verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 82 files / 682 tests; `npm.cmd run smoke:commercial-shell` passed and produced `output/commercial-shell-round8/commercial-shell-main-menu.png`, `output/commercial-shell-round8/commercial-shell-character-select.png`, and `output/commercial-shell-round8/commercial-shell-onboarding.png`; `npm.cmd run smoke:vertical-slice-route` passed as a route-flow regression when run with the existing Playwright package path. Full `npm.cmd run build` remains the known non-hard gate because of the 5GB `public/` copy behavior.
- [x] Round 8 settings/progression productization completed. Settings now exposes persisted audio levels, screen-scale/fullscreen status controls, player-facing keybind rows with dash/heavy/guard rebind plus reset, and concrete gamepad mapping hints; `render_game_to_text()` exposes the same settings state for automation.
- [x] Round 8 progress screen productization completed. Progress now shows save slot 1, selected character/current expedition summary, relic/fragments/dust/equipped summary, local run history, clear-rate digest, weekly challenge, and next relic/slot unlock preview; `render_game_to_text()` exposes save slot, relic summary, run history, and unlock preview.
- [x] Round 8 settings/progression verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 82 files / 682 tests; expanded `npm.cmd run smoke:commercial-shell` passed and produced `output/commercial-shell-round8/commercial-shell-settings.png` and `output/commercial-shell-round8/commercial-shell-progress.png` in addition to the existing menu/character/onboarding artifacts; `npm.cmd run smoke:vertical-slice-route` passed as a route-flow regression. Full `npm.cmd run build` remains the known non-hard gate because of the 5GB `public/` copy behavior.
- [x] Round 8 crash/error fallback completed. Startup import failures, BootScene load failures, global page/unhandled errors, and GameScene runtime update failures now route to a player-facing `Expedition Interrupted` fallback with fixed recovery copy and Try Again / Main Menu actions; non-debug state hides raw stack/module details, while explicit debug/dev/tools mode keeps diagnostics available.
- [x] Round 8 final verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 83 files / 685 tests; `npm.cmd run smoke:commercial-shell` passed with fallback coverage for startup/load/runtime plus debug diagnostics; the web-game Playwright client captured `output/web-game-error-fallback-round8/shot-0.png` and `state-0.json`; `npm.cmd run smoke:vertical-slice-route` passed as a route regression after setting the known `PLAYWRIGHT_PACKAGE_JSON` path. Visual artifacts inspected: `output/commercial-shell-round8/commercial-shell-error-startup.png`, `output/commercial-shell-round8/commercial-shell-error-load.png`, `output/commercial-shell-round8/commercial-shell-error-runtime.png`, `output/web-game-error-fallback-round8/shot-0.png`, and `output/vertical-slice-smoke/vertical-slice-route-choice.png`. Full `npm.cmd run build` remains the known non-hard gate because of the 5GB `public/` copy behavior.
- [x] Round 9 BloodMoon commercial slice completed for the second Nightlord quality item. `bloodMoonGeneral` now has three commercial phase designs with signature moves, punish windows, route-memory modifiers, arena-pressure labels, victory memories, and failure recap mapping; the fight also has an active heavy moon ring arena hazard and dedicated BloodMoon P1/P2/P3 training shortcuts.
- [x] Round 9 BloodMoon verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 83 files / 690 tests; `npm.cmd run audit:run-polish` passed; `npm.cmd run audit:run-balance` reported 10 healthy / 0 generous / 2 punishing rows; `npm.cmd run smoke:bloodmoon-commercial-slice -- --output-dir output\bloodmoon-commercial-slice-round9` passed; `npm.cmd run smoke:commercial-shell` and `npm.cmd run smoke:vertical-slice-route` passed as regressions; the web-game Playwright client captured `output/web-game-bloodmoon-round9/shot-1.png` and `state-1.json`. Visual artifacts inspected: `output/bloodmoon-commercial-slice-round9/smoke-bloodmoon-commercial-slice-matrix.png`, `output/bloodmoon-commercial-slice-round9/smoke-bloodmoon-commercial-p3-red-moon-execution.png`, and `output/web-game-bloodmoon-round9/shot-1.png`. Full `npm.cmd run build` remains intentionally skipped as a hard gate because of the known 5.18GB `public/` copy behavior.
- [x] Round 9 EmptyTemple commercial slice completed for the third Nightlord quality item. `emptyTempleAbbot` now has three commercial phase designs: P1 Bell Guard Anchor, P2 Scripture Wheel Seal, and P3 No-Self Mandala; each phase exposes signature move, punish window, route-memory modifier, arena-pressure label, failure recap mapping, and victory memory through `render_game_to_text()`.
- [x] Round 9 EmptyTemple arena pressure and training shortcuts completed. The fight now has an active qi seal anchor hazard that follows player position, drains qi, damages poise, and punishes empty-qi mistakes; Abbot P1/P2/P3 debug trials are available for fast iteration. IMAGE2 target paths/prompts for EmptyTemple phase-card, palm-seal, and qi-anchor warning art were added while the current build keeps procedural/fallback visuals.
- [x] Round 9 EmptyTemple verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 83 files / 695 tests; `npm.cmd run audit:run-polish` passed; `npm.cmd run audit:run-balance` reported 10 healthy / 0 generous / 2 punishing rows; `npm.cmd run smoke:emptytemple-commercial-slice -- --output-dir output\emptytemple-commercial-slice-round9` passed; `npm.cmd run smoke:commercial-shell` and `npm.cmd run smoke:vertical-slice-route` passed as regressions. The web-game Playwright client captured `output/web-game-emptytemple-round9/shot-1.png` and `state-1.json`, with `render_game_to_text()` confirming `emptyTempleAbbot`, P3 `No-Self Mandala`, and `qiSealAnchor`. Visual artifacts inspected: `output/emptytemple-commercial-slice-round9/smoke-emptytemple-commercial-slice-matrix.png`, `output/emptytemple-commercial-slice-round9/smoke-emptytemple-commercial-p3-no-self-mandala.png`, and `output/web-game-emptytemple-round9/shot-1.png`. Full `npm.cmd run build` remains intentionally skipped as a hard gate because of the known 5.18GB `public/` copy behavior.
- [x] Round 9 rainy canal biome route identity completed. Added `rainCanalTown` as a full route node with Canal Bridge Crossfire composition, rainy canal biome identity metadata, route-choice HUD/text-state labels, recap/build-direction integration, canal POI service, `Cut canal bridge` mini-objective, `Canal shortcut` pressure detour, watch-boss support, rainCanal collision shapes, and a dev route query shortcut for smoke (`?routeSeed=4&routeLevel=4`).
- [x] Round 9 rainy canal IMAGE2 handoff recorded. The route identity now points to `public/assets/inbox/image2/biome-rain-canal-town-key-art.png` with a no-UI rainy canal town key-art prompt; the existing `biome-world-master-rain-canal-v2.png` world-master target remains the user-owned large map replacement path. Current runtime uses existing/procedural visuals and does not block on IMAGE2 delivery.
- [x] Round 9 rainy canal verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 84 files / 701 tests; `npm.cmd run audit:run-polish` passed; `npm.cmd run audit:run-balance` reported 10 healthy / 0 generous / 2 punishing rows; `npm.cmd run smoke:rain-canal-biome -- --output-dir output\rain-canal-biome-round9` passed; `npm.cmd run smoke:commercial-shell` and `npm.cmd run smoke:vertical-slice-route` passed as regressions. Visual artifacts inspected: `output/rain-canal-biome-round9/smoke-rain-canal-route-choice.png`, `output/rain-canal-biome-round9/smoke-rain-canal-opportunities.png`, and web-game client text states under `output/web-game-rain-canal-round9/` plus `output/web-game-rain-canal-round9-headed/`. The generic web-game client canvas capture still shows the map ground as black in this WebGL path, but dedicated full-page Playwright smoke verifies the rainy canal ground renders correctly. Full `npm.cmd run build` remains intentionally skipped as a hard gate because of the known 5.18GB `public/` copy behavior.
- [x] Round 9 route event chains completed. Added three cross-node chains: Canal Smuggler (`rainCanalTown -> nightMarket -> ferryCrossing`), Temple Oath (`oldTemple -> graveField`), and Iron Trade (`oreCave -> hundredTrades -> mountainStronghold`). Route-choice HUD/text state now exposes event-chain id, progress, step, preview, risk, and reward labels; active route opportunities add timed `routeEventChain` points with reward effects, ambush costs, map pings, and highlight recording; run route recap text now includes partial or completed chain summaries. No new IMAGE2 dependency was introduced because the current procedural beacon/readability layer carries the feature.
- [x] Round 9 route event chain verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 85 files / 704 tests; `npm.cmd run audit:run-polish` passed; `npm.cmd run audit:run-balance` reported 10 healthy / 0 generous / 2 punishing rows; `npm.cmd run smoke:route-event-chains -- --output-dir output\route-event-chains-round9` passed; `npm.cmd run smoke:commercial-shell` and `npm.cmd run smoke:vertical-slice-route` passed as regressions. The web-game Playwright client passed against `?player=default&routeSeed=59&routeLevel=4`, writing `output/web-game-route-event-chains-round9/shot-1.png` and `state-1.json`; text state confirmed `eventChainId: "canalSmuggler"` for `rainCanalTown`. Visual artifacts inspected: `output/route-event-chains-round9/smoke-route-event-chains-route-choice.png`, `output/route-event-chains-round9/smoke-route-event-chains-opportunity.png`, and `output/web-game-route-event-chains-round9/shot-1.png`. The generic client canvas capture keeps the known rainy-canal black-ground limitation, while the dedicated full-page smoke verifies the map layer. Full `npm.cmd run build` remains intentionally skipped as a hard gate because of the known 5.18GB `public/` copy behavior.
- [x] Round 9 treasure playstyles completed. Added 12 playstyle-bearing run treasures across route-chain rewards, rainy-canal movement, Nightlord counter-builds, and character identity lanes: Smuggler Smoke Ledger, Rain Bridge Hook, Ferry Lantern Pass, Sealed Meridian Slip, Oath Grave Bell, Monk Counter Wraps, Ore Forge Clamp, Bannerbreaker Hook, Hundred Trades Ledger, InkBlade Mirror Shard, BloodMoon War Drum, and EmptyTemple Silent Bell. Each exposes playstyle and route-affinity metadata in HUD/text state; five new pair synergies cover Smoke-Ferry Route, Oath Second Breath, Iron Contract, Blood Bannerbreaker, and Silent Mirror Counter. Route event chain finale/payoff rewards now feed representative new treasures, and fallback icon mapping keeps BootScene stable until IMAGE2 icon art arrives.
- [x] Round 9 treasure playstyle verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 86 files / 710 tests; `npm.cmd run audit:run-polish` passed; `npm.cmd run audit:run-balance` reported 10 healthy / 0 generous / 2 punishing rows; `npm.cmd run smoke:treasure-playstyles -- --output-dir output\treasure-playstyles-round9` passed; `npm.cmd run smoke:commercial-shell` and `npm.cmd run smoke:vertical-slice-route` passed as regressions. The web-game Playwright client passed against `?player=default&routeSeed=3&routeLevel=1`, writing `output/web-game-treasure-playstyles-round9/shot-1.png` and `state-1.json`; text state confirmed Iron Trade route-chain preview. Visual artifacts inspected: `output/treasure-playstyles-round9/smoke-treasure-playstyles-panel.png`, `output/commercial-shell-round8/commercial-shell-main-menu.png`, `output/vertical-slice-smoke/vertical-slice-route-choice.png`, and `output/web-game-treasure-playstyles-round9/shot-1.png`. Full `npm.cmd run build` remains intentionally skipped as a hard gate because of the known 5.18GB `public/` copy behavior.
- [x] Round 9 daily/seeded challenge mode completed. Added `DailyChallenge` challenge generation with stable date seeds, seeded challenge URLs, player-facing labels, modifier/reward previews, route-focus injection, fixed Nightlord selection, shortened/harder night-fog modifiers, local attempt status, run-end attempt recording, commercial-shell `今日挑战` entry, progress-screen challenge status, and HUD/`render_game_to_text()` challenge state. Existing `?routeSeed`, `?routeLevel`, vertical-slice preset, and Nightlord trial debug flows remain intact; explicit `challenge=daily&routeSeed=...` is supported for DEV smoke auto-loadout.
- [x] Round 9 daily/seeded challenge verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 87 files / 715 tests; `npm.cmd run audit:run-polish` passed; `npm.cmd run audit:run-balance` reported 10 healthy / 0 generous / 2 punishing rows; `npm.cmd run smoke:daily-challenge -- --output-dir output\daily-challenge-round9` passed; `npm.cmd run smoke:commercial-shell` and `npm.cmd run smoke:vertical-slice-route` passed as regressions. The web-game Playwright client passed against `?player=default&challenge=daily&challengeDate=2026-05-10&routeSeed=69372`, writing `output/web-game-daily-challenge-round9/shot-1.png` and `state-1.json`; text state confirmed `dailyChallenge.active`, route seed `69372`, modifier `夜雾提前收拢`, Nightlord `inkBlade`, and first route `rainCanalTown`. Visual artifacts inspected: `output/daily-challenge-round9/daily-challenge-main-menu.png`, `output/daily-challenge-round9/daily-challenge-route-choice.png`, `output/web-game-daily-challenge-round9/shot-1.png`, and `output/commercial-shell-round8/commercial-shell-main-menu.png`. Full `npm.cmd run build` remains intentionally skipped as a hard gate because of the known 5.18GB `public/` copy behavior.

- [x] Round 10 release build gate completed. `vite.config.ts` now avoids copying the full 5GB `public/` tree during the default build, `npm.cmd run build` runs Vite then `scripts/copy-release-assets.mjs`, and the copier includes only runtime asset directories plus required map files while leaving a `build:full-public` escape hatch for full-public copies. Verification produced `output/release-build-round10/release-build-assets.json`; release `dist/` is about 815.58 MB instead of the previous multi-GB public copy.
- [x] Round 10 beta hardening completed. Added `ReleaseReadiness` target/budget/checklist data, release-readiness and missing-asset audits, ten-run release soak, save migration coverage for run history / daily challenge attempts / input settings / audio settings / relic compatibility, and normal-mode debug-text checks. The release soak now waits for the loading overlay opacity to reach zero before taking the normal-menu screenshot.
- [x] Round 10 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 90 files / 722 tests; `npm.cmd run build` passed; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3168 runtime/manifest assets; `npm.cmd run smoke:release-soak -- --output-dir output\release-soak-round10` passed with menu 390ms, combat 1441ms, 10 runs, step p95 12.6ms, and 0 console errors; `npm.cmd run smoke:commercial-shell`, `npm.cmd run smoke:vertical-slice-route`, and `npm.cmd run smoke:netplay-three-player` passed as regressions. The web-game Playwright client passed against `?player=default&routeSeed=10100&routeLevel=1`, writing `output/web-game-release-soak-round10/shot-1.png` and `state-1.json`; text state confirmed `mode: "combat"` and active route choices. Visual artifacts inspected: `output/release-soak-round10/release-soak-normal-menu.png`, `output/release-soak-round10/release-soak-run-10.png`, `output/web-game-release-soak-round10/shot-1.png`, and `output/netplay-three-player-round7/netplay-three-player-running.png`.
- [x] Round 11 demo packaging completed. The 815.58 MB `dist/` is accepted for closed external testing because it remains under the 1200 MB beta budget, while optional asset-pack/subset trimming stays on the public-web-demo backlog. Added `DemoPackageReadiness`, `npm.cmd run smoke:dist-preview`, and `npm.cmd run audit:demo-package` to verify the built release package and write a tester-facing manifest.
- [x] Round 11 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 91 files / 724 tests; `npm.cmd run build` passed with 5155 copied runtime files / 813.13 MB and final `dist` 815.58 MB; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3168 runtime/manifest assets; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round11` passed with menu 1491ms, combat 3706ms, screenshot delta 0.5054, production debug hooks hidden, and 0 console errors; `npm.cmd run audit:demo-package` passed with 5160 dist files and 14 npm package license fields. The develop-web-game client passed against `?player=default&routeSeed=10100&routeLevel=1`, writing `output/web-game-demo-package-round11/shot-1.png` and `state-1.json`; text state confirmed `mode: "combat"` and 3 active route choices. Visual artifacts inspected: `output/dist-preview-round11/dist-preview-main-menu.png`, `output/dist-preview-round11/dist-preview-combat.png`, and `output/web-game-demo-package-round11/shot-1.png`.
- [x] Round 12 public demo slimming completed. The default release copier now copies player base art and weapon variants from runtime manifests instead of copying full player source/staging/backup directories, while `build:full-public` remains the full public-tree escape hatch. The new `npm.cmd run audit:release-footprint` writes `output/release-footprint-round12/release-footprint.json` and `.md`, lists largest `dist/assets` directories/files, and checks that optional weapon source/staging directories do not leak into `dist`.
- [x] Round 12 feedback handoff polish completed. `DemoPackageReadiness` and `npm.cmd run audit:demo-package` now include `feedbackIntake.placeholder` plus a tester report template in `output/demo-package-round12/demo-package-manifest.json` and `.md`.
- [x] Round 12 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 91 files / 724 tests; `npm.cmd run build` passed with 3232 copied release files / 551.32 MB and final `dist` 553.77 MB, down 261.81 MB from Round 11; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3168 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round12` passed with menu 1519ms, combat 4015ms, screenshot delta 0.5054, production debug hooks hidden, and 0 console errors; `npm.cmd run audit:demo-package` passed with 3237 dist files and 14 npm package license fields. The develop-web-game client passed against `?player=default&routeSeed=10100&routeLevel=1`, writing `output/web-game-public-demo-round12/shot-1.png` and `state-1.json`; text state confirmed `mode: "combat"` and active route choices. Visual artifacts inspected: `output/dist-preview-round12/dist-preview-main-menu.png`, `output/dist-preview-round12/dist-preview-combat.png`, and `output/web-game-public-demo-round12/shot-1.png`.
- [x] Round 13 feedback intake and copy polish completed. Demo package readiness now keeps the feedback placeholder but names `external` as owner, adds a Chinese owner label / handoff note, and writes Round 13 manifest outputs; daily challenge and main-menu copy now use `路线种子`; non-debug error fallback is localized to Chinese; shipped map-art manifest labels and nearby route anchors no longer expose `????` or `Near ...` through `render_game_to_text()`.
- [x] Round 13 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 91 files / 726 tests; `npm.cmd run build` passed with 3232 copied release files / 551.32 MB and final `dist` 553.77 MB; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3168 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round13` passed with menu 1501ms, combat 4243ms, screenshot delta 0.5051, production debug hooks hidden, and 0 console errors; `npm.cmd run audit:demo-package` passed with 3237 dist files and 14 npm package license fields. The develop-web-game client passed against `?player=default&routeSeed=10100&routeLevel=1`, writing `output/web-game-public-demo-round13/shot-1.png` and `state-1.json`; text state confirmed `mode: "combat"`, Chinese map-art labels such as `茶坡花埂` / `北岭瀑布`, and route anchors such as `靠近 北岭瀑布`. Visual artifacts inspected: `output/dist-preview-round13/dist-preview-main-menu.png`, `output/dist-preview-round13/dist-preview-combat.png`, and `output/web-game-public-demo-round13/shot-1.png`.

- [x] Round 14 public route text-state cleanup completed. Route mini objectives, pressure detours, route event chains, POI services, reward-effect labels, rainy canal identity text, map density summary, encounter composition/counterplay labels, and safe-zone pressure text now use tester-facing Chinese in HUD/map pings/`render_game_to_text()` instead of fragments such as `Route objective`, `Timed chance`, `Iron Trade Chain`, `Reward: random manual upgrade`, `Disruptor pincer`, or `Inside circle`. Added `src/game/__tests__/routePublicCopy.test.ts` to reject those fragments in public route copy.
- [x] Round 14 release/report rollover completed. Default release build, footprint audit, dist-preview smoke, and demo-package audit now write Round 14 output paths: `output/release-build-round14/release-build-assets.json`, `output/release-footprint-round14/release-footprint.json`, `output/release-footprint-round14/release-footprint.md`, `output/dist-preview-round14/dist-preview-round14.json`, and `output/demo-package-round14/demo-package-manifest.json` / `.md`.
- [x] Round 14 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 92 files / 728 tests; `npm.cmd run build` passed with 3232 copied release files / 551.32 MB and final `dist` 553.77 MB; the known Vite reserve-background warning remains accepted; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3168 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round14` passed with menu 1526ms, combat 4105ms, screenshot delta 0.5051, production debug hooks hidden, and 0 console errors; `npm.cmd run audit:demo-package` passed with 3237 dist files and 14 npm package license fields. The develop-web-game client passed against `?player=default&routeSeed=10100&routeLevel=1`, writing `output/web-game-public-demo-round14/shot-1.png` and `state-1.json`; text-state scan found no Round 14 blocked fragments, and inspected state confirmed Chinese labels such as `铁契商路`, `路线目标`, `精英小队`, `远程交叉火力`, `夜市咒圈`, and `圈内`.

- [x] Round 15 public demo core-pack slimming completed. Loading/error fallbacks now use lightweight time-of-day WebP art, the default release copies all time-of-day backgrounds plus only seven core reserve PNGs, and the dist weapon-variant manifest is rewritten from 1728 source entries down to 192 starting-weapon integrated entries while user IMAGE2/source/staging assets remain untouched in `public/`.
- [x] Round 15 release/report outputs completed. `npm.cmd run build` now writes `output/release-build-round15/release-build-assets.json`; footprint, dist-preview, and demo-package audits write `output/release-footprint-round15/`, `output/dist-preview-round15/`, and `output/demo-package-round15/`. The release footprint audit now enforces a 400 MB target plus background/weapon optional-pack exclusions.
- [x] Round 15 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 92 files / 729 tests; `npm.cmd run build` passed with 1676 copied release files / 373.4 MB and final `dist` 375.85 MB; the Vite absolute-url warning now points at the lightweight `cloudMonastery-dawn.webp` fallback and is accepted because the asset is copied and audits pass; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3168 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round15` passed with menu 1548ms, combat 4272ms, screenshot delta 0.5051, production debug hooks hidden, and 0 console errors; `npm.cmd run audit:demo-package` passed with 1681 dist files and 14 npm package license fields. The develop-web-game client passed after explicit menu/start clicks against `?player=default&routeSeed=10100&routeLevel=1`, writing `output/web-game-public-demo-round15/shot-1.png`, `shot-2.png`, `state-1.json`, and `state-2.json`; text state confirmed `mode: "combat"`, `background: "karstRiverbank"`, active route choices, starting weapon `sword`, and no Round 14 blocked fragments.
- [x] Round 16 dist-preview true gameplay smoke hardening completed. `npm.cmd run smoke:dist-preview` now starts from the real public menu with no query flags, clicks through new expedition, role confirmation, starting loadout confirmation, and starting relic/run-staging confirmation, then captures a final playable gameplay screenshot. The smoke writes five screenshots and fails if run staging and final gameplay are visually too similar.
- [x] Round 16 release/report outputs completed. `npm.cmd run build` now writes `output/release-build-round16/release-build-assets.json`; footprint, dist-preview, and demo-package audits write `output/release-footprint-round16/`, `output/dist-preview-round16/`, and `output/demo-package-round16/`. Demo package readiness labels now call the handoff the Round 16 smoke-hardened public demo package.
- [x] Round 16 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 92 files / 729 tests; `npm.cmd run build` passed with 1676 copied release files / 373.4 MB and final `dist` 375.85 MB; the accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3168 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed with `dist` 375.85 MB and Round 11 reduction 439.73 MB; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round16` passed with menu 1770ms, character select 764ms, loadout select 3483ms, run staging 1663ms, combat 2077ms, run-staging-to-combat delta 0.3515, production debug hooks hidden, and 0 console errors; `npm.cmd run audit:demo-package` passed with 1681 dist files and 14 npm package license fields. The develop-web-game client passed from the no-query public menu flow, writing `output/web-game-public-demo-round16/shot-0.png` and `state-0.json`; parsed text state confirmed `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, and no Round 14 blocked fragments.
- [x] Round 17 tester handoff copy encoding cleanup completed. `DemoPackageReadiness` now keeps the feedback placeholder because no real link was provided, but the owner label, handoff note, tester instructions, tester report template, and pending dist-size fallback are readable Chinese instead of mojibake. The focused readiness test rejects the old garbled fragments in this tester-facing handoff copy.
- [x] Round 17 release/report outputs completed. `npm.cmd run build` now writes `output/release-build-round17/release-build-assets.json`; footprint, dist-preview, and demo-package audits write `output/release-footprint-round17/`, `output/dist-preview-round17/`, and `output/demo-package-round17/`. The default release asset subset and true public-flow smoke behavior remain unchanged.
- [x] Round 17 verification passed: `npm.cmd ci` completed with 143 packages and 0 vulnerabilities; `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 92 files / 729 tests; `npm.cmd run build` passed with 1676 copied release files / 373.4 MB and final `dist` 375.85 MB; the accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3168 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed with `dist` 375.85 MB and Round 11 reduction 439.73 MB; `npm.cmd run smoke:dist-preview` passed with menu 1396ms, character select 754ms, loadout select 1855ms, run staging 1670ms, combat 2104ms, run-staging-to-combat delta 0.3539, production debug hooks hidden, and 0 console errors; `npm.cmd run audit:demo-package` passed with 1681 dist files and 14 npm package license fields. The dev public-flow smoke wrote `output/web-game-public-demo-round17/shot-0.png`, `actions.json`, and `state-0.json`; parsed text state confirmed `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, selected weapon `bell`, no Round 14 blocked fragments, and screenshot stats `nonDarkRatio: 0.3252` / `maxChannelRange: 253`.
- [x] Round 18 public text-state encoding guard completed. Added `npm.cmd run smoke:public-flow-dev`, backed by `scripts/smoke-public-flow-dev-round18.mjs`, so the no-query dev public flow now saves screenshot/state/report artifacts and checks first-run public text-state surfaces for common mojibake markers. The round also confirmed the Round 17 JSON state was valid UTF-8 Chinese and that the earlier mojibake appearance came from terminal rendering.
- [x] Round 18 release/report outputs completed. `npm.cmd run build` now writes `output/release-build-round18/release-build-assets.json`; footprint, dist-preview, and demo-package audits write `output/release-footprint-round18/`, `output/dist-preview-round18/`, and `output/demo-package-round18/`. Demo package readiness labels now call the handoff the Round 18 public text-state guard package.
- [x] Round 18 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 92 files / 729 tests; `npm.cmd run build` passed with 1676 copied release files / 373.4 MB and final `dist` 375.85 MB; the accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3168 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed with `dist` 375.85 MB and Round 11 reduction 439.73 MB; `npm.cmd run smoke:dist-preview` passed with menu 1239ms, character select 740ms, loadout select 1709ms, run staging 1712ms, combat 2113ms, run-staging-to-combat delta 0.3535, production debug hooks hidden, and 0 console errors; `npm.cmd run audit:demo-package` passed with 1681 dist files and 14 npm package license fields; `npm.cmd run smoke:public-flow-dev` passed with `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, selected weapon `bell`, no Round 14 blocked fragments, no public text-state encoding issues, and screenshot stats `nonDarkRatio: 0.3247` / `maxChannelRange: 253`.
- [x] Round 19 enemy art footprint prep completed. The release footprint audit now classifies enemy art by nested pack, action sheet, flat directional action, kind, and largest file, while preserving gameplay and the Round 15 core release subset. Packed sheet names now map back to real enemy kinds instead of appearing as synthetic kinds such as `salt_pole_fighter_run_sheet`.
- [x] Round 19 release/report outputs completed. `npm.cmd run build` now writes `output/release-build-round19/release-build-assets.json`; footprint, dist-preview, demo-package, and dev public-flow smoke outputs write `output/release-footprint-round19/`, `output/dist-preview-round19/`, `output/demo-package-round19/`, and `output/web-game-public-demo-round19/`.
- [x] Round 19 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; full `npm.cmd test` passed 92 files / 729 tests; `npm.cmd run build` passed with 1676 copied release files / 373.4 MB and final `dist` 375.85 MB; the accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3168 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed with enemy art at 218.25 MB / 815 files; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round19` passed with menu 1222ms, character select 732ms, loadout select 1729ms, run staging 1734ms, combat 2097ms, run-staging-to-combat delta 0.3516, production debug hooks hidden, and 0 console errors; `npm.cmd run audit:demo-package` passed with 1681 dist files and 14 npm package license fields; `npm.cmd run smoke:public-flow-dev` passed with `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, selected weapon `bell`, no Round 14 blocked fragments, no public text-state encoding issues, and screenshot stats `nonDarkRatio: 0.3254` / `maxChannelRange: 253`.
- [x] Round 20 enemy master-sheet optional pack completed. The default release copier now excludes enemy nested master-sheet directories `attack-sheets`, `run-sheets`, and `sheets`, while preserving flat runtime idle/run/attack enemy frames used by gameplay. No public source assets were deleted or moved.
- [x] Round 20 release/report outputs completed. `npm.cmd run build` now writes `output/release-build-round20/release-build-assets.json`; footprint, dist-preview, demo-package, and dev public-flow smoke outputs write `output/release-footprint-round20/`, `output/dist-preview-round20/`, `output/demo-package-round20/`, and `output/web-game-public-demo-round20/`.
- [x] Round 20 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; focused demo/enemy art tests passed 2 files / 6 tests; full `npm.cmd test` passed 92 files / 729 tests; `npm.cmd run build` passed with 1586 copied release files / 190.84 MB and final `dist` 193.29 MB; the accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3168 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed with enemy art reduced to 35.69 MB and no nested packs in `dist`; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round20` passed with menu 1252ms, character select 748ms, loadout select 1838ms, run staging 1751ms, combat 2149ms, run-staging-to-combat delta 0.3516, production debug hooks hidden, and 0 console errors; `npm.cmd run audit:demo-package` passed with 1591 dist files and 14 npm package license fields; `npm.cmd run smoke:public-flow-dev` passed with `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, selected weapon `bell`, no Round 14 blocked fragments, no public text-state encoding issues, and screenshot stats `nonDarkRatio: 0.3231` / `maxChannelRange: 253`.
- [x] Round 21 enemy runtime lazy-load audit completed. The release footprint audit now reports flat enemy `run` and `attack` runtime frames as planning-only lazy-load candidates, including current loading model, blockers, required loader/fallback work, action breakdown, and largest candidate kinds. Gameplay loading remains unchanged.
- [x] Round 21 release/report outputs completed. `npm.cmd run build` now writes `output/release-build-round21/release-build-assets.json`; footprint, dist-preview, demo-package, and dev public-flow smoke outputs write `output/release-footprint-round21/`, `output/dist-preview-round21/`, `output/demo-package-round21/`, and `output/web-game-public-demo-round21/`.
- [x] Round 21 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; focused demo/enemy art tests passed 2 files / 6 tests; full `npm.cmd test` passed 92 files / 729 tests; `npm.cmd run build` passed with 1586 copied release files / 190.84 MB and final `dist` 193.29 MB; the accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3168 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed with lazy-load candidates at 31.60 MB / 480 files and estimated future dist 161.69 MB if moved later; direct filesystem checks confirmed enemy nested master-sheet directories remain absent; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round21` passed with menu 1228ms, character select 735ms, loadout select 1693ms, run staging 1713ms, combat 2160ms, run-staging-to-combat delta 0.3537, production debug hooks hidden, and 0 console errors; `npm.cmd run audit:demo-package` passed with 1591 dist files and 14 npm package license fields; `npm.cmd run smoke:public-flow-dev` passed with `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, selected weapon `bell`, no Round 14 blocked fragments, no public text-state encoding issues, and screenshot stats `nonDarkRatio: 0.3255` / `maxChannelRange: 253`.
- [x] Round 22 enemy animated-art manifest fallback completed. Added `enemy_animated_manifest.json`, runtime missing-pack flags, manifest-based run/attack URL resolution, idle fallback behavior, and `render_game_to_text()` exposure for `enemyAnimatedArt`.
- [x] Round 22 release/report outputs completed. `npm.cmd run build` now writes `output/release-build-round22/release-build-assets.json`; footprint, dist-preview, demo-package, normal dev public-flow, and enemy animated fallback smoke outputs write `output/release-footprint-round22/`, `output/dist-preview-round22/`, `output/demo-package-round22/`, `output/web-game-public-demo-round22/`, and `output/web-game-enemy-animated-fallback-round22/`.
- [x] Round 22 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; focused runtime/demo/enemy art tests passed 3 files / 11 tests; full `npm.cmd test` passed 92 files / 731 tests; `npm.cmd run build` passed with 1587 copied release files / 190.84 MB and final `dist` is 193.29 MB / 1592 files; the accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3169 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed with `fallback-ready` enemy runtime lazy-load feasibility; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round22` passed with menu 1219ms, character select 736ms, loadout select 1801ms, run staging 1744ms, combat 2107ms, run-staging-to-combat delta 0.3537, production debug hooks hidden, and 0 console errors; `npm.cmd run audit:demo-package` passed with 1592 dist files and 14 npm package license fields; `npm.cmd run smoke:public-flow-dev` passed with default enemy animated art queued/created; `npm.cmd run smoke:enemy-animated-fallback` passed with 144 skipped animated loads and playable combat.
- [x] Round 23 enemy animated-art optional pack split completed. The default release now excludes flat enemy `run` / `attack` PNGs, writes a fallback-only dist `enemy_animated_manifest.json`, and emits `output/enemy-animated-art-pack-round23` with 480 run/attack spritesheets plus an available companion manifest.
- [x] Round 23 release/report outputs completed. `npm.cmd run build` now writes `output/release-build-round23/release-build-assets.json`; footprint, dist-preview, demo-package, dev public-flow, dev fallback, and built-dist pack smokes write `output/release-footprint-round23/`, `output/dist-preview-round23/`, `output/demo-package-round23/`, `output/web-game-public-demo-round23/`, `output/web-game-enemy-animated-fallback-round23/`, `output/dist-enemy-animated-missing-round23/`, and `output/dist-enemy-animated-available-round23/`.
- [x] Round 23 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; focused runtime/demo/enemy art tests passed 3 files / 11 tests; full `npm.cmd test` passed 92 files / 731 tests; `npm.cmd run build` passed with 1107 copied release files / 159.28 MB and final `dist` is 161.73 MB / 1112 files; the accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3169 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed with `optional-pack-split` enemy runtime-art status and 0 flat run/attack files in default dist; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round23` passed with menu 1272ms, character select 745ms, loadout select 1863ms, run staging 1710ms, combat 2042ms, run-staging-to-combat delta 0.3546, production debug hooks hidden, and 0 console errors; built-dist missing-pack smoke passed with 0 optional-pack PNG responses and 0 console errors; built-dist available-pack smoke passed with 144 optional-pack PNG responses and 0 console errors; `npm.cmd run audit:demo-package` passed with 1112 dist files and 14 npm package license fields; `npm.cmd run smoke:public-flow-dev` passed with 144 queued/created enemy animated loads; `npm.cmd run smoke:enemy-animated-fallback` passed with 144 skipped animated loads and playable combat.
- [x] Round 24 beta background-time optional pack split completed. The default release now keeps only the seven beta background time directories (`ancientTombCavern`, `cloudMonastery`, `desertBorderPass`, `karstRiverbank`, `poisonMiasmaSwamp`, `rainyCanalTown`, `snowMoonLake`) plus the seven core reserve PNGs, while moving 20 non-public time directories / 80 WebP files into `output/background-time-optional-pack-round24`. User IMAGE2/source/staging assets were not deleted or moved.
- [x] Round 24 release/report outputs completed. `npm.cmd run build` now writes `output/release-build-round24/release-build-assets.json`; footprint, dist-preview, demo-package, dev public-flow, dev fallback, and built-dist pack smokes write `output/release-footprint-round24/`, `output/dist-preview-round24/`, `output/demo-package-round24/`, `output/web-game-public-demo-round24/`, `output/web-game-enemy-animated-fallback-round24/`, `output/dist-enemy-animated-missing-round24/`, and `output/dist-enemy-animated-available-round24/`. The release footprint audit now fails if non-public background time directories leak into default `dist` or if the background optional pack manifest is missing.
- [x] Round 24 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; focused runtime/demo/enemy art tests passed 3 files / 11 tests; full `npm.cmd test` passed 92 files / 731 tests; `npm.cmd run build` passed with 1027 copied release files / 130.55 MB and final `dist` is 133 MB / 1032 files; the accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3169 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed with default background time art at 29 files / 12.83 MB, 0 missing or unexpected beta time directories, background optional pack at 28.74 MB / 80 files, and enemy optional pack at 31.56 MB / 481 files; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round24` passed with menu 1216ms, character select 742ms, loadout select 1677ms, run staging 1701ms, combat 1991ms, run-staging-to-combat delta 0.3518, production debug hooks hidden, and 0 console errors; built-dist missing-pack smoke passed with 0 optional-pack PNG responses / 0 default run-attack responses; built-dist available-pack smoke passed with 128 optional-pack PNG responses / 0 default run-attack responses; `npm.cmd run smoke:public-flow-dev` passed with `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, and 112 queued/created enemy animated loads; `npm.cmd run smoke:enemy-animated-fallback` passed with 112 skipped animated loads and playable combat; `npm.cmd run audit:demo-package` passed with 1032 dist files and 14 npm package license fields.
- [x] Round 25 lightweight background-noon optional pack split completed. `noon` background frames now alias the matching lightweight `dawn.webp` texture, startup background preload only needs the dawn WebP key, and the default release no longer copies `dist/assets/backgrounds/reserve` or the top-level `wuxia-bamboo-arena-bg.png`. Legacy noon PNG backgrounds are emitted to `output/background-noon-optional-pack-round25` instead of being deleted from `public/`.
- [x] Round 25 release/report outputs completed. `npm.cmd run build` now writes `output/release-build-round25/release-build-assets.json`; footprint, dist-preview, demo-package, dev public-flow, dev fallback, and built-dist pack smokes write `output/release-footprint-round25/`, `output/dist-preview-round25/`, `output/demo-package-round25/`, `output/web-game-public-demo-round25/`, `output/web-game-enemy-animated-fallback-round25/`, `output/dist-enemy-animated-missing-round25/`, and `output/dist-enemy-animated-available-round25/`. The release footprint audit now fails if legacy root/reserve background PNGs leak into default `dist`, if required beta time directories are missing, or if either background optional-pack manifest is absent.
- [x] Round 25 verification passed: `npm.cmd run format:check`; `npm.cmd run lint`; `npm.cmd run typecheck`; focused background/runtime/demo/enemy art tests passed 4 files / 17 tests; full `npm.cmd test` passed 92 files / 731 tests; `npm.cmd run build` passed with 1019 copied release files / 108.15 MB and final `dist` is 110.6 MB / 1024 files; the accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3169 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed with background default art at 29 files / 12.83 MB, 0 root PNGs, 0 reserve files, background time optional pack at 28.74 MB / 80 files, background noon optional pack at 80.21 MB / 27 PNGs, and enemy optional pack at 31.56 MB / 481 files; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round25` passed with menu 1189ms, character select 742ms, loadout select 1790ms, run staging 1694ms, combat 1989ms, run-staging-to-combat delta 0.3535, production debug hooks hidden, and 0 console errors; built-dist missing-pack smoke passed with 0 optional-pack PNG responses / 0 default run-attack responses; built-dist available-pack smoke passed with 128 optional-pack PNG responses / 0 default run-attack responses; `npm.cmd run smoke:public-flow-dev` passed with `mode: "combat"`, `background: "karstRiverbank"`, `timeOfDay: "noon"`, active route choices count 3, and 80 queued/created enemy animated loads; `npm.cmd run smoke:enemy-animated-fallback` passed with 80 skipped animated loads and playable combat; `npm.cmd run audit:demo-package` passed with 1024 dist files and 14 npm package license fields.
- [x] Round 26 player-art footprint planning audit completed. The release footprint audit now reports `dist/assets/characters/player` as a planning-only split candidate without moving or deleting player art: 40.97 MB / 487 files total, 40.1 MB / 474 candidate spritesheets, and 0.82 MB / 13 manifest+preview files that should stay in default dist until selected-role lazy loading exists.
- [x] Round 26 release/report outputs completed. `npm.cmd run build` now writes `output/release-build-round26/release-build-assets.json`; footprint, dist-preview, demo-package, dev public-flow, dev fallback, and built-dist pack smokes write `output/release-footprint-round26/`, `output/dist-preview-round26/`, `output/demo-package-round26/`, `output/web-game-public-demo-round26/`, `output/web-game-enemy-animated-fallback-round26/`, `output/dist-enemy-animated-missing-round26/`, and `output/dist-enemy-animated-available-round26/`. Demo package readiness labels now identify the handoff as the Round 26 player-art footprint planning package.
- [x] Round 26 verification passed: `npm.cmd ci` was attempted twice but hung in this Windows environment and was stopped; the partially damaged dependency tree was repaired from npm cache for `sharp`, `phaser`, Rollup's Windows native package, and `.bin` shims before validation. `npm.cmd run format:check`, `npm.cmd run lint`, and `npm.cmd run typecheck` passed; focused background/enemy/player/runtime/demo tests passed 5 files / 28 tests; full `npm.cmd test` passed 92 files / 731 tests; `npm.cmd run build` passed with 1019 copied release files / 108.15 MB and final `dist` is 110.6 MB / 1024 files; the accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains; `npm.cmd run audit:release-readiness` passed; `npm.cmd run audit:missing-assets` passed with 3169 runtime/manifest assets; `npm.cmd run audit:release-footprint` passed with player art planning-only status, background default art at 12.83 MB / 29 files, background time optional pack at 28.74 MB / 80 files, background noon optional pack at 80.21 MB / 27 PNGs, and enemy optional pack at 31.56 MB / 481 files; `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round26` passed with menu 1220ms, character select 746ms, loadout select 1771ms, run staging 1714ms, combat 1981ms, run-staging-to-combat delta 0.3538, production debug hooks hidden, and 0 console errors; built-dist missing-pack smoke passed with 0 optional-pack PNG responses / 0 default run-attack responses; built-dist available-pack smoke passed with 144 optional-pack PNG responses / 0 default run-attack responses; `npm.cmd run smoke:public-flow-dev` passed with `mode: "combat"`, `background: "karstRiverbank"`, `timeOfDay: "noon"`, active route choices count 3, weapon `bell`, and 128 queued/created enemy animated loads; `npm.cmd run smoke:enemy-animated-fallback` passed with 144 skipped loads (`run`: 72, `attack`: 72), 0 queued loads, and playable combat; `npm.cmd run audit:demo-package` passed with 1024 dist files and 14 npm package license fields.

## Round 27 - Player Art Optional Pack Fallback Split

Status:

- [x] Add `player_art_runtime_manifest.json`, selected-role base/weapon-variant URL resolution, and missing-pack procedural fallback.
- [x] Expose `render_game_to_text().playerArt` runtime counters for queued, skipped, and created player-art loads.
- [x] Move player gameplay spritesheets out of default `dist` into `output/player-art-pack-round27` while keeping role previews and manifests in default `dist`.
- [x] Add built-dist player-art missing/available smokes that enter combat for default and female roles, verify screenshot delta, and check optional/default gameplay PNG requests.
- [x] Preserve existing dist-preview, enemy optional-pack, dev public-flow, and fallback smoke coverage.

Round 27 outputs:

- `public/assets/characters/player/player_art_runtime_manifest.json`
- `output/player-art-pack-round27/player-art-pack-manifest.json`
- `output/release-build-round27/release-build-assets.json`
- `output/release-footprint-round27/release-footprint.json`
- `output/demo-package-round27/demo-package-manifest.json`
- `output/dist-preview-round27/dist-preview-round27.json`
- `output/dist-player-art-missing-round27/dist-player-art-pack-round27.json`
- `output/dist-player-art-available-round27/dist-player-art-pack-round27.json`
- `output/web-game-public-demo-round27/state-0.json`
- `output/web-game-enemy-animated-fallback-round27/state-0.json`
- `output/web-game-player-art-fallback-round27/state-0.json`

Release footprint result:

- Default `dist`: 70.44 MB / 551 files.
- Copied release files: 546 / 67.98 MB.
- Player art in default `dist`: 0.8 MB / 14 files, all manifests/previews.
- Player-art optional pack: 40.86 MB / 481 asset files, including 288 base role spritesheets, 192 public starting-weapon integrated spritesheets, and an available runtime manifest.
- Default `dist` player gameplay spritesheet leaks: 0.
- Round 11 reduction: 745.14 MB.

Final validation:

- `npm.cmd run format:check` passes.
- `npm.cmd run lint` passes.
- `npm.cmd run typecheck` passes.
- Focused player/runtime/demo/enemy tests pass: 4 files / 24 tests.
- Full `npm.cmd test` passes: 92 files / 733 tests.
- `npm.cmd run build` passes; final `dist` is 70.44 MB / 551 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
- `npm.cmd run audit:release-readiness` passes.
- `npm.cmd run audit:missing-assets` passes: 3171 runtime/manifest assets exist.
- `npm.cmd run audit:release-footprint` passes with player-art `optional-pack-split`, 0 player gameplay spritesheet leaks in default `dist`, and player optional pack present.
- `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round27` passes with menu 1284ms, character select 741ms, loadout select 1639ms, run staging 1735ms, combat 2010ms, screenshot delta 0.2521, production debug hooks hidden, and 0 console errors.
- `npm.cmd run smoke:dist-enemy-animated-missing` passes with 0 optional-pack PNG responses.
- `npm.cmd run smoke:dist-enemy-animated-available` passes with 112 optional-pack PNG responses.
- `npm.cmd run smoke:dist-player-art-missing` passes for default+female with 0 optional-pack PNG responses and 0 default gameplay PNG responses.
- `npm.cmd run smoke:dist-player-art-available` passes for default+female with 128 optional-pack PNG responses and 0 default gameplay PNG responses.
- `npm.cmd run smoke:public-flow-dev`, `npm.cmd run smoke:enemy-animated-fallback`, and `npm.cmd run smoke:player-art-fallback` pass.
- `npm.cmd run audit:demo-package` passes: 70.44 MB / 551 files / 14 npm package license fields.

Visual/text artifacts inspected:

- `output/dist-preview-round27/dist-preview-combat.png`
- `output/dist-player-art-missing-round27/dist-player-art-missing-default.png`
- `output/dist-player-art-available-round27/dist-player-art-available-female.png`
- `output/web-game-public-demo-round27/shot-0.png`
- `output/web-game-player-art-fallback-round27/shot-0.png`
- `output/web-game-public-demo-round27/state-0.json`
- `output/web-game-enemy-animated-fallback-round27/state-0.json`
- `output/web-game-player-art-fallback-round27/state-0.json`

Text-state confirmation:

- Normal dev flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, weapon `bell`, `playerArt.mode: "default"`, 48 queued/created base player animations, 64 queued/created weapon-variant animations, and 128 queued/created enemy animated loads.
- Dev enemy fallback reaches `enemyAnimatedArt.mode: "missing"`, 112 skipped enemy animated loads, and playable combat.
- Dev player-art fallback reaches `playerArt.mode: "missing"`, 48 skipped base player loads, 80 skipped weapon-variant loads, 0 queued player-art loads, 48 created procedural base animations, and playable combat.
- Built-dist player-art missing smoke confirms no optional-pack PNGs and no default gameplay player PNGs are requested.
- Built-dist player-art available smoke confirms the optional pack restores player gameplay art loading through 128 successful optional-pack PNG responses.

## Round 28 - VFX Optional Pack Readiness Audit

Status:

- [x] Add `dist/assets/vfx` footprint classification to the release-footprint audit.
- [x] Mark VFX as `planning-only` for optional-pack work, with blockers and required runtime/smoke gates before any files are excluded.
- [x] Roll release build, footprint, demo package, dist-preview, enemy optional-pack smoke, player-art optional-pack smoke, and dev smoke outputs to Round 28 directories.
- [x] Keep VFX files in default `dist` for this round; no user IMAGE2/source/staging assets were deleted or moved.
- [x] Preserve full visual smoke coverage and `render_game_to_text()` text-state checks.

Round 28 outputs:

- `output/release-build-round28/release-build-assets.json`
- `output/release-footprint-round28/release-footprint.json`
- `output/release-footprint-round28/release-footprint.md`
- `output/demo-package-round28/demo-package-manifest.json`
- `output/dist-preview-round28/dist-preview-round28.json`
- `output/dist-enemy-animated-missing-round28/dist-enemy-animated-pack-round28.json`
- `output/dist-enemy-animated-available-round28/dist-enemy-animated-pack-round28.json`
- `output/dist-player-art-missing-round28/dist-player-art-pack-round28.json`
- `output/dist-player-art-available-round28/dist-player-art-pack-round28.json`
- `output/web-game-public-demo-round28/state-0.json`
- `output/web-game-enemy-animated-fallback-round28/state-0.json`
- `output/web-game-player-art-fallback-round28/state-0.json`

Release footprint result:

- Default `dist`: 70.44 MB / 551 files.
- Copied release files: 546 / 67.98 MB.
- Round 11 reduction: 745.14 MB.
- VFX in default `dist`: 35.82 MB / 55 files.
- VFX categories: skill spritesheets 24.70 MB / 30 files; enemy attack spritesheets 9.22 MB / 8 files; ultimate images 1.21 MB / 11 files; core slash spritesheet 0.57 MB / 1 file; combat cue spritesheets/images 0.10 MB / 5 files.
- VFX optional-pack readiness: `planning-only`, 35.80 MB / 55 candidate files, estimated future dist 34.64 MB if moved after runtime fallback work.
- Largest VFX files are enemy attack and skill sheets, led by `enemy-taoist-palm-sheet.png`, `enemy-brute-smash-sheet.png`, `enemy-boss-blood-moon-sheet.png`, and `xianqi-lotus-sanctuary-sheet.png`.
- Blockers before VFX exclusion: no `vfx_runtime_manifest.json`; deferred VFX/task spritesheets still queue direct `/assets/vfx` URLs; BootScene preloads VFX task images directly; no VFX missing/available built-dist smokes yet.

Final validation:

- `npm.cmd run format:check` passes.
- `npm.cmd run lint` passes.
- `npm.cmd run typecheck` passes.
- Focused player/runtime/demo/enemy tests pass: 4 files / 24 tests.
- Full `npm.cmd test` passes: 92 files / 733 tests.
- `npm.cmd run build` passes; final `dist` is 70.44 MB / 551 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
- `npm.cmd run audit:release-readiness` passes.
- `npm.cmd run audit:missing-assets` passes: 3171 runtime/manifest assets exist.
- `npm.cmd run audit:release-footprint` passes with VFX `planning-only` readiness and 0 failures.
- `npm.cmd run smoke:dist-preview` passes with menu 1213ms, character select 737ms, loadout select 1659ms, run staging 1723ms, combat 2006ms, run-staging-to-combat delta 0.3546, production debug hooks hidden, and 0 console errors.
- `npm.cmd run smoke:dist-enemy-animated-missing` passes with 0 optional-pack PNG responses.
- `npm.cmd run smoke:dist-enemy-animated-available` passes with 112 optional-pack PNG responses.
- `npm.cmd run smoke:dist-player-art-missing` passes for default+female with 0 optional-pack PNG responses and 0 default gameplay PNG responses.
- `npm.cmd run smoke:dist-player-art-available` passes for default+female with 128 optional-pack PNG responses and 0 default gameplay PNG responses.
- `npm.cmd run smoke:public-flow-dev`, `npm.cmd run smoke:enemy-animated-fallback`, and `npm.cmd run smoke:player-art-fallback` pass.
- `npm.cmd run audit:demo-package` passes: 70.44 MB / 551 files / 14 npm package license fields.

Visual/text artifacts inspected:

- `output/dist-preview-round28/dist-preview-combat.png`
- `output/dist-player-art-missing-round28/dist-player-art-missing-default.png`
- `output/dist-player-art-available-round28/dist-player-art-available-female.png`
- `output/web-game-public-demo-round28/shot-0.png`
- `output/web-game-enemy-animated-fallback-round28/shot-0.png`
- `output/web-game-player-art-fallback-round28/shot-0.png`
- `output/web-game-public-demo-round28/state-0.json`
- `output/web-game-enemy-animated-fallback-round28/state-0.json`
- `output/web-game-player-art-fallback-round28/state-0.json`
- `output/release-footprint-round28/release-footprint.json`
- `output/demo-package-round28/demo-package-manifest.json`

Text-state confirmation:

- Normal dev flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, weapon `bell`, `enemyAnimatedArt.mode: "default"`, 128 queued/created enemy animated loads, `playerArt.mode: "default"`, 48 queued/created base player animations, and 64 queued/created weapon-variant animations.
- Dev enemy fallback reaches `enemyAnimatedArt.mode: "missing"`, 96 skipped loads (`run`: 48, `attack`: 48), 0 queued loads, and playable combat.
- Dev player-art fallback reaches `playerArt.mode: "missing"`, 48 skipped base loads, 80 skipped weapon-variant loads, 0 queued player-art loads, 48 procedural base animations, and playable combat.
- Built-dist player-art missing smoke confirms no optional-pack player PNGs and no default gameplay player PNGs are requested.
- Built-dist player-art available smoke confirms optional-pack player gameplay loading through 128 successful optional-pack PNG responses.

Evolution Log:

- [x] 2026-05-12 Round 28 completed as a VFX readiness round. The release footprint now identifies the next true split scope and required runtime/smoke blockers without destabilizing combat or removing VFX from the default package.

## Round 29 - VFX Optional Pack Fallback Split

Status:

- [x] Add `public/assets/vfx/vfx_runtime_manifest.json`, VFX pack mode flags, manifest-based VFX URL resolution, and missing-pack primitive fallback.
- [x] Expose `render_game_to_text().vfxArt` runtime counters for queued, skipped, and created VFX spritesheet/task image loads.
- [x] Move VFX PNGs out of default `dist` into `output/vfx-art-pack-round29` while keeping only the fallback runtime manifest in default `dist`.
- [x] Add built-dist VFX missing/available smokes and dev VFX fallback smoke, while preserving dist-preview, enemy optional-pack, player-art optional-pack, and dev public-flow coverage.
- [x] Preserve gameplay stability and leave user IMAGE2/source/staging assets untouched.

Round 29 outputs:

- `public/assets/vfx/vfx_runtime_manifest.json`
- `output/vfx-art-pack-round29/vfx-art-pack-manifest.json`
- `output/release-build-round29/release-build-assets.json`
- `output/release-footprint-round29/release-footprint.json`
- `output/demo-package-round29/demo-package-manifest.json`
- `output/dist-preview-round29/dist-preview-round29.json`
- `output/dist-vfx-missing-round29/dist-vfx-pack-round29.json`
- `output/dist-vfx-available-round29/dist-vfx-pack-round29.json`
- `output/web-game-public-demo-round29/state-0.json`
- `output/web-game-enemy-animated-fallback-round29/state-0.json`
- `output/web-game-player-art-fallback-round29/state-0.json`
- `output/web-game-vfx-fallback-round29/state-0.json`

Release footprint result:

- Default `dist`: 34.63 MB / 497 files.
- Copied release files: 492 / 32.17 MB.
- Default `dist/assets/vfx`: fallback-only runtime manifest, 0 VFX PNG leaks.
- VFX optional pack: 35.82 MB / 56 files, including 55 PNGs and an available runtime manifest overlay.
- VFX optional-pack categories: skill spritesheets 30 files / 24.70 MB; enemy attack spritesheets 8 files / 9.22 MB; ultimate images 11 files / 1.21 MB; core slash spritesheet 1 file / 0.57 MB; combat cue spritesheets/images 5 files / 0.10 MB.
- Round 11 reduction: 780.95 MB.

Final validation:

- `node --check` passes for modified `.mjs` smoke/copy scripts.
- `npm.cmd run format:check` passes.
- `npm.cmd run lint` passes.
- `npm.cmd run typecheck` passes.
- Focused VFX/runtime/demo/enemy/player tests pass: 5 files / 29 tests.
- Full `npm.cmd test` passes: 92 files / 735 tests.
- `npm.cmd run build` passes; final `dist` is 34.63 MB / 497 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
- `npm.cmd run audit:release-readiness` passes.
- `npm.cmd run audit:missing-assets` passes: 3172 runtime/manifest assets exist.
- `npm.cmd run audit:release-footprint` passes with VFX `optional-pack-split`, 0 default VFX PNG leaks, and VFX optional pack present.
- `npm.cmd run smoke:dist-preview` passes with menu 1229ms, combat 1983ms, screenshot delta 0.2522, production debug hooks hidden, and 0 console errors.
- `npm.cmd run smoke:dist-enemy-animated-missing` passes with 0 optional-pack PNG responses.
- `npm.cmd run smoke:dist-enemy-animated-available` passes with 96 optional-pack PNG responses.
- `npm.cmd run smoke:dist-player-art-missing` passes for default+female with 0 optional-pack PNG responses and 0 default gameplay PNG responses.
- `npm.cmd run smoke:dist-player-art-available` passes for default+female with 128 optional-pack PNG responses and 0 default gameplay PNG responses.
- `npm.cmd run smoke:dist-vfx-missing` passes with 0 optional-pack PNG responses and playable combat.
- `npm.cmd run smoke:dist-vfx-available` passes with 55 optional-pack PNG responses and playable combat.
- `npm.cmd run smoke:public-flow-dev`, `npm.cmd run smoke:enemy-animated-fallback`, `npm.cmd run smoke:player-art-fallback`, and `npm.cmd run smoke:vfx-fallback` pass.
- `npm.cmd run audit:demo-package` passes: 34.63 MB / 497 files / 14 npm package license fields.

Visual/text artifacts inspected:

- `output/dist-preview-round29/dist-preview-combat.png`
- `output/dist-vfx-missing-round29/dist-vfx-combat.png`
- `output/dist-vfx-available-round29/dist-vfx-combat.png`
- `output/web-game-public-demo-round29/shot-0.png`
- `output/web-game-enemy-animated-fallback-round29/shot-0.png`
- `output/web-game-player-art-fallback-round29/shot-0.png`
- `output/web-game-vfx-fallback-round29/shot-0.png`
- `output/web-game-public-demo-round29/state-0.json`
- `output/web-game-enemy-animated-fallback-round29/state-0.json`
- `output/web-game-player-art-fallback-round29/state-0.json`
- `output/web-game-vfx-fallback-round29/state-0.json`
- `output/release-footprint-round29/release-footprint.json`
- `output/demo-package-round29/demo-package-manifest.json`

Text-state confirmation:

- Normal dev flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"` with 112 queued loads, `playerArt.mode: "default"` with 48 queued base loads, and `vfxArt.mode: "default"` with 39 queued VFX spritesheets plus 13 queued task images.
- Dev enemy fallback reaches `enemyAnimatedArt.mode: "missing"`, 144 skipped enemy animated loads, 0 queued loads, and playable combat.
- Dev player-art fallback reaches `playerArt.mode: "missing"`, 48 skipped base loads, 80 skipped weapon-variant loads, 0 queued player-art loads, and playable combat.
- Dev VFX fallback reaches `vfxArt.mode: "missing"`, 39 skipped VFX spritesheets, 3 skipped task spritesheets, 13 skipped task images, 0 queued VFX loads, and playable combat.
- Built-dist VFX missing smoke confirms no optional-pack VFX PNGs are requested.
- Built-dist VFX available smoke confirms optional-pack VFX loading through 55 successful optional-pack PNG responses.

Evolution Log:

- [x] 2026-05-12 Round 29 completed as a VFX optional-pack split. The default public demo package is now 34.63 MB, VFX PNGs live in an optional pack with missing/available smoke coverage, and primitive fallback keeps combat playable when the VFX pack is absent.

## Round 30 - Optional Pack Delivery Manifest

Status:

- [x] Roll release build, release footprint, demo package, dist-preview, built-dist optional-pack smokes, and dev fallback smoke outputs to Round 30 directories.
- [x] Add `DemoPackageOptionalPacks` to the readiness snapshot so the external tester manifest names each optional pack, mount base URL, manifest overlay, smoke commands, and missing-pack behavior.
- [x] Extend `audit:demo-package` to write an `optionalPacks` delivery list into `output/demo-package-round30/demo-package-manifest.json` and `.md`.
- [x] Keep runtime behavior unchanged: default `dist` remains playable without enemy animation, player art, or VFX optional packs.
- [x] Preserve user IMAGE2/source/staging assets.

Round 30 outputs:

- `output/release-build-round30/release-build-assets.json`
- `output/release-footprint-round30/release-footprint.json`
- `output/demo-package-round30/demo-package-manifest.json`
- `output/demo-package-round30/demo-package-manifest.md`
- `output/dist-preview-round30/dist-preview-round30.json`
- `output/enemy-animated-art-pack-round30/enemy-animated-art-pack-manifest.json`
- `output/player-art-pack-round30/player-art-pack-manifest.json`
- `output/vfx-art-pack-round30/vfx-art-pack-manifest.json`
- `output/background-time-optional-pack-round30/background-time-optional-pack-manifest.json`
- `output/background-noon-optional-pack-round30/background-noon-optional-pack-manifest.json`
- `output/web-game-public-demo-round30/state-0.json`
- `output/web-game-enemy-animated-fallback-round30/state-0.json`
- `output/web-game-player-art-fallback-round30/state-0.json`
- `output/web-game-vfx-fallback-round30/state-0.json`

Optional pack delivery manifest:

- Enemy animated art: `output/enemy-animated-art-pack-round30`, mounted at `/enemy-animated-pack/assets/characters/enemies/`, manifest overlay `assets/characters/enemies/enemy_animated_manifest.json`, 31.56 MB / 481 files.
- Player art: `output/player-art-pack-round30`, mounted at `/player-art-pack/assets/characters/player/`, manifest overlay `assets/characters/player/player_art_runtime_manifest.json`, 40.86 MB / 481 files.
- VFX art: `output/vfx-art-pack-round30`, mounted at `/vfx-pack/assets/vfx/`, manifest overlay `assets/vfx/vfx_runtime_manifest.json`, 35.82 MB / 56 files.
- Background time optional pack: `output/background-time-optional-pack-round30`, 28.74 MB / 80 files.
- Background noon optional pack: `output/background-noon-optional-pack-round30`, 80.21 MB / 28 files.

Release footprint result:

- Default `dist`: 34.63 MB / 497 files.
- Copied release files: 492 / 32.17 MB.
- Round 11 reduction: 780.95 MB.
- Default `dist` still has 0 VFX PNG leaks and 0 player gameplay spritesheet leaks.

Final validation:

- `node --check` passes for modified `.mjs` smoke/copy scripts.
- `npm.cmd run format:check` passes.
- `npm.cmd run lint` passes.
- `npm.cmd run typecheck` passes.
- Focused optional-pack/readiness/runtime tests pass: 5 files / 29 tests.
- Full `npm.cmd test` passes: 92 files / 735 tests.
- `npm.cmd run build` passes; final `dist` is 34.63 MB / 497 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
- `npm.cmd run audit:release-readiness` passes.
- `npm.cmd run audit:missing-assets` passes: 3172 runtime/manifest assets exist.
- `npm.cmd run audit:release-footprint` passes with `dist` 34.63 MB and Round 11 reduction 780.95 MB.
- `npm.cmd run smoke:dist-preview` passes with menu 1231ms, combat 2004ms, screenshot delta 0.2509, production debug hooks hidden, and 0 console errors.
- `npm.cmd run smoke:dist-enemy-animated-missing` passes with 0 optional-pack PNG responses.
- `npm.cmd run smoke:dist-enemy-animated-available` passes with 160 optional-pack PNG responses.
- `npm.cmd run smoke:dist-player-art-missing` passes with 0 optional-pack PNG responses and 0 default runtime PNG responses.
- `npm.cmd run smoke:dist-player-art-available` passes with 128 optional-pack PNG responses and 0 default runtime PNG responses.
- `npm.cmd run smoke:dist-vfx-missing` passes with 0 optional-pack PNG responses and screenshot delta 0.2432.
- `npm.cmd run smoke:dist-vfx-available` passes with 55 optional-pack PNG responses and screenshot delta 0.2439.
- `npm.cmd run smoke:public-flow-dev`, `npm.cmd run smoke:enemy-animated-fallback`, `npm.cmd run smoke:player-art-fallback`, and `npm.cmd run smoke:vfx-fallback` pass.
- `npm.cmd run audit:demo-package` passes: 34.63 MB / 497 files / 14 npm package license fields.

Visual/text artifacts inspected:

- `output/dist-preview-round30/dist-preview-combat.png`
- `output/dist-vfx-missing-round30/dist-vfx-combat.png`
- `output/dist-vfx-available-round30/dist-vfx-combat.png`
- `output/web-game-public-demo-round30/shot-0.png`
- `output/web-game-player-art-fallback-round30/shot-0.png`
- `output/web-game-vfx-fallback-round30/shot-0.png`
- `output/web-game-public-demo-round30/state-0.json`
- `output/web-game-enemy-animated-fallback-round30/state-0.json`
- `output/web-game-player-art-fallback-round30/state-0.json`
- `output/web-game-vfx-fallback-round30/state-0.json`
- `output/demo-package-round30/demo-package-manifest.json`

Text-state confirmation:

- Normal dev flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"`, `playerArt.mode: "default"`, and `vfxArt.mode: "default"`.
- Dev enemy fallback reaches `enemyAnimatedArt.mode: "missing"`, 144 skipped enemy animated loads, 0 queued loads, and playable combat.
- Dev player-art fallback reaches `playerArt.mode: "missing"`, 48 skipped base loads, 80 skipped weapon-variant loads, 0 queued player-art loads, and playable combat.
- Dev VFX fallback reaches `vfxArt.mode: "missing"`, 39 skipped VFX spritesheets, 3 skipped task spritesheets, 13 skipped task images, 0 queued VFX loads, and playable combat.

Evolution Log:

- [x] 2026-05-12 Round 30 completed as an optional-pack delivery manifest round. The external tester manifest now describes default-dist behavior plus all optional-pack paths, mount URLs, manifest overlays, and smoke commands.

## Round 31 - Tester Drop Assembly

Status:

- [x] Add a tester-drop assembly script that copies the fallback `dist/`, creates a full `public-root/` with selected optional packs, applies manifest overlays, and writes a handoff README.
- [x] Add an npm entrypoint for the assembly step: `npm.cmd run package:tester-drop`.
- [x] Add a built tester-drop smoke that serves `public-root/`, walks the public menu flow into combat, screenshots menu/combat, checks optional-pack manifests, and verifies player/VFX pack resource requests.
- [x] Preserve the default fallback-only package and keep background optional packs referenced in the demo manifest but excluded from the current tester handoff folder.
- [x] Preserve gameplay stability and leave user IMAGE2/source/staging assets untouched.

Round 31 outputs:

- `scripts/assemble-tester-drop-round31.mjs`
- `scripts/smoke-tester-drop-round31.mjs`
- `output/tester-drop-round31/tester-drop-manifest.json`
- `output/tester-drop-round31/docs/TESTER_DROP_README.md`
- `output/tester-drop-round31/dist`
- `output/tester-drop-round31/public-root`
- `output/tester-drop-smoke-round31/tester-drop-smoke-round31.json`
- `output/tester-drop-smoke-round31/tester-drop-main-menu.png`
- `output/tester-drop-smoke-round31/tester-drop-combat.png`
- `output/web-game-public-demo-round31/state-0.json`
- `output/web-game-public-demo-round31/shot-0.png`

Tester drop layout:

- Fallback-only baseline: `output/tester-drop-round31/dist`, 34.63 MB / 497 files.
- Full optional-pack tester root: `output/tester-drop-round31/public-root`, 142.86 MB / 1518 files.
- Included tester-handoff packs:
  - Enemy animated art: `output/enemy-animated-art-pack-round30`, mounted at `/enemy-animated-pack/assets/characters/enemies/`, overlay `assets/characters/enemies/enemy_animated_manifest.json`, 31.56 MB / 481 files.
  - Player art: `output/player-art-pack-round30`, mounted at `/player-art-pack/assets/characters/player/`, overlay `assets/characters/player/player_art_runtime_manifest.json`, 40.86 MB / 481 files.
  - VFX art: `output/vfx-art-pack-round30`, mounted at `/vfx-pack/assets/vfx/`, overlay `assets/vfx/vfx_runtime_manifest.json`, 35.82 MB / 56 files.
- Background time/noon optional packs remain in the Round 30 demo package manifest but are not copied into the default Round 31 tester drop, because current beta routes do not require them.

Final validation:

- `node --check scripts/assemble-tester-drop-round31.mjs` passes.
- `node --check scripts/smoke-tester-drop-round31.mjs` passes.
- `npm.cmd run format:check` passes.
- `npm.cmd run lint` passes.
- `npm.cmd run typecheck` passes.
- Focused optional-pack/readiness/runtime tests pass: 5 files / 29 tests.
- Full `npm.cmd test` passes: 92 files / 735 tests.
- `npm.cmd run build` passes; final `dist` remains 34.63 MB / 497 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
- `npm.cmd run audit:demo-package` passes: 34.63 MB / 497 files / 14 npm package license fields.
- `npm.cmd run package:tester-drop` passes: fallback dist 34.63 MB, public-root 142.86 MB, 3 packs.
- `npm.cmd run smoke:tester-drop` passes: player optional-pack PNG responses 80, VFX optional-pack PNG responses 33, enemy optional-pack manifests available, screenshot delta 0.2532, and 0 console errors.
- `npm.cmd run smoke:public-flow-dev -- --output-dir output\web-game-public-demo-round31` passes: `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3.

Visual/text artifacts inspected:

- `output/tester-drop-smoke-round31/tester-drop-main-menu.png`
- `output/tester-drop-smoke-round31/tester-drop-combat.png`
- `output/tester-drop-smoke-round31/tester-drop-smoke-round31.json`
- `output/web-game-public-demo-round31/shot-0.png`
- `output/web-game-public-demo-round31/state-0.json`
- `output/tester-drop-round31/tester-drop-manifest.json`
- `output/tester-drop-round31/docs/TESTER_DROP_README.md`

Text-state and smoke confirmation:

- Tester-drop smoke reaches combat through the no-query public menu flow, with nonblank menu/combat screenshots and a menu-to-combat screenshot delta of 0.2532.
- Tester-drop manifests are all `available: true` for enemy animated art, player art, and VFX art.
- Tester-drop early route-choice flow requests 80 player-art optional-pack PNGs and 33 VFX optional-pack PNGs. Enemy optional-pack PNGs are not required in this smoke because no enemies spawn in the early route-choice state; enemy optional-pack loading remains covered by the dedicated built-dist enemy available smoke.
- Dev public-flow text state reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"`, `playerArt.mode: "default"`, and `vfxArt.mode: "default"` with 0 console errors, 0 blocked Round 14 fragments, and 0 public text encoding issues.

Evolution Log:

- [x] 2026-05-12 Round 31 completed as a tester-drop assembly round. The external handoff now has a single folder with fallback `dist/`, full optional-pack `public-root/`, copied manifests/docs, and a dedicated smoke that proves the handoff root enters gameplay with selected packs available.

## Round 32 - Tester Drop Archive And Checksums

Status:

- [x] Add a tester-drop archive script that wraps `output/tester-drop-round31` into a single zip without introducing a new npm dependency.
- [x] Add an npm entrypoint for archive generation: `npm.cmd run package:tester-drop-archive`.
- [x] Write SHA-256 checksum output, archive manifest JSON, and archive README for external testers.
- [x] Verify the archive by extracting it to a temporary directory, checking required files, comparing manifest counts, and cleaning the temporary extraction directory.
- [x] Preserve gameplay stability and leave user IMAGE2/source/staging assets untouched.

Round 32 outputs:

- `scripts/archive-tester-drop-round32.mjs`
- `output/tester-drop-archive-round32/nightreign-tester-drop-round31.zip`
- `output/tester-drop-archive-round32/nightreign-tester-drop-round31.zip.sha256`
- `output/tester-drop-archive-round32/tester-drop-archive-manifest.json`
- `output/tester-drop-archive-round32/TESTER_DROP_ARCHIVE_README.md`
- `output/web-game-public-demo-round32/state-0.json`
- `output/web-game-public-demo-round32/shot-0.png`

Archive result:

- Source drop: `output/tester-drop-round31`, 177.52 MB / 2019 files.
- Archive: `output/tester-drop-archive-round32/nightreign-tester-drop-round31.zip`, 166.5 MB.
- SHA-256: `5decdbbad3cfdb6c3090f604b99a352b9bf67ad17da0503254af49c28e5072c3`.
- Checksum file: `output/tester-drop-archive-round32/nightreign-tester-drop-round31.zip.sha256`.
- Extract verification: pass, 2019 extracted files, required `dist/`, `public-root/`, optional-pack manifests, and README present.

Final validation:

- `node --check scripts/archive-tester-drop-round32.mjs` passes.
- `npm.cmd run format:check` passes.
- `npm.cmd run lint` passes.
- `npm.cmd run typecheck` passes.
- Full `npm.cmd test` passes: 92 files / 735 tests.
- `npm.cmd run audit:demo-package` passes: 34.63 MB / 497 files / 14 npm package license fields.
- `npm.cmd run package:tester-drop` passes: fallback dist 34.63 MB, public-root 142.86 MB, 3 packs.
- `npm.cmd run package:tester-drop-archive` passes: zip 166.5 MB, extraction verification pass, checksum written.
- Independent `Get-FileHash -Algorithm SHA256 output\tester-drop-archive-round32\nightreign-tester-drop-round31.zip` matches the manifest/checksum SHA-256.
- `npm.cmd run smoke:tester-drop` passes: player optional-pack PNG responses 80, VFX optional-pack PNG responses 34, enemy optional-pack manifests available, screenshot delta 0.2568, and 0 console errors.
- `npm.cmd run smoke:public-flow-dev -- --output-dir output\web-game-public-demo-round32` passes: `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3.
- `npm.cmd run build` was not rerun in Round 32 because this round only adds archive/checksum tooling and does not change runtime or release-copy code; the archive source was regenerated from the current 34.63 MB tester drop.

Visual/text artifacts inspected:

- `output/tester-drop-smoke-round31/tester-drop-main-menu.png`
- `output/tester-drop-smoke-round31/tester-drop-combat.png`
- `output/tester-drop-smoke-round31/tester-drop-smoke-round31.json`
- `output/web-game-public-demo-round32/shot-0.png`
- `output/web-game-public-demo-round32/state-0.json`
- `output/tester-drop-archive-round32/tester-drop-archive-manifest.json`
- `output/tester-drop-archive-round32/TESTER_DROP_ARCHIVE_README.md`

Text-state and smoke confirmation:

- Tester-drop smoke reaches combat through the no-query public menu flow with nonblank menu/combat screenshots and a menu-to-combat screenshot delta of 0.2568.
- Tester-drop manifests are all `available: true` for enemy animated art, player art, and VFX art.
- Tester-drop early route-choice flow requests 80 player-art optional-pack PNGs and 34 VFX optional-pack PNGs. Enemy optional-pack PNGs are still expected to be 0 in this early route-choice state and remain covered by the dedicated built-dist enemy available smoke.
- Dev public-flow text state reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"`, `playerArt.mode: "default"`, and `vfxArt.mode: "default"` with 0 console errors, 0 blocked Round 14 fragments, and 0 public text encoding issues.

Evolution Log:

- [x] 2026-05-12 Round 32 completed as a tester-drop archive/checksum round. External testers now have a single zip, SHA-256 checksum file, manifest, README, and extraction verification for the Round 31 tester drop.

## Round 33 - Tester Drop Release Gate Command

Status:

- [x] Add a single release-gate command that runs tester-drop assembly, archive/checksum generation, demo-package audit, built tester-drop smoke, and dev public-flow text-state smoke.
- [x] Keep the gate implemented as a Node script instead of a long shell chain so it records step durations, stdout/stderr tails, checksum verification, and artifact summaries.
- [x] Add an npm entrypoint for the gate: `npm.cmd run release:tester-drop`.
- [x] Verify the gate works in Windows PowerShell with `npm.cmd` subprocesses.
- [x] Preserve gameplay stability and leave user IMAGE2/source/staging assets untouched.

Round 33 outputs:

- `scripts/release-gate-tester-drop-round33.mjs`
- `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.json`
- `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.md`
- `output/tester-drop-round31/tester-drop-manifest.json`
- `output/tester-drop-archive-round32/tester-drop-archive-manifest.json`
- `output/tester-drop-smoke-round31/tester-drop-smoke-round31.json`
- `output/web-game-public-demo-round33/state-0.json`
- `output/web-game-public-demo-round33/shot-0.png`

Gate result:

- Command: `npm.cmd run release:tester-drop`.
- Status: pass.
- Duration: 340.3s.
- Steps passed:
  - `node --check scripts/assemble-tester-drop-round31.mjs`
  - `node --check scripts/archive-tester-drop-round32.mjs`
  - `npm.cmd run package:tester-drop`
  - `npm.cmd run package:tester-drop-archive`
  - `npm.cmd run audit:demo-package`
  - `npm.cmd run smoke:tester-drop`
  - `npm.cmd run smoke:public-flow-dev -- --output-dir output\web-game-public-demo-round33`
- Current gate-generated archive: `output/tester-drop-archive-round32/nightreign-tester-drop-round31.zip`, 166.5 MB.
- Current gate-generated SHA-256: `5decdbbad3cfdb6c3090f604b99a352b9bf67ad17da0503254af49c28e5072c3`.
- Gate checksum verification compares the archive manifest hash, computed archive hash, and `.sha256` file hash; all match.

Final validation:

- `node --check scripts/release-gate-tester-drop-round33.mjs` passes.
- `npm.cmd run format:check` passes.
- `npm.cmd run lint` passes.
- `npm.cmd run typecheck` passes.
- Full `npm.cmd test` passes: 92 files / 735 tests.
- `npm.cmd run release:tester-drop` passes end-to-end.
- Independent `Get-FileHash -Algorithm SHA256 output\tester-drop-archive-round32\nightreign-tester-drop-round31.zip` matches the gate manifest/checksum SHA-256.
- `npm.cmd run build` was not rerun in Round 33 because this round only adds release-gate orchestration and does not change runtime or release-copy code; the gate regenerated the tester drop from the current 34.63 MB `dist`.

Visual/text artifacts inspected:

- `output/tester-drop-smoke-round31/tester-drop-main-menu.png`
- `output/tester-drop-smoke-round31/tester-drop-combat.png`
- `output/web-game-public-demo-round33/shot-0.png`
- `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.json`
- `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.md`

Text-state and smoke confirmation:

- Tester-drop smoke reaches combat through the no-query public menu flow with nonblank menu/combat screenshots and a menu-to-combat screenshot delta of 0.2573.
- Tester-drop manifests are all `available: true` for enemy animated art, player art, and VFX art.
- Tester-drop early route-choice flow requests 80 player-art optional-pack PNGs and 33 VFX optional-pack PNGs. Enemy optional-pack PNGs remain 0 in this early route-choice state and are still covered by the dedicated built-dist enemy available smoke.
- Dev public-flow text state reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"`, `playerArt.mode: "default"`, and `vfxArt.mode: "default"` with 0 console errors, 0 blocked Round 14 fragments, and 0 public text encoding issues.

Evolution Log:

- [x] 2026-05-12 Round 33 completed as a tester-drop release-gate command round. External handoff packaging now has a single command that regenerates the tester drop, archive/checksum, audit report, visual smoke, and dev text-state smoke with a machine-readable gate manifest.

## Round 34 - Windows PowerShell Text-State Readability

Status:

- [x] Reproduce the tester-facing text-state mojibake problem: canonical `state-0.json` is valid UTF-8 for automation, but default Windows PowerShell `Get-Content | ConvertFrom-Json` can decode it with the local code page and corrupt Chinese text.
- [x] Keep canonical `state-0.json` and `actions.json` unchanged for existing automation.
- [x] Add UTF-8 BOM sidecar files for Windows PowerShell testers: `state-0.powershell.json` and `actions.powershell.json`.
- [x] Add a concise `state-0.summary.txt` sidecar with key `render_game_to_text` fields and route choices, also UTF-8 BOM encoded for default PowerShell readability.
- [x] Extend the release gate's dev text-state summary to record the new PowerShell-readable sidecar paths.
- [x] Preserve gameplay stability and leave combat/resource loading untouched.

Round 34 outputs:

- `output/web-game-public-demo-round34/state-0.json`
- `output/web-game-public-demo-round34/state-0.powershell.json`
- `output/web-game-public-demo-round34/actions.json`
- `output/web-game-public-demo-round34/actions.powershell.json`
- `output/web-game-public-demo-round34/state-0.summary.txt`
- `output/web-game-public-demo-round34/shot-0.png`
- `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.json`

Final validation:

- `node --check scripts/smoke-public-flow-dev-round18.mjs` passes.
- `node --check scripts/release-gate-tester-drop-round33.mjs` passes.
- `npm.cmd run format:check` passes.
- `npm.cmd run lint` passes.
- `npm.cmd run typecheck` passes.
- Full `npm.cmd test` passes: 92 files / 735 tests.
- `npm.cmd run smoke:public-flow-dev -- --output-dir output\web-game-public-demo-round34` passes: `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3.
- Default Windows PowerShell `Get-Content output\web-game-public-demo-round34\state-0.powershell.json -Raw | ConvertFrom-Json` reads Chinese fields correctly: stage `初更`, tide `薄暮`, sect `五毒蛊术`, and route instruction `走到路线灯标，选择下一场遭遇。`.
- Default Windows PowerShell `Get-Content output\web-game-public-demo-round34\state-0.summary.txt` displays readable Chinese route choices.
- `npm.cmd run release:tester-drop` passes end-to-end and records the new sidecar paths in `devTextState`.
- Current gate-generated SHA-256: `5decdbbad3cfdb6c3090f604b99a352b9bf67ad17da0503254af49c28e5072c3`.
- `npm.cmd run build` was not rerun in Round 34 because this round only changes smoke/reporting scripts and tester-facing text artifacts, not runtime gameplay or release-copy code.

Visual/text artifacts inspected:

- `output/web-game-public-demo-round34/shot-0.png`
- `output/web-game-public-demo-round34/state-0.summary.txt`
- `output/web-game-public-demo-round34/state-0.powershell.json`
- `output/web-game-public-demo-round34/actions.powershell.json`
- `output/tester-drop-smoke-round31/tester-drop-combat.png`
- `output/web-game-public-demo-round33/shot-0.png`
- `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.json`

Text-state and smoke confirmation:

- Canonical automation files remain unchanged: `state-0.json` and `actions.json` are still UTF-8 JSON without BOM.
- Windows PowerShell sidecars include a UTF-8 BOM and are intended for human inspection with default `Get-Content` / `ConvertFrom-Json`.
- Round 34 dev public-flow text state reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"`, `playerArt.mode: "default"`, and `vfxArt.mode: "default"` with 0 console errors, 0 blocked Round 14 fragments, and 0 public text encoding issues.
- Release gate tester-drop smoke still reaches combat with screenshot delta 0.2521, selected-pack manifests available, 80 player-art optional-pack PNGs, 33 VFX optional-pack PNGs, and 0 console errors.

Evolution Log:

- [x] 2026-05-12 Round 34 completed as a Windows PowerShell text-state readability round. Testers now have PowerShell-readable sidecar JSON and a concise text summary for `render_game_to_text` without changing canonical automation artifacts or gameplay.

## Round 35 - Double-Click Windows Tester Launcher

Status:

- [x] Add a Windows double-click launcher to the tester drop root: `launch-game.cmd`.
- [x] Add the launcher implementation script: `launch-game.ps1`.
- [x] Make the launcher serve the full `public-root/` optional-pack build over local HTTP and automatically open the default browser.
- [x] Keep `public-root/` as the default launcher target; fallback `dist/` remains available for manual serving.
- [x] Add launcher paths and launcher policy to `tester-drop-manifest.json`.
- [x] Update tester drop README and archive README with external-tester quick-start instructions.
- [x] Extend archive verification to require `launch-game.cmd` and `launch-game.ps1` inside the zip.

Round 35 outputs:

- `output/tester-drop-round31/launch-game.cmd`
- `output/tester-drop-round31/launch-game.ps1`
- `output/tester-drop-round31/docs/TESTER_DROP_README.md`
- `output/tester-drop-round31/tester-drop-manifest.json`
- `output/tester-drop-archive-round32/nightreign-tester-drop-round31.zip`
- `output/tester-drop-archive-round32/TESTER_DROP_ARCHIVE_README.md`
- `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.json`

External tester quick start:

- Send `output/tester-drop-archive-round32/nightreign-tester-drop-round31.zip`.
- Tester extracts the zip.
- Tester opens the extracted `tester-drop-round31` folder.
- Tester double-clicks `launch-game.cmd`.
- The command window starts a local server on `127.0.0.1` using the first free port at or above 8080 and opens the browser automatically.
- Tester keeps the command window open while playing and closes it to stop the local server.

Final validation:

- `node --check scripts/assemble-tester-drop-round31.mjs` passes.
- `node --check scripts/archive-tester-drop-round32.mjs` passes.
- `node --check scripts/release-gate-tester-drop-round33.mjs` passes.
- `npm.cmd run format:check` passes.
- `npm.cmd run lint` passes.
- `npm.cmd run typecheck` passes.
- Full `npm.cmd test` passes: 92 files / 735 tests.
- `npm.cmd run release:tester-drop` passes end-to-end.
- `launch-game.ps1` parses successfully through PowerShell `[scriptblock]::Create`.
- Headless launcher verification passes: `launch-game.ps1 -NoBrowser -Port 5401` serves `public-root/` and returns HTTP 200 for `/`.
- Archive verification requires and finds `launch-game.cmd`, `launch-game.ps1`, `dist/index.html`, `public-root/index.html`, enemy/player/VFX manifest overlays, and `docs/TESTER_DROP_README.md`.
- Current gate-generated zip: `output/tester-drop-archive-round32/nightreign-tester-drop-round31.zip`, 166.51 MB.
- Current gate-generated SHA-256: `5decdbbad3cfdb6c3090f604b99a352b9bf67ad17da0503254af49c28e5072c3`.
- `npm.cmd run build` was not rerun in Round 35 because this round only changes tester-drop packaging/launcher scripts and docs, not runtime gameplay or release-copy code.

Visual/text artifacts inspected:

- `output/tester-drop-smoke-round31/tester-drop-combat.png`
- `output/web-game-public-demo-round33/shot-0.png`
- `output/tester-drop-round31/docs/TESTER_DROP_README.md`
- `output/tester-drop-archive-round32/TESTER_DROP_ARCHIVE_README.md`
- `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.json`

Text-state and smoke confirmation:

- `smoke:tester-drop` still reaches combat through the no-query public menu flow with screenshot delta 0.2518, selected-pack manifests available, 80 player-art optional-pack PNGs, 34 VFX optional-pack PNGs, and 0 console errors.
- Dev public-flow text state still reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"`, `playerArt.mode: "default"`, and `vfxArt.mode: "default"` with 0 console errors, 0 blocked Round 14 fragments, and 0 public text encoding issues.

Evolution Log:

- [x] 2026-05-12 Round 35 completed as a double-click Windows tester launcher round. External testers can now extract the zip and double-click `launch-game.cmd` to start the local HTTP server and open the full optional-pack build in their browser.

## Backlog Parking Lot

These are useful, but should not interrupt the ordered rounds above:

- Steam packaging and achievements.
- Full English localization.
- Additional weapons beyond the current 6.
- More than 3 Nightlords.
- Procedural narrative events.
- Controller rumble.
- Cloud save.
- Cosmetic skins.
- Advanced matchmaking.
