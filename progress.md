Original prompt: 你先了解这个项目的代码，检查看有什么需要修复的问题

2026-04-25

- Initialized review log.
- Identified stack: Vite + TypeScript + Phaser 3.
- Next: inspect scenes, entities, combat flow, and run static checks/tests.
- `npm run typecheck` fails with Phaser scene typing errors and literal-number assignment errors.
- `npm test` passes (59 tests), but coverage is config-only and does not exercise scenes, runtime combat flow, or item effects.
- `npm run build` succeeds outside sandbox.
- Playwright smoke test opens the page, but canvas screenshots are fully black; no `render_game_to_text` or `advanceTime` hooks are implemented, so automated runtime inspection is weak.
- Main functional findings so far:
  - Speed/attack/shield consumable timers are written but never applied in gameplay calculations.
  - Frost arena sliding logic is neutralized by per-frame velocity resets in `GameScene.updatePlayer`.
  - Type safety is effectively broken by current Phaser shim/import setup and `PlayerConfig` literal typing.

2026-04-25 follow-up fixes

- Fixed production build blockers: duplicate player buff fields and duplicate FrostArena `friction` declaration.
- Restored `npm run typecheck` by replacing the broken Phaser shim with a project-local declaration for the Phaser APIs used here and adding Vite env types.
- Hardened production exposure: `dev`/`preview` now bind to `127.0.0.1`; `render_game_to_text`, `advanceTime`, and `preserveDrawingBuffer` are dev-only.
- Fixed combat correctness:
  - Guard checks now compare player facing to the attacker direction from the player, using `GuardConfig.arc / 2` as the half-angle.
  - Enemy damage now uses each enemy kind's `EnemyConfigs[kind].attackDamage`, so archer/assassin no longer inherit raider damage.
- Added `CombatMath` pure helpers and tests for guard arc and per-enemy damage. Test count is now 64.
- Replaced `WaveManager` player `as any` injection with `setPlayer`.
- Added cleanup for GameScene, UIScene, InputManager, and VFX hit-stop timers/pools.
- Clamped `shadowStep` target position inside arena bounds.
- Validation:
  - `npm run typecheck` passes.
  - `npm test` passes: 2 files, 64 tests.
  - `npm run build` passes; Vite still warns that the Phaser bundle chunk is >500 kB.
  - `npm audit --audit-level=low` reports 0 vulnerabilities.
  - Playwright smoke test ran against Vite on port 5180; screenshots and `render_game_to_text` state show active combat with no generated error logs.
- Remaining suggestions:
  - Consider code-splitting/manual chunk configuration if the production bundle size matters.
  - Replace the remaining object-pool `as any` casts with structural helper interfaces if stricter linting is introduced.
  - If the project later installs official Phaser type declarations, compare them against `src/phaser-shim.d.ts` and remove the local shim.

2026-04-26 bundle optimization pass

- Added `vite.config.ts` with manual chunking for Phaser and a calibrated chunk warning limit.
- Moved game startup from `src/main.ts` into `src/game/bootstrap.ts`; `main.ts` now loads CSS and asynchronously imports the game bootstrap.
- Production build is now split into:
  - `index-*.js`: ~2.09 kB / ~1.07 kB gzip
  - `bootstrap-*.js`: ~62.43 kB / ~17.58 kB gzip
  - `phaser-*.js`: ~1,481.79 kB / ~339.86 kB gzip
- Added `vite.config.ts` and `vitest.config.ts` to `tsconfig.json` include so config files are typechecked.
- Validation:
  - `npm run typecheck` passes.
  - `npm test` passes: 2 files, 64 tests.
  - `npm run build` passes with no chunk-size warning.
  - `npm audit --audit-level=low` reports 0 vulnerabilities.
  - Playwright smoke test ran against Vite on port 5181; screenshots and `render_game_to_text` state show active combat with no generated error logs.
- Remaining suggestions:
  - If first-load size becomes a priority, the next meaningful optimization is evaluating Phaser custom builds or feature-level lazy loading; manual chunking mainly improves caching and keeps app code small.
  - Replace remaining object-pool `as any` casts with structural helper interfaces if stricter linting is introduced.

2026-04-26 type tightening pass

- Removed all remaining `as any` / `eslint-disable` usage from project source.
- Simplified `GameObjectPool` to rely on the shared Phaser shim instead of a local namespace declaration and unsafe casts.
- Replaced dynamic `skill${n}` / `item${n}` action strings in `GameScene` with explicit typed `InputAction[]` lists.
- Validation:
  - `rg "as any|eslint-disable|@ts-ignore" src` reports no matches.
  - `npm run typecheck` passes.
  - `npm test` passes: 2 files, 64 tests.
  - `npm run build` passes with the split chunk output intact.
  - `npm audit --audit-level=low` reports 0 vulnerabilities.
  - Playwright smoke test ran against Vite on port 5182; screenshots and `render_game_to_text` state show active combat with no generated error logs.
- Remaining suggestions:
  - If first-load size becomes a priority, evaluate Phaser custom builds or feature-level lazy loading.
  - If stricter linting is desired, add ESLint/Prettier explicitly rather than relying only on `tsc`.

2026-04-30 weapon normal attack VFX pass

- Replaced player normal attacks' direct `showSlash` usage with weapon-aware `showWeaponAttackEffect`.
- Added `WeaponAttackVfxConfigs` so sword, saber, spear, crossbow, bell, and whisk now resolve to distinct existing VFX spritesheets instead of all using the same crescent slash.
- Added a VFX asset test that requires every weapon to have a distinct normal-attack spritesheet and verifies those configs are already loaded by `AllVfxSpritesheetConfigs`.
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test` passes: 60 files, 512 tests.
  - `npm.cmd run build` passes.
  - Playwright smoke ran from temp output paths to avoid Vite reloads; sword and saber attack screenshots showed distinct effects with no console error files.

2026-04-26 player AI art pipeline pass

- Added shared player art metadata for 8 directions and the planned action frame counts.
- Added `public/assets/characters/player/player_manifest.json`; it starts empty so the game can fall back until generated art is available.
- Added `scripts/generate-player-art.mjs` plus `npm run art:player` / `npm run art:player:dry-run`.
- Added `sharp` as a dev dependency for local resize/chroma-key post-processing of generated sheets.
- Reworked `BootScene` to read the player art manifest, load generated sheets when present, and synthesize in-memory fallback frames otherwise.
- Reworked `Player` to use a sprite animation layer for 8-direction actions while preserving the existing physics container, health/resources, weapon switching, and combat state.
- Added pure tests for player art direction mapping, naming, and expected action/direction coverage.
- Validation:
  - `npm run art:player:dry-run -- --limit=2` passes and prints gpt-image-2 prompts without API calls.
  - `npm run check` passes: lint, format check, typecheck, 9 test files / 120 tests, and production build.
  - Playwright smoke tests ran against Vite on port 5195; screenshots show fallback sprite movement/attack rendering with no console error logs.
- Remaining suggestions:
  - Generate a small first batch with `npm run art:player -- --action=idle --direction=down --limit=1` before committing to the full 48-sheet pass.
  - The generated model output may still need manual selection/cleanup; the script provides chroma-key post-processing but cannot guarantee perfect frame boundaries from a single prompt.
- Follow-up after user browser check:
  - Confirmed the visible character was fallback art because `OPENAI_API_KEY` is missing and `player_manifest.json` has no generated entries.
  - Added `.env.local` / `.env` loading to `scripts/generate-player-art.mjs`.
  - Added `.env*` to `.gitignore` and committed a safe `.env.example`.
  - `npm run art:player:dry-run -- --limit=1` and `npm run lint` pass.
- Built-in imagegen pass:
  - Used Codex App built-in `image_gen` mode, not `OPENAI_API_KEY`, not OpenAI API, and not the OpenAI SDK.
  - Generated a wuxia hero source image under `C:\Users\111\.codex\generated_images\019dc7ca-b4a0-79d2-9d24-8b640c3e682b`.
  - Copied the generated source to `public/assets/characters/player/player_idle_down_source.png`.
  - The imagegen Python chroma-key helper could not run because Pillow is missing in the active Python environment, so existing project `sharp` was used for local chroma-key removal and spritesheet composition.
  - Created `player_idle_down_single.png` plus 48 action/direction spritesheets under `public/assets/characters/player/` and updated `player_manifest.json`.
  - Hid the old player weapon placeholder line so it does not overlay the generated character art.
  - Validation: `npm run typecheck`, `npm run format:check`, `npm test`, `npm run lint`, and `npm run build` pass. Playwright screenshot at `output/player-ai-art-check-5196b/shot-0.png` shows the generated hero in-game.
- Direction follow-up:
  - Marked the generated asset manifest with `rotationMode: "rotateFromDown"`.
  - Updated `Player` to use the down-facing sheet and rotate the sprite by `facing - PI / 2`, so the currently generated one-direction art visually turns with aim/movement.
  - Validation: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, and `npm run build` pass. Playwright screenshots at `output/player-rotation-check-5196/` show the generated hero facing right during dash/attack.
- Multi-view direction follow-up:
  - User clarified the desired result is directional sprite views, not planar rotation.
  - Used built-in `image_gen` to create back, right side, front-right, and back-right wuxia hero source images.
  - Rebuilt all 48 player spritesheets from true direction sources: down/front, up/back, right/side, downRight/front-three-quarter, upRight/back-three-quarter, with left variants mirrored.
  - Removed the manifest rotation mode and stopped rotating the sprite in `Player`; the displayed direction now follows movement velocity and keeps the last movement-facing when idle/dead.
  - Validation: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, and `npm run build` pass. Screenshots `output/player-3d-facing-right-5196.png` and `output/player-3d-facing-up-5196.png` show side/back views in-game.

2026-04-26 lint/format tooling pass

- Installed dev dependencies for ESLint flat config, TypeScript ESLint, Prettier, and globals.
- Added `eslint.config.js` with TypeScript recommended rules plus project rules for:
  - no explicit `any`
  - no unannotated `@ts-` comments
  - unused variable checks with `_` escape hatch
- Added `.prettierrc.json` and `.prettierignore`.
- Added npm scripts:
  - `npm run lint`
  - `npm run format`
  - `npm run format:check`

2026-04-26 player motion readability pass

- Added runtime motion accents to `Player`: alternating foot placement, sleeve/arm swing, stride bob, attack windup/lunge/recovery, visible weapon blade during light/heavy attacks, and attack-facing alignment.
- Added arrow keys as alternate movement input so WASD and arrow keys both drive movement.
- Validation so far:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run format:check -- src/entities/Player.ts src/input/InputManager.ts` passes.
  - Playwright movement and attack screenshots on Vite port 5197 show readable foot movement and attack posing with no generated console error logs.
  - `npm.cmd run check` passes: lint, format check, typecheck, 10 test files / 122 tests, and production build.
- Next suggestion: if higher-fidelity animation is desired, rebuild the actual spritesheets from direction sources using the same stride/swing timing so the limb movement is painted into the art rather than runtime accent shapes.

2026-04-26 side-walk foot readability follow-up

- User noted left/right movement still looked stiff and the feet were hard to see.
- Increased side-walk foot readability in `Player`:
  - front foot now renders above the sprite layer so it is not fully hidden by the robe.
  - side-view stride reach is wider.
  - planted feet render slightly lower, darker, wider, and more opaque; lifted feet pull upward and fade slightly.
- Added Phaser shim coverage for newly used image loading / image origin APIs so current enemy art loading typechecks.
- Validation:
  - Playwright side-walk screenshots on Vite port 5197 show visible left/right foot alternation with no generated browser error logs.
  - `npm.cmd run check` passes: lint, format check, typecheck, 10 test files / 122 tests, and production build.

2026-04-26 painted side-run art pass

- User correctly called out that the previous side-walk improvement was still programmatic image wobble, not true painted leg animation.
- Used built-in `image_gen` to create a right-facing 8-frame wuxia run spritesheet with real alternating leg poses.
- Processed the generated chroma-key sheet locally with `sharp`:
  - saved source at `output/ai-art/player/source/player_run_right_artpass_source.png`.
  - saved processed sheet at `public/assets/characters/player/player_run_right_artpass.png`.
  - mirrored it to `public/assets/characters/player/player_run_left_artpass.png`.
- Updated `player_manifest.json` so `run/right` and `run/left` load the art-pass sheets while preserving the old original sheets.
- Updated `Player` so left/right run directions skip synthetic foot/sleeve accent rectangles and rely on painted spritesheet frames.
- Fixed a blocking browser smoke issue by loading only currently available enemy directional art (`raider`) and adding missing Phaser shim image APIs.
- Validation:
  - Visually inspected the processed sheets and in-game Playwright crops at `output/player-run-right-art-5197b/` and `output/player-run-left-art-5197b/`; side running now shows painted leg-pose changes.
  - No generated browser error logs in the final right/left run smoke folders.
  - `npm.cmd run check` passes: lint, format check, typecheck, 10 test files / 122 tests, and production build.
- Next suggestion:
  - If approved visually, repeat this art-pass workflow for `run/down`, `run/up`, and the four diagonal run directions; then remove or greatly reduce synthetic run accents for all directions.

2026-04-26 female player side-run art pass

- User approved the painted side-run approach and asked for a female player version.
- Used built-in `image_gen` to generate a right-facing 8-frame female wuxia run spritesheet with real alternating leg poses.
- Processed the generated chroma-key source locally with `sharp`:
  - saved source at `output/ai-art/player/source/player_female_run_right_artpass_source.png`.
  - saved right-facing sheet at `public/assets/characters/player/player_female_run_right_artpass.png`.
  - mirrored left-facing sheet at `public/assets/characters/player/player_female_run_left_artpass.png`.
- Added `public/assets/characters/player/player_female_manifest.json` as a non-default manifest for the female side-run art pass.
- Existing male/default `player_manifest.json` was not switched to female, avoiding mixed male/female idle and attack states until the full female set is generated.
- Next suggestion:
  - Generate female `idle` side views next, then light/heavy attack side views, before wiring the female variant into the playable character selector or replacing the default player.

2026-04-26 female player side-run v2

- User noted the first female run pass did not read female enough and asked for a white/pink skirted female player.
- Regenerated with built-in `image_gen` using stronger constraints:
  - clearly female wuxia player character.
  - white and pale-pink layered martial dress/skirt.
  - visible feminine silhouette, long tied hair, pink sash/ribbons, practical combat outfit.
  - 8-frame right-facing natural run cycle with visible feet under the skirt.
- Processed and saved v2 assets:
  - source: `output/ai-art/player/source/player_female_run_right_artpass_v2_source.png`.
  - right run: `public/assets/characters/player/player_female_run_right_artpass_v2.png`.
  - left run: `public/assets/characters/player/player_female_run_left_artpass_v2.png`.
- Updated `player_female_manifest.json` to point at v2 and set `artPass` to `ai-natural-stride-v2-white-pink-skirt`.
- Validation:
  - Visually inspected v2 sheets; the white/pink skirted female read is much clearer than v1.
  - `npm.cmd run check` passes: lint, format check, typecheck, 10 test files / 122 tests, and production build.

2026-05-05 scenic landmark streaming continuation

- Wired the new dev-only `TilemapArena.preloadMapArtForTest(x, y)` helper through `GameScene.preloadMapArtForTest(...)` and `window.__inkWuxiaTest.preloadMapArt(...)`.
- This gives landmark smoke tests a deterministic way to wait for nearby streamed base/POI/prop map art before taking screenshots after teleport.
- Ran Prettier across source, root config files, and `index.html`.
- Reworked `src/phaser-shim.d.ts` event emitter callback typing to avoid explicit `any` while keeping scene event handlers assignable.
- Validation:
  - `npm run lint` passes.
  - `npm run format:check` passes.
  - `npm run typecheck` passes.
  - `npm test` passes: 2 files, 64 tests.
  - `npm run build` passes with split chunk output intact.
  - `npm audit --audit-level=low` reports 0 vulnerabilities.
  - `rg "as any|eslint-disable|@ts-ignore" src eslint.config.js` reports no matches.
  - Playwright smoke test ran against Vite on port 5183; screenshots and `render_game_to_text` state show active combat with no generated error logs.
- Remaining suggestions:
  - Consider adding a single `check` script that runs lint, format check, typecheck, tests, and build for CI-like local verification.
  - If this project will use GitHub/GitLab CI later, wire `npm run check` into CI.

2026-05-01 nun weapon attack cleanup

- User reported the nun spear attack looked different from the generated art and showed a red bar during attacks.
- Confirmed runtime was using weapon-specific art, not a generic overlay:
  - `player_nun_spear_light_attack_*_weapon_variant_anim`
  - runtime checks reported no browser errors.
- Root cause of the visible red bar: the baked spear weapon art drew bright red tassel strokes directly into every spear frame, so the game was faithfully playing a red artifact that was already inside the PNG.
- Updated `scripts/process-player-weapon-variant-baked-fullset.mjs`:
  - added `--force` regeneration support.
  - changed spear tip decoration from bright red tassel strokes to a subtle non-red spear collar.
  - bumped art pass label to `local-frame-baked-weapon-fullset-v2-clean-spear`.
- Regenerated all player weapon variant sheets with no OpenAI API, no `.env.local`, no `OPENAI_API_KEY`, and no OpenAI SDK:
  - 6 characters x 6 weapons x 6 actions x 8 directions = 1728/1728 sheets.
  - Attack coverage remains 576/576 sheets.
- Visual artifacts:
  - clean source sheet: `output/nun-attack-pose-preserve-check/nun-spear-light-attack-down-clean-sheet-x2.png`
  - clean runtime combat screenshot: `output/nun-attack-clean-runtime-check/nun-spear-attack-clean-combat.png`
  - clean crop: `output/nun-attack-clean-runtime-check/nun-spear-attack-clean-combat-crop-x4.png`
- Validation:
  - `node scripts/audit-player-weapon-art.mjs` reports 36/36 complete role+weapon pairs.
  - `npm.cmd run check` passes: lint, format check, typecheck, 60 test files / 519 tests, and production build.
- Follow-up runtime confirmation:
  - Browser/runtime matrix artifact: `output/player-weapon-attack-runtime-full-matrix-pointer/attack-runtime-full-matrix.json`.
  - Checked all 576 attack combinations: 6 characters x 6 weapons x light/heavy attack x 8 directions.
  - Result: 576/576 runtime animation keys matched the expected `player_<character>_<weapon>_<attack>_<direction>_weapon_variant_anim` key.
  - Manifest/file audit also confirmed 576 attack entries, 0 missing files, and 0 bad dimensions.

2026-05-01 weapon-integrated art inventory follow-up

- User recalled earlier player-with-weapon integrated frame sheets and asked to check before further changes.
- Confirmed existing non-baked integrated-like weapon variant files still exist under `public/assets/characters/player/weapon_variants/`.
- Inventory:
  - 46 non-baked `artpass`/`integrated` PNG files.
  - All 46 are `run` sheets.
  - 0 non-baked weapon-specific attack sheets exist in `weapon_variants`.
- Existing high-quality run examples include:
  - male/female saber, spear, staff, unarmed left/right run.
  - monk/nun saber, spear, staff, unarmed left/right run.
  - male spear 8-direction run, including `_integrated_v2` variants.
- Important regression note:
  - The later forced fullset bake rewrote `player_weapon_variants_manifest.json` to point at `*_baked_v1.png`.
  - Example: `player_monk_saber_run_right` and `player_male_spear_run_right` currently point at baked files, even though better `artpass`/`integrated` run files still exist.
  - `player_monk_sword_light_attack_right` only has a baked file; no true monk+sword integrated attack sheet was found.
- Correct next steps:
  - Restore manifest preference so existing high-quality non-baked run sheets are used before baked fallbacks.
  - Generate true weapon-integrated attack sheets for missing problem pairs, starting with `monk + sword`, instead of baking a weapon onto unarmed/fist attack frames.

2026-04-30 character-to-sect loading overlay pass

- Current user prompt: "这个游戏，在主页选人物后，进入游戏页面的选门派那里有点慢，经历约10秒的黑屏，是否做个像别的游戏，有个背景图，然后一个进度滑动条，不然玩家以为死机了"
- Added a DOM-level loading overlay (`src/game/DocumentLoadingOverlay.ts`) with a wuxia background image, status text, and progress bar so players see feedback before/during Phaser asset loading.
- Updated `CharacterSelectScene.startGame` to store the selected character, update the URL with `history.replaceState`, show the loading overlay, and start `BootScene` without a full-page reload.
- Wired `BootScene` loader progress into the overlay across the initial loader, map art dynamic load, player art dynamic load, and final scene transition; the overlay hides after `GameScene`/`UIScene` launch.
- Hardened the dev-only `window.advanceTime` hook so automated tests do not sleep the Phaser loop while Boot/GameScene is still loading.
- Validation:
  - `npm run typecheck` passes.
  - Targeted ESLint on changed files passes with one existing CSS ignore warning.
  - Targeted Prettier check on changed files passes.
  - `npm run build` passes.
  - Full-page Playwright flow on `http://127.0.0.1:5173/` shows character select, then the loading background/progress bar after clicking start, then the sect selection screen with no console errors. Artifacts: `output/loading-overlay-fullpage-5173/`.
  - `web_game_playwright_client.js` direct boot flow on `http://127.0.0.1:5173/?player=default` reaches sect selection; `state-0.json` reports `mode: "resting"` and `sect.chosen: false`; no errors file. Artifacts: `output/loading-overlay-direct-5173c/`.
- Validation caveats:
  - `npm run check` is currently blocked before this change's code by `scripts/smoke-netplay-room.mjs` redeclaring the built-in `WebSocket`.
  - Plain `npm test` runs 515/516 tests passing, with the unrelated server soak threshold failing on this machine (`averageTickDurationMs` 12.39ms vs 8ms budget).
- Next suggestions:
  - Fix or scope the `scripts/smoke-netplay-room.mjs` lint issue so `npm run check` can reach typecheck/tests/build again.
  - Consider loosening or stabilizing the room soak performance threshold if it is meant to run on shared/dev machines.

2026-05-01 randomized loading background follow-up

- User asked whether the loading background was fixed or randomly chosen from the existing background art, and said the existing background pool can be used randomly.
- Updated `DocumentLoadingOverlay` to import `ArenaBackgroundEntries` and randomly choose one existing arena background whenever the overlay starts a fresh visible loading session. The same loading session keeps one image to avoid mid-progress flicker.
- Changed the loading CSS to use `--loading-bg-url` with the previous cloud monastery URL retained as a fallback.
- Validation:
  - `npm run typecheck` passes.
  - Targeted ESLint on `src/game/DocumentLoadingOverlay.ts src/style.css` has no errors; CSS still reports the existing "ignored because no matching configuration" warning.
  - `npm run build` passes.
  - Full-page Playwright flow shows the loading overlay using a random existing background (`autumnTemple` in the captured run) and then reaching sect selection with no console/page errors. Artifacts: `output/loading-overlay-random-bg-5173/`.
  - `web_game_playwright_client.js` direct boot flow reaches sect selection; `state-0.json` reports `mode: "resting"` and `sect.chosen: false`; no errors file. Artifacts: `output/loading-overlay-random-direct-5173/`.

2026-04-26 check/CI pass

- Added `npm run check` to run the full local quality gate:
  - lint
  - format check
  - typecheck
  - tests
  - production build
- Added `.github/workflows/ci.yml` using Node 22, `npm ci`, and `npm run check`.
- Validation:
  - `npm run check` passes end-to-end.
  - Playwright smoke test ran against Vite on port 5184; screenshots and `render_game_to_text` state show active combat with no generated error logs.
- Remaining suggestions:
  - Consider adding targeted runtime/integration tests for game mechanics that are currently only smoke-tested visually, such as skill/item effects, rest-phase buff selection, and level transitions.

2026-04-26 mechanism smoke follow-up

- Inspected `output/front-smoke-mechanics` from the previous run:
  - `state-0.json` and `state-1.json` show active combat, player/enemy state updates, and no browser error files.
  - `shot-1.png` visually shows the bamboo arena, HUD, player, enemies, and action bars correctly.
- Conclusion: the mechanism test pass and browser smoke run are valid.
- Next: add more targeted tests around progression/rest mechanics so important gameplay transitions are covered by repeatable tests instead of only visual smoke checks.

2026-04-26 buff progression test pass

- Extracted player growth buff recalculation from `Player.applyBuff` into `applyBuffState` in `src/combat/PlayerProgression.ts`.
- `Player.applyBuff` now delegates to the pure helper and copies the resulting buff/multiplier/poise fields back onto the runtime player.
- Added tests for:
  - blade and qiSea multiplier accumulation from `GrowthConfig`
  - iron max-poise growth and proportional current-poise preservation
  - duplicate buff stacking without mutating the input state
- Validation:
  - `npm.cmd test -- playerProgression` passes: 16 tests.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run check` passes: lint, format check, typecheck, 80 tests, and production build.
  - `npm.cmd audit --audit-level=low` reports 0 vulnerabilities.
  - Playwright smoke test ran against Vite on port 5186; `output/front-smoke-buff` has combat screenshots/state JSON and no error logs.
- Remaining suggestions:
  - Add tests for inventory slot use/pickup edge cases next, because `Player.useItem` and `pickupItem` still contain gameplay rules with no direct coverage.
  - If keeping long-term maintainability high, consider moving inventory rules into a pure helper similar to `PlayerProgression`.

2026-04-26 inventory rules test pass

- Added `src/combat/PlayerInventory.ts` with pure inventory helpers:
  - `useInventorySlot` for slot validation, item consumption, and duplicate active-scroll prevention.
  - `pickupInventoryItem` for stacking into existing slots, filling empty slots, and reporting partial pickup counts.
- `Player.useItem` and `Player.pickupItem` now delegate to these helpers and only apply returned state when an action succeeds.
- Hardened pickup edge cases:
  - `count <= 0` is rejected so negative pickup counts cannot reduce an existing stack.
  - Large pickup counts now fill available matching stacks and empty slots instead of only adding to the first eligible slot.
- Added `src/combat/__tests__/playerInventory.test.ts` covering:
  - instant item consumption without mutating input inventory
  - empty/out-of-range slot rejection
  - active scroll duplicate-use rejection and expiry behavior
  - stacking, overflow into empty slots, full inventory, and negative pickup count rejection
- Validation:
  - `npm.cmd test -- playerInventory` passes: 8 tests.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run check` passes: lint, format check, typecheck, 88 tests, and production build.
  - `npm.cmd audit --audit-level=low` reports 0 vulnerabilities.
  - Standard Playwright smoke test ran against Vite on port 5187; `output/front-smoke-inventory` has combat screenshots/state JSON and no error logs.
  - Targeted Playwright F4 item smoke ran against Vite on port 5188; `output/front-smoke-inventory-item/state-after-f4.json` shows `attackBonusMs` active and no error logs were generated.
- Remaining suggestions:
  - Add focused tests for skill activation/cooldown rules next, especially qi cost checks, cooldown writes, and ironWall/shadowStep side effects.
  - Consider exposing item counts in `render_game_to_text` if future browser tests need to assert inventory changes without relying on screenshots.

2026-04-26 skill rules test pass

- Added `src/combat/PlayerSkills.ts` with pure skill helpers:
  - `castSkillState` validates skill slot, cooldown, and qi cost, then returns updated qi/cooldown state.
  - `castSkillState` also writes pure-state side effects for `ironWall` and `shadowStep`.
  - `getShadowStepTarget` calculates the fixed-distance target and clamps it inside arena padding.
- Updated `GameScene.castSkill` to delegate validation/resource/cooldown writes to `castSkillState`; Phaser-specific VFX, audio, camera, damage scheduling, and movement execution remain in the scene.
- Added `src/combat/__tests__/playerSkills.test.ts` covering:
  - successful qi consumption and cooldown writes
  - invalid slot, active cooldown, and insufficient qi rejection
  - ironWall duration state
  - shadowStep invulnerability state
  - no mutation of input skill state
  - shadowStep target movement and arena clamp behavior
- Validation:
  - `npm.cmd test -- playerSkills` passes: 9 tests.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run check` passes: lint, format check, typecheck, 97 tests, and production build.
  - `npm.cmd audit --audit-level=low` reports 0 vulnerabilities.
  - Standard Playwright smoke test ran against Vite on port 5189; `output/front-smoke-skills` has combat screenshots/state JSON and no error logs.
  - Targeted Playwright skill smoke ran against Vite on port 5190:
    - Digit4 activates ironWall (`ironWallMs` changed from 0 to ~1750ms).
    - Digit2 performs shadowStep (player moved from roughly `0,120` to `-130.7,46.5`) and qi dropped from ~70.5 to ~15.9.
    - `output/front-smoke-skill-actions` has screenshots/state JSON and no error logs.
- Remaining suggestions:
  - Add pure tests for attack/combo/counter damage calculation next; `GameScene.playerAttack` still mixes combo state, cooldown writes, counter bonus, active buffs, and hit resolution setup.
  - Consider exposing skill cooldown ratios in `render_game_to_text` if future browser tests need to assert cooldown UI without reading screenshots.

2026-04-26 attack rules test pass

- Added `src/combat/PlayerAttack.ts` with pure attack helpers:
  - `getNextComboCount` handles combo window continuation/reset and max combo behavior.
  - `getComboDamageBonus` clamps combo damage lookup.
  - `getCounterDamageBonus` applies counter-window bonus.
  - `buildPlayerAttack` returns updated combo/cooldown/window state and a fully multiplier-adjusted `AttackSpec`.
- Updated `GameScene.playerAttack` to delegate combo/cooldown/damage math to `buildPlayerAttack`; Phaser-specific velocity, VFX, audio, hit resolution, and delayed state reset remain in the scene.
- Added `src/combat/__tests__/playerAttack.test.ts` covering:
  - combo continuation, expiry, and max-count reset
  - combo bonus clamping
  - counter-window bonus expiry
  - light/heavy cooldown writes
  - counter + combo + growth + attack scroll multiplier stacking
  - weapon-specific attack spec selection
  - no mutation of input attack state
- Validation:
  - `npm.cmd test -- playerAttack` passes: 10 tests.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run check` passes: lint, format check, typecheck, 107 tests, and production build.
  - `npm.cmd audit --audit-level=low` reports 0 vulnerabilities.
  - Standard Playwright smoke test ran against Vite on port 5191; `output/front-smoke-attack` has combat screenshots/state JSON and no error logs.
  - Targeted Playwright attack-hit smoke ran against Vite on port 5192:
    - Script moved toward the nearest enemy, aimed, and performed a left-click attack.
    - Enemy state confirmed damage from `health: 46` to `health: 31` and poise from `42` to `26.9`.
    - `output/front-smoke-attack-hit` has screenshots/state JSON and no error logs.
- Remaining suggestions:
  - Add focused pure tests around enemy AI/attack scheduling next; `GameScene.updateEnemies` still contains archer kiting, assassin flanking, boss summoning, windup/strike/recover transitions, and projectile-like archer damage behavior in one large method.
  - Consider splitting enemy behavior into small pure decision helpers before attempting heavier integration tests.

2026-04-26 review pass

- Current quality gate passes:
  - `npm.cmd run check` passes: lint, format check, typecheck, 107 tests, and production build.
  - `npm.cmd audit --audit-level=low` reports 0 vulnerabilities.
  - Desktop Playwright smoke against Vite port 5193 generated combat screenshots/state JSON with no browser error logs.
- New findings to consider:
  - `GameScene.updatePlayer` regenerates qi/poise by a fixed amount per frame instead of scaling by `delta`, so regeneration varies by FPS.
  - `InputManager.isGamepadDash` returns held state, while keyboard dash uses `justDown`; holding the gamepad dash button can chain dashes after each dash lock ends.
  - 390px mobile viewport shows bottom skill bar, item bar, and help text overlapping; see `output/front-mobile-review-5194/mobile-390x720.png`.
  - `window.advanceTime` currently waits in real time instead of deterministic Phaser stepping, so browser tests are useful smoke checks but not fully deterministic.
- Suggested next fixes:
  - Pass `delta` into `updatePlayer` and make regeneration time-based, with focused tests around regen math.
  - Add edge-trigger helpers for gamepad buttons used as one-shot actions.
  - Make the HUD bottom bars responsive on narrow widths, either by stacking rows or hiding/minimizing help text during combat.

2026-04-26 follow suggested fixes

- Fixed time-based resource regeneration:
  - Added `src/combat/PlayerResources.ts` with `applyPlayerRegeneration`.
  - `GameScene.updatePlayer` now passes `delta` and regenerates qi/poise using frame-scaled time.
  - Added `src/combat/__tests__/playerResources.test.ts` covering delta scaling, qi regen multiplier, and caps.
- Fixed gamepad dash repeat:
  - `InputManager.isGamepadDash` now returns true only on the press edge and resets state on connect/disconnect.
- Fixed narrow HUD overlap:
  - `UIScene.layout` now stacks skill and item bars on narrow screens and hides the help strip there.
  - Verified with a 390x720 screenshot at `output/front-mobile-fixes-5195/mobile-390x720.png`.
- Validation:
  - `npm.cmd test -- playerResources` passes: 3 tests.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run check` passes: lint, format check, typecheck, 110 tests, and production build.
  - `npm.cmd audit --audit-level=low` reports 0 vulnerabilities.
  - Desktop Playwright smoke against Vite port 5195 generated combat screenshots/state JSON with no browser error logs.
  - Mobile 390x720 Playwright screenshot/state capture completed with no browser errors.
- Remaining suggestions:
  - `window.advanceTime` is still real-time waiting, not deterministic Phaser stepping.
  - Enemy AI in `GameScene.updateEnemies` remains the next large candidate for pure helper extraction and targeted tests.

2026-04-26 deterministic advance / enemy AI pass

- Replaced dev `window.advanceTime` real-time waiting with manual Phaser stepping:
  - The first `advanceTime` call sleeps Phaser's automatic loop.
  - Subsequent calls advance the game with fixed 60fps-sized `Game.step(time, delta)` slices.
  - Browser smoke on port 5196 completed much faster than the previous real-time loop, and `state-0.json` to `state-1.json` show gameplay state advancing without browser error logs.
- Extracted testable enemy AI decisions into `src/combat/EnemyAI.ts`:
  - Boss phase selection and one-time add summon.
  - Assassin stealth alpha decision.
  - Archer retreat and reverse movement behavior.
  - Raider flank movement, enemy poise regen, raider feint probability, and boss shockwave probability.
- Updated `GameScene.updateEnemies` to delegate those decisions while keeping Phaser-specific spawning, tweens, velocity writes, and combat resolution in the scene.
- Added `src/combat/__tests__/enemyAI.test.ts` with 7 focused tests.
- Validation:
  - `npm.cmd test -- enemyAI` passes: 7 tests.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run check` passes: lint, format check, typecheck, 117 tests, and production build.
  - `npm.cmd audit --audit-level=low` reports 0 vulnerabilities.
  - Playwright smoke against Vite port 5196 generated combat screenshots/state JSON and no error logs; visually inspected `output/front-smoke-advance-ai-5196/shot-1.png`.
- Remaining suggestions:
  - Consider a Playwright scenario that deliberately reaches level 2/Boss to exercise archer, assassin, and boss behaviors in-browser.
  - If deterministic browser tests need to cover hit-stop-heavy combat, consider replacing `VFXManager.hitStop`'s raw `window.setTimeout` with a test-friendly timer path.

2026-04-26 level 2 / boss browser scenario pass

- Added a dev-only browser test API:
  - `window.__inkWuxiaTest.startWave(levelNumber, waveNumber)` restarts directly into a chosen level/wave.
  - `window.__inkWuxiaTest.setBossHealth(health)` lets browser smoke tests force Boss phase transitions.
  - Verified production build output does not contain `__inkWuxiaTest`.
- Added runtime support for direct wave spawning:
  - `WaveManager.spawnWave(waveNumber)` now underpins both normal `spawnNextWave` and test wave starts.
  - `WaveManager.initLevel` now clamps saved level indexes.
  - `GameScene.create` resets per-run state before reinitializing, which also makes scene restarts safer.
- Fixed a small visual regression found during inspection:
  - `GameScene.updatePlayer` again writes `player.body.setRotation(player.facing)`, so the player container tracks aim direction.
- Expanded `render_game_to_text` for browser assertions:
  - Enemy entries now include `alpha`.
  - Boss text state now includes `state`.
- Browser scenario validation on Vite port 5197:
  - Jumped to level 2 wave 1 and confirmed frost arena plus archer enemies.
  - Jumped to level 2 wave 2 and confirmed early assassin stealth alpha below 1.
  - Advanced level 2 wave 2 and confirmed assassins remained active.
  - Jumped to level 2 wave 4 and confirmed Boss phase 1.
  - Forced Boss health to phase 2 and confirmed one raider add was summoned.
  - Artifacts: `output/front-smoke-level2-boss-5197/`.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd test -- enemyAI playerResources` passes: 10 focused tests.
  - `npm.cmd run check` passes: lint, format check, typecheck, 120 tests, and production build.
  - `npm.cmd audit --audit-level=low` reports 0 vulnerabilities.
- Remaining suggestions:
  - Consider making the level 2 / Boss smoke script a reusable repo script if Playwright becomes a project dev dependency.
  - Replace `VFXManager.hitStop` raw `window.setTimeout` if future deterministic browser tests need hit-stop timing assertions.

2026-04-26 deterministic hit-stop pass

- Replaced `VFXManager.hitStop` raw `window.setTimeout` with a Phaser `TimerEvent`:
  - Existing hit-stop timers are removed before scheduling a new one.
  - The restore timer uses inverse timer scaling so an 80ms hit-stop restores after 80ms of unscaled manual `advanceTime`, even while the scene clock is slowed.
  - Invalid/zero hit-stop scales are clamped so restoration can still advance.
- Added `src/vfx/HitStop.ts` with pure timing helpers and `src/vfx/__tests__/hitStop.test.ts`.
- Added dev-only browser assertions for hit-stop timing through `window.__inkWuxiaTest`:
  - Triggered hit-stop at 0.15 scale.
  - Verified timeScale stayed 0.15 after 50ms manual advance.
  - Verified timeScale restored to 1 after 100ms manual advance.
  - Artifacts: `output/front-smoke-hitstop-direct-5198/`.
- Validation:
  - `npm.cmd test -- hitStop` passes: 2 tests.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run check` passes: lint, format check, typecheck, 122 tests, and production build.
  - `npm.cmd audit --audit-level=low` reports 0 vulnerabilities.
  - Standard Playwright smoke on port 5198 generated screenshots/state JSON and no browser error logs.
  - Direct hit-stop Playwright check on port 5198 passed and no browser errors were logged.
  - Production build output does not contain the `__inkWuxiaTest` global.
- Remaining suggestions:
  - Consider moving the ad hoc Playwright smoke snippets into versioned scripts once Playwright is an official dev dependency.
  - If production bundle hygiene becomes important, test-only no-op class methods could be hidden behind a separate dev-only module.

2026-04-26 enemy AI art pass

- Used the Codex App built-in image generation path for five enemy source images: raider, brute, archer, assassin, and boss. No `OPENAI_API_KEY`, `.env.local`, API call, or OpenAI SDK path was used.
- Saved original generated source copies under `public/assets/characters/enemies/source/` and `output/ai-art/enemies/source/`.
- Removed chroma-key backgrounds locally with the installed `imagegen` helper, then resized/fit the final transparent PNGs to 128x128 under `public/assets/characters/enemies/`.
- Added `src/assets/EnemyArt.ts`, preloaded enemy images in `BootScene`, and updated `Enemy` to render generated enemy art when the texture exists while keeping the old geometric fallback.
- Validation:
  - Final PNGs have transparent corners and alpha coverage checks passed.
  - `npm.cmd run typecheck` passes.
- `npm.cmd run build` passes.

- Playwright smoke against Vite port 5200 shows generated raider art in level 1 and generated brute/archer/assassin/boss art through level 2 direct-wave screenshots.
- Remaining suggestions:
  - If enemy movement art becomes a priority, generate directional or small animated sheets next; the current pass is single-image enemy art integrated into the existing rotation-based enemy container.

2026-04-26 enemy directional art correction

- Fixed the single-image rotation issue called out during review:
  - Generated 8-direction sheets for raider, brute, archer, assassin, and boss through the Codex App built-in image generation path only.
  - Post-processed sheets locally with chroma-key removal and connected-component extraction so each final frame is a clean 128x128 transparent PNG.
  - Added directional enemy art metadata and angle-to-direction mapping.
  - Updated `Enemy.setFacing()` so generated enemy sprites swap 8-direction textures and stay screen-upright; only the warning arc rotates with attack facing.
  - Expanded enemy directional art preloading to all five enemy kinds.
- Validation:
  - `output/enemy-directional-preview.png` visually confirms all five enemies have 8 upright directions.
  - Alpha checks confirmed transparent corners and non-empty visible coverage for all 40 direction PNGs.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run format:check` passes.
  - Playwright smoke on port 5200 confirms level 1 raiders, level 2 brute/archer/assassin waves, and the boss wave render with directional art instead of rotated single images or geometric fallback.

2026-04-26 generated bamboo arena background integration

- Added generated built-in image asset at `public/assets/backgrounds/wuxia-bamboo-arena-bg.png`.
- Added `src/assets/BackgroundArt.ts` with the bamboo background key, URL, and generated dimensions.
- Updated `BootScene` to preload the generated bamboo arena background.
- Updated `BambooArena` to draw the generated image as the arena base layer and removed the old random bamboo overlay so the generated art remains readable during combat.
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - Playwright smoke against Vite port 5210 generated gameplay screenshots/state JSON with no browser error logs; visually inspected `output/background-apply-check-5210/shot-1.png` and confirmed the generated bamboo arena background is visible behind player/enemy sprites.

2026-04-26 background reserve art batch

- Generated reserve arena backgrounds with Codex App built-in imagegen / gpt-image-2 only; no OpenAI API key, SDK, or `.env.local` was used.
- Saved 16 reserve backgrounds under `public/assets/backgrounds/reserve/` and documented them in `public/assets/backgrounds/reserve/manifest.json`.
- Themes now covered: forge, lotus marsh, ancient tomb cavern, cloud monastery, desert border pass, rainy canal town, autumn temple, snow lake, peach blossom valley, night market dock, moonlit rooftops, thunder cliff, burned bamboo trap, white jade palace, poison miasma swamp, and star observatory.
- Excluded unrelated character-sheet outputs that appeared in the shared Codex generated-images directory while copying.
- Validation:
  - Parsed `manifest.json`, verified all 16 referenced files exist, and checked recorded dimensions against actual PNG metadata.
  - Created review contact sheet at `output/background-reserve-review/reserve-contact-16.png`.

2026-04-26 green mountain / clear water background expansion

- User noted some reserve backgrounds leaned too western/dark; generated a brighter Chinese shan shui / Jiangnan / green landscape expansion batch with built-in imagegen / gpt-image-2 only.
- Added 10 new reserve backgrounds under `public/assets/backgrounds/reserve/`:
  - karst riverbank, tea mountain terrace, Huizhou waterside courtyard, waterfall mountain pool, riverside academy, rice terrace village, Suzhou classical garden, Taoist pine-cloud platform, river-bend reed island, and West Lake causeway.
- Excluded unrelated green-screen character outputs that appeared in the shared Codex generated-images directory while copying.
- Updated `public/assets/backgrounds/reserve/manifest.json`; total reserve background count is now 26.
- Validation:
  - Parsed `manifest.json`, verified all 26 referenced files exist, and checked recorded dimensions against actual PNG metadata.
  - Created review contact sheet at `output/background-reserve-review/reserve-contact-26.png`.

2026-04-26 background pool gameplay integration

- Applied generated backgrounds into gameplay rather than leaving them as reserve-only files:
  - `src/assets/BackgroundArt.ts` now registers the bamboo background plus all 26 reserve backgrounds as loadable Phaser texture entries.
  - `BootScene` preloads every registered arena background.
  - `Arena` now has a shared generated-background drawing helper.
  - `BambooArena` and `FrostArena` accept a configured background id.
  - `LevelConfig` now includes `background`.
  - Level 1 uses `karstRiverbank`; level 2 uses `snowMoonLake`.
  - `render_game_to_text` includes the current `background` id for browser verification.
- Added `src/assets/__tests__/backgroundArt.test.ts`.
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - `npm.cmd test -- backgroundArt` passes.
  - `npm.cmd test` passes: 11 files, 127 tests.
  - Playwright smoke on Vite port 5220 confirmed level 1 state includes `background: "karstRiverbank"` and screenshot shows the green riverbank arena.
  - Direct browser check on Vite port 5220 confirmed level 2 state includes `background: "snowMoonLake"` and screenshot shows the snowy lake arena.

2026-04-26 female player 8-direction run art pass

- Continued the female player white/pink skirt art pass after the side-run v2 pass.
- Processed newly generated chroma-key sheets into transparent 1024x128 spritesheets:
  - `player_female_run_down_artpass_v2.png`
  - `player_female_run_up_artpass_v2.png`
  - `player_female_run_down_right_artpass_v2.png`
  - `player_female_run_up_right_artpass_v2.png`
- Mirrored the right diagonal sheets frame-by-frame, preserving animation order:
  - `player_female_run_down_left_artpass_v2.png`
  - `player_female_run_up_left_artpass_v2.png`
- Updated `public/assets/characters/player/player_female_manifest.json` to cover all 8 run directions in the same order as `PlayerDirections`.
- Added a non-default browser preview path: `?player=female` loads `player_female_manifest.json`, while the default game still uses the original player manifest.
- Added manifest-driven painted run direction tracking so fully painted run cycles skip the synthetic rectangle foot/sleeve accents; the female manifest marks all 8 run directions as painted.
- Saved generated source copies under `output/ai-art/player/source/` and created a review contact sheet at `output/ai-art/player/review/player_female_run_v2_contact.png`.
- Validation:
  - Confirmed all 8 female run entries are 1024x128 PNGs with alpha, transparent corners, and plausible subject coverage.
  - Playwright client smoke on Vite port 5197 with `?player=female` completed with no browser error logs.
  - Clean per-direction Playwright screenshots on port 5197 confirmed movement velocities for all 8 directions and visually showed front/back/side/diagonal female run views. Artifacts: `output/female-player-direction-preview-clean-5197/`.
  - `npm.cmd run check` passes: lint, format check, typecheck, 124 tests, and production build.
- Remaining suggestions:
  - Generate matching female idle and attack sheets before switching the default gameplay manifest to the female player, so idle/run/attack do not mix different character designs.
  - Next art target should be female idle in all 8 directions, followed by light/heavy attack actions so the female player can become the default without visual swapping.

2026-04-26 female player idle fallback fix

- Fixed the visible bug where `?player=female` showed a female run cycle while moving but fell back to the old black/red geometric placeholder when idle.
- Built 8 derived female idle spritesheets from the existing v2 female run art, preserving the same white/pink skirt silhouette and direction views:
  - `player_female_idle_down_artpass_v2.png`
  - `player_female_idle_down_right_artpass_v2.png`
  - `player_female_idle_right_artpass_v2.png`
  - `player_female_idle_up_right_artpass_v2.png`
  - `player_female_idle_up_artpass_v2.png`
  - `player_female_idle_up_left_artpass_v2.png`
  - `player_female_idle_left_artpass_v2.png`
  - `player_female_idle_down_left_artpass_v2.png`
- Updated `player_female_manifest.json` so female preview now has both idle and run entries for all 8 directions.
- Validation:
  - Confirmed every female idle sheet is 512x128 PNG with alpha and transparent corners.
  - Playwright idle/regression preview on Vite port 5197 showed initial idle, moving right, and stopped-after-run all using the same female character style. Artifact: `output/female-player-idle-fix-5197/idle-fix-contact.png`.
  - `npm.cmd run check` passes: lint, format check, typecheck, 124 tests, and production build.
- Remaining suggestions:
  - Replace these derived idle sheets with a dedicated generated idle art pass later for more graceful breathing, hair, sleeve, and skirt motion.
  - Female attack sheets are still needed before making the female player the default gameplay character.

2026-04-26 female player remaining-action fallback fix

- Fixed the same female-preview fallback issue for non-run/non-idle states:
  - `hurt` and `stagger` now use female sheets instead of the old black/red fallback.
  - `qi` / skill casting and light attack now use female `lightAttack` sheets.
  - Heavy attack now uses female `heavyAttack` sheets.
  - Death now uses female `death` sheets.
- Built derived female sheets for all 8 directions and all remaining actions:
  - `player_female_light_attack_*_artpass_v2.png`
  - `player_female_heavy_attack_*_artpass_v2.png`
  - `player_female_hurt_*_artpass_v2.png`
  - `player_female_death_*_artpass_v2.png`
- Updated `player_female_manifest.json` to include all 48 expected action/direction entries.
- Added dev-only `window.__inkWuxiaTest.setPlayerState(...)` and `GameScene.setPlayerStateForTest(...)` so browser screenshots can force player animation states. Verified production bundle does not contain `__inkWuxiaTest` or `setPlayerState`.
- Validation:
  - Validated all 48 female manifest entries have the expected 128px frame dimensions, alpha channels, and transparent corners.
  - Playwright forced-state preview on Vite port 5197 confirmed idle, skill/qi, light attack, heavy attack, hurt, stagger, and death all show the female player, not the old fallback. Artifact: `output/female-player-all-action-fallback-fix-5197/all-action-contact.png`.
  - `npm.cmd run check` passes: lint, format check, typecheck, 124 tests, and production build.
- Remaining suggestions:
  - These remaining action sheets are derived consistency placeholders. Generate dedicated female attack/hurt/death art passes later for more expressive combat poses.

2026-04-26 enemy 8-direction run animation pass

- Continued the enemy art work using Codex App built-in imagegen / gpt-image-2 only; no `OPENAI_API_KEY`, `.env.local`, OpenAI API call, or OpenAI SDK path was used.
- Generated missing run master sheets:
  - `public/assets/characters/enemies/run-sheets/enemy_assassin_run_sheet.png`
  - `public/assets/characters/enemies/run-sheets/enemy_boss_run_sheet.png`
- Processed all five enemy run master sheets into transparent 4-frame spritesheets for all 8 directions:
  - `enemy_<kind>_run_down.png`
  - `enemy_<kind>_run_down_right.png`
  - `enemy_<kind>_run_right.png`
  - `enemy_<kind>_run_up_right.png`
  - `enemy_<kind>_run_up.png`
  - `enemy_<kind>_run_up_left.png`
  - `enemy_<kind>_run_left.png`
  - `enemy_<kind>_run_down_left.png`
- Added `output/process-enemy-run-sheets.mjs` to remove the chroma key, identify the 20 run poses as connected components, mirror left-facing directions, and build a review sheet at `output/enemy-run-preview.png`.
- Updated enemy runtime rendering:
  - `EnemyArt.ts` now exposes run spritesheet keys, URLs, frame size, frame count, frame rate, and animation keys.
  - `BootScene` preloads enemy run spritesheets and creates looping run animations.
  - `Enemy` now uses a Phaser `Sprite`; moving chase/retreat/strike states play the run animation for the current direction, while idle/windup/recover/stagger states use the static upright directional frame.
- Fixed a concurrent background-module compatibility issue that blocked dev-server smoke tests:
  - `BootScene` now preloads `ArenaBackgroundEntries`.
  - `BambooArena` now uses `getArenaBackground(DefaultBambooArenaBackgroundId)` instead of removed single-background exports.
- Validation:
  - Alpha/dimension script confirmed all 40 enemy run spritesheets are 512x128 PNGs with transparent corners and non-empty coverage.
  - Playwright client smoke on Vite port 5200 generated level 1 combat screenshots with no new browser errors.
  - Direct browser previews on Vite port 5200 confirmed raiders, brute/archer, assassins, and boss render with upright multi-direction run art. Artifacts: `output/enemy-run-level-preview-ready-5200/`.
  - `npm.cmd run check` passes: lint, format check, typecheck, 10 test files / 124 tests, and production build.

2026-04-27 expanded Chinese wuxia enemy roster pass

- Added four new enemy archetypes with Codex App built-in imagegen / gpt-image-2 only; no `OPENAI_API_KEY`, `.env.local`, OpenAI API call, or OpenAI SDK path was used:
  - `fallenMonk` / 破戒僧: tattered ochre monk robes, prayer beads, monk spade.
  - `rogueSwordsman` / 武林败类: torn sect robe, broken-token rogue swordfighter.
  - `flowerThief` / 采花贼: masked fan-and-dagger light-footed rogue, kept non-sexualized.
  - `wuxingAcolyte` / 五行术士: talisman / bell / wooden-sword Daoist-style enemy with five-element color accents.
- For each new enemy, generated and saved:
  - 8-direction static source sheet under `public/assets/characters/enemies/sheets/`.
  - 5-direction x 4-frame run master sheet under `public/assets/characters/enemies/run-sheets/`.
  - matching source copies under `output/ai-art/enemies/sheets/` and `output/ai-art/enemies/run-sheets/`.
- Added `output/process-enemy-direction-sheets.mjs` and extended `output/process-enemy-run-sheets.mjs` so camelCase enemy kinds are processed into snake_case asset filenames.
- Produced final transparent runtime assets:
  - 32 new static direction PNGs: `enemy_<kind>_<direction>.png`.
  - 32 new 4-frame run spritesheets: `enemy_<kind>_run_<direction>.png`.
  - Review sheets: `output/enemy-directional-expanded-preview.png` and `output/enemy-run-preview.png`.
- Runtime/code changes:
  - `EnemyKind`, `EnemyConfigs`, and `Levels` now include the four new enemy types.
  - `EnemyArt.ts` now uses snake_case texture keys/URLs so camelCase kinds load correctly.
  - `EnemyAI.ts` lets `wuxingAcolyte` kite like an archer and gives `rogueSwordsman` / `flowerThief` feint behavior.
  - `Enemy.ts` assigns fallback physics/visual proportions for the new archetypes.
  - `GameScene` lets `flowerThief` retreat after a strike like assassin.
- Validation:
  - Alpha/dimension script confirmed all 64 new runtime PNGs have transparent corners, correct dimensions, and visible coverage.
  - `npm.cmd run check` passes: lint, format check, typecheck, 10 test files / 124 tests, and production build.
  - Browser smoke on Vite port 5200 showed new enemies in bamboo/frost waves with no browser errors. Artifacts: `output/enemy-expanded-preview-5200b/`.

2026-04-26 player weapon variant art batch

- User requested both existing player characters with dao saber art and bare-handed/unarmed art, because the current male and female character art both read as sword users.
- Generated four right-facing side-run 8-frame source sheets with Codex App built-in imagegen / gpt-image-2 only:
  - male black-robed player with a broad curved dao saber
  - male black-robed player unarmed with empty fists
  - female white/pink skirt player with a broad curved dao saber
  - female white/pink skirt player unarmed with empty fists
- Saved generated source copies under `output/ai-art/player/source/`.
- Post-processed the sheets into transparent 1024x128 spritesheets under `public/assets/characters/player/weapon_variants/`, and mirrored each right-facing sheet to a left-facing sheet:
  - `player_male_saber_run_right_artpass_v1.png`
  - `player_male_saber_run_left_artpass_v1.png`
  - `player_male_unarmed_run_right_artpass_v1.png`
  - `player_male_unarmed_run_left_artpass_v1.png`
  - `player_female_saber_run_right_artpass_v1.png`
  - `player_female_saber_run_left_artpass_v1.png`
  - `player_female_unarmed_run_right_artpass_v1.png`
  - `player_female_unarmed_run_left_artpass_v1.png`
- Added `public/assets/characters/player/weapon_variants/player_weapon_variants_manifest.json` for review/lookup.
- Created review contact sheet: `output/ai-art/player/review/player_weapon_variants_side_run_v1_contact.png`.
- Validation:
  - Verified all 8 weapon variant spritesheets are 1024x128 PNGs with alpha, transparent corners, and plausible visible pixel coverage.
  - `npm.cmd run check` passes: lint, format check, typecheck, 124 tests, and production build.
- Remaining suggestions:
  - This pass covers left/right side-run weapon variant images. Next art pass should expand saber and unarmed to the full 8 directions and then generate attack/idle/hurt/death variants before wiring weapon switching directly into gameplay.

2026-04-26 player staff and spear weapon variant art batch

- User requested staff and spear variants for both existing player characters.
- Generated four right-facing side-run 8-frame source sheets with Codex App built-in imagegen / gpt-image-2 only:
  - male black-robed player with long wooden staff
  - male black-robed player with Chinese qiang spear / red tassel spear
  - female white/pink skirt player with long wooden staff
  - female white/pink skirt player with Chinese qiang spear / red tassel spear
- Saved generated source copies under `output/ai-art/player/source/`.
- Post-processed the sheets into transparent 1024x128 spritesheets under `public/assets/characters/player/weapon_variants/`, and mirrored each right-facing sheet to a left-facing sheet:
  - `player_male_staff_run_right_artpass_v1.png`
  - `player_male_staff_run_left_artpass_v1.png`
  - `player_male_spear_run_right_artpass_v1.png`
  - `player_male_spear_run_left_artpass_v1.png`
  - `player_female_staff_run_right_artpass_v1.png`
  - `player_female_staff_run_left_artpass_v1.png`
  - `player_female_spear_run_right_artpass_v1.png`
  - `player_female_spear_run_left_artpass_v1.png`
- Updated `public/assets/characters/player/weapon_variants/player_weapon_variants_manifest.json`; it now tracks 16 side-run weapon variant entries: male/female x saber/unarmed/staff/spear x left/right.
- Created updated review contact sheet: `output/ai-art/player/review/player_weapon_variants_side_run_v2_contact.png`.
- Validation:
  - Verified all 16 weapon variant spritesheets are 1024x128 PNGs with alpha, transparent corners, and plausible visible pixel coverage.
  - `npm.cmd run check` passes: lint, format check, typecheck, 124 tests, and production build.
- Note:
  - Staff/spear are long weapons, so post-processing preserves character size and allows the farthest weapon tips to crop slightly inside the 128px frame. This keeps the playable sprite readable instead of shrinking the whole character.
- Remaining suggestions:
  - Expand all four weapon families (saber, unarmed, staff, spear) to 8 directions and then generate idle/attack/hurt/death variants before wiring them into live weapon switching.

2026-04-27 background time-of-day cycle pass

- Added five-stage arena time progression for generated backgrounds:
  - dawn / noon / dusk / night / deepNight.
  - Combat advances every 18 seconds and crossfades background frames over 1.2 seconds.
  - Noon reuses the original background; dawn, dusk, night, and deepNight use generated local WebP variants under `public/assets/backgrounds/time/`.
- Added dev-only `window.__inkWuxiaTest.setTimeOfDay(...)` so browser checks can force each time frame without waiting through combat.
- `render_game_to_text` now reports readable UTF-8 time labels: 破晓, 正午, 黄昏, 夜晚, 深夜.
- Validation:
  - `npm.cmd run format:check -- src/assets/BackgroundArt.ts src/game/bootstrap.ts src/scenes/GameScene.ts` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test -- backgroundArt` passes.
  - `npm.cmd test` passes: 11 files / 128 tests.
  - `npm.cmd run lint` passes.
  - `npm.cmd run build` passes.
  - Playwright client smoke on Vite port 5231 completed with no browser errors.
  - Forced time-of-day browser verification captured all five states with no errors; contact sheet: `output/background-time-forced-5231/contact.png`.
- Remaining suggestions:
  - If deepNight feels too dark after playtesting, raise only the deepest variant brightness slightly while keeping the purple-blue night mood.
    2026-04-27 monastic player character art pass
- Added two new player-role art sets for future sect selection:
  - Shaolin monk: `player_monk_manifest.json`.
  - Buddhist nun: `player_nun_manifest.json`.
- Both manifests include all 48 expected player entries: 6 actions x 8 directions, 128px frame size.
- Both manifests mark all 8 run directions as painted run cycles, built from Codex App built-in imagegen / gpt-image-2 sources and local `sharp` post-processing.
- Added preview query routing:
  - `?player=monk`
  - `?player=nun`
- Added monastic side-run weapon variant preview assets under `public/assets/characters/player/weapon_variants/`:
  - monk/nun x saber/unarmed/staff/spear x left/right.
- Added `scripts/process-monastic-player-art.mjs` to copy the built-in imagegen outputs, remove chroma key, extract/derive spritesheets, update manifests, and produce review contact sheets.
- Review sheets:
  - `output/ai-art/player/review/player_monk_run_v1_contact.png`
  - `output/ai-art/player/review/player_monk_all_actions_v1_contact.png`
  - `output/ai-art/player/review/player_nun_run_v1_contact.png`
  - `output/ai-art/player/review/player_nun_all_actions_v1_contact.png`
  - `output/ai-art/player/review/player_monastic_weapon_variants_side_run_v1_contact.png`
- Validation:
  - Manifest asset audit passes: both manifests have 48 entries, no missing files, correct dimensions, transparent corners, and no empty sheets.
  - `npm.cmd test -- playerArt` passes: 5 tests.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd test` passes: 14 files / 140 tests.
  - `npm.cmd run build` passes.
- Local dev server started on `http://127.0.0.1:5211/`; `?player=monk` and `?player=nun` return HTTP 200.
- Continuation:
  - Added `PlayerArtVariants` / `getPlayerArtVariant()` as the central registry for default, female, monk, and nun manifests so future sect selection can consume a data list instead of hard-coded URL branching.
  - Runtime Chrome headless smoke entered combat for both `?player=monk` and `?player=nun`, moved right, captured screenshots, and saved state JSON under `output/monastic-player-runtime-check-5211/`.
  - Runtime artifacts:
    - `output/monastic-player-runtime-check-5211/monk-combat.png`
    - `output/monastic-player-runtime-check-5211/monk-state.json`
    - `output/monastic-player-runtime-check-5211/nun-combat.png`
    - `output/monastic-player-runtime-check-5211/nun-state.json`
  - Full validation after the registry/runtime pass:
    - `npm.cmd run lint` passes.
    - `npm.cmd run format:check` passes.
    - `npm.cmd run typecheck` passes.
    - `npm.cmd test` passes: 18 files / 162 tests.
    - `npm.cmd run build` passes.

2026-04-27 default male all-direction run art pass

- User noted the default male player's up/down movement did not read as running strongly enough.
- Used Codex App built-in imagegen / gpt-image-2 only, with no API key, no `.env.local`, no OpenAI API calls, and no SDK installation.
- Generated five true painted 8-frame male run source sheets:
  - down/front
  - downRight/front three-quarter
  - right/side
  - upRight/back three-quarter
  - up/back
- Added `scripts/process-default-player-run-artpass.mjs` to copy the generated source images, remove chroma key, extract 8 frames, mirror left-facing directions, write 128px runtime spritesheets, update the default male manifest, and produce a contact sheet.
- Wrote all 8 runtime run sheets:
  - `player_run_down_artpass_v2.png`
  - `player_run_down_right_artpass_v2.png`
  - `player_run_right_artpass_v2.png`
  - `player_run_up_right_artpass_v2.png`
  - `player_run_up_artpass_v2.png`
  - `player_run_up_left_artpass_v2.png`
  - `player_run_left_artpass_v2.png`
  - `player_run_down_left_artpass_v2.png`
- Updated `player_manifest.json` so all 8 run directions use `artPass: ai-natural-stride-v2-all-directions`; `paintedRunDirections` now covers all 8 directions.
- Review sheet: `output/ai-art/player/review/player_male_run_v2_all_directions_contact.png`.
- Runtime smoke artifacts for default male up/down movement:
  - `output/male-run-v2-runtime-check-5211/up.png`
  - `output/male-run-v2-runtime-check-5211/up-state.json`
  - `output/male-run-v2-runtime-check-5211/down-early.png`
  - `output/male-run-v2-runtime-check-5211/down-early-state.json`
- Validation:
  - Manifest asset audit passes: all default male run entries exist, are 1024x128, have transparent corners, and are non-empty.
  - Runtime state confirmed up movement with `vy=-205` and down movement with `vy=205`.
  - `npm.cmd test -- playerArt` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd test` passes: 22 files / 187 tests.
  - `npm.cmd run build` passes.

2026-04-28 default male painted attack art pass

- User noted the default male attack still read like a simple shake instead of a real hit action.
- Used Codex App built-in imagegen / gpt-image-2 only, with no `OPENAI_API_KEY`, no `.env.local`, no OpenAI API calls, and no OpenAI SDK installation.
- Generated full-frame painted combat source sheets for the default male player:
  - light attack: down, downRight, right, upRight, up.
  - heavy attack: down, downRight, right, upRight, up.
- Added `scripts/process-default-player-attack-artpass.mjs` to copy the built-in imagegen outputs, remove chroma key, extract full attack frames, mirror left-facing directions, write 128px runtime spritesheets, update the default male manifest, and produce a review contact sheet.
- Improved the attack processor so it prefers transparent-pixel component detection over fixed column slicing; this keeps wide sword arcs and lunges from being cut at frame boundaries.
- Wrote all 16 runtime attack sheets:
  - `player_light_attack_*_artpass_v2.png` with 6 frames per direction.
  - `player_heavy_attack_*_artpass_v2.png` with 8 frames per direction.
- Updated `player_manifest.json` so all 8 light/heavy attack directions use `artPass: ai-painted-combat-v1`; `paintedAttackDirections` now covers all 8 directions.
- Runtime player rendering now skips synthetic limb rectangles and the old blade rectangle overlay for painted attack actions, so attack visuals come from the generated frame animation instead of a shake/placeholder accent.
- Added a unit test for painted attack action tracking in `src/assets/__tests__/playerArt.test.ts`.
- Review sheet: `output/ai-art/player/review/player_male_attack_v2_all_directions_contact.png`.
- Local dev server started on `http://127.0.0.1:5211/`.
- Validation:
  - Manifest asset audit passes: all 16 default male attack entries exist, have expected dimensions (`lightAttack` 768x128, `heavyAttack` 1024x128), transparent corners, and non-empty coverage.
  - `npm.cmd test -- playerArt` passes: 6 tests.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd test` passes: 25 files / 213 tests.
  - `npm.cmd run build` passes.

2026-04-28 player role selection entry pass

- Added a first-screen role selector before game boot:
  - default male / 墨衣剑客.
  - female / 粉衣女侠.
  - monk / 少林武僧.
  - nun / 清修尼.
- The selector previews each role with its existing run spritesheet, highlights the current choice, and writes the chosen role to `localStorage` under `ink-wuxia-player-art-variant`.
- Preserved URL debug/direct-entry support:
  - `?player=default`
  - `?player=female`
  - `?player=monk`
  - `?player=nun`
- `BootScene` now resolves the player manifest at runtime with `getPlayerArtManifestUrl()` instead of using the old static manifest URL, so stored selections and URL overrides are honored.
- Added `CharacterSelectScene` before `BootScene` in the Phaser scene list.
- The start button saves the selected role and navigates to the stable direct-entry URL for that role, avoiding Phaser loader cancellation when switching from the selector scene into the boot scene.
- Added tests for stored role selection and URL override behavior in `playerArt.test.ts`.
- Runtime smoke artifacts:
  - selector screenshot: `output/character-select-runtime-check/selector.png`.
  - direct monk entry screenshot: `output/character-select-runtime-check/monk-direct-final-cdp.png`.
  - click-selection-to-nun smoke screenshot: `output/character-select-runtime-check/selected-nun-start-reload-final-cdp.png`.
- Validation:
  - Root path shows the role selection screen.
  - `?player=monk` enters the game directly with no runtime errors.
  - Clicking the nun role and starting stores `nun`, redirects to `?player=nun`, and enters the game with no runtime errors.
  - `npm.cmd test -- playerArt` passes: 8 tests.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd test` passes: 34 files / 260 tests.
  - `npm.cmd run build` passes.

2026-04-28 standing idle art correction pass

- User spotted that side-facing idle for the nun still looked like a run frame.
- Root cause: female, monk, and nun idle sheets were earlier derived from run sheets to avoid fallback art, so side idle reused a running pose instead of a true standing pose.
- Used Codex App built-in imagegen / gpt-image-2 only, with no `OPENAI_API_KEY`, no `.env.local`, no OpenAI API calls, and no OpenAI SDK installation.
- Generated dedicated 5-direction x 4-frame standing idle source sheets for:
  - female / 粉衣女侠.
  - monk / 少林武僧.
  - nun / 清修尼.
- Added `scripts/process-player-idle-artpass.mjs` to copy the built-in imagegen outputs, remove chroma key, extract 20 standing idle poses by alpha-component detection, mirror left-facing directions, write 128px runtime spritesheets, update manifests, and create a review contact sheet.
- Updated idle runtime assets:
  - `player_female_idle_*_artpass_v3.png`
  - `player_monk_idle_*_artpass_v2.png`
  - `player_nun_idle_*_artpass_v2.png`
- Updated the female, monk, and nun manifests so every idle entry now uses `artPass: ai-painted-idle-standing-v1`.
- Review sheet: `output/ai-art/player/review/player_idle_standing_v1_contact.png`.
- Validation:
  - Manifest idle asset audit passes for female, monk, and nun: each has 8 idle entries, correct 512x128 dimensions, transparent corners, and non-empty coverage.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd test -- playerArt` passes: 8 tests.
  - `npm.cmd test` passes: 36 files / 270 tests.
  - `npm.cmd run build` passes.

2026-04-28 monk painted attack art pass

- User spotted a red rectangular artifact in the male monk attack and noted that the monk did not have the same real strike readability as the default male swordsman.
- Root cause: monk attack entries were still behaving like placeholder/runtime-assisted attacks; without painted attack registration, `Player.ts` could show synthetic sleeve/blade rectangle overlays during strikes.
- Used Codex App built-in imagegen / gpt-image-2 only, with no `OPENAI_API_KEY`, no `.env.local`, no OpenAI API calls, and no OpenAI SDK installation.
- Generated dedicated Shaolin monk unarmed combat source sheets:
  - light attack: down, downRight, right, upRight, up.
  - heavy attack: down, downRight, right, upRight, up.
- Added `scripts/process-monk-player-attack-artpass.mjs` to copy the built-in imagegen outputs, remove chroma key, extract full attack frames, mirror left-facing directions, write 128px runtime spritesheets, update the monk manifest, and produce a review contact sheet.
- Wrote all 16 runtime monk attack sheets:
  - `player_monk_light_attack_*_artpass_v2.png` with 6 frames per direction.
  - `player_monk_heavy_attack_*_artpass_v2.png` with 8 frames per direction.
- Updated `player_monk_manifest.json` so all 8 light/heavy attack directions use `artPass: ai-painted-monk-combat-v1`; `paintedAttackDirections` now covers all 8 directions.
- Review sheet: `output/ai-art/player/review/player_monk_attack_v2_all_directions_contact.png`.
- Runtime smoke artifact: `output/monk-attack-runtime-check/monk-attack-forced.png` (state probe only; the screenshot is partially obscured by the sect selection modal).
- Validation:
  - Manifest attack asset audit passes: all 16 monk attack entries exist, have expected dimensions (`lightAttack` 768x128, `heavyAttack` 1024x128), include `artPass`, and register all 8 painted attack directions.
  - `npm.cmd test -- playerArt` passes: 8 tests.

2026-04-29 Tangmen and Wudu player art pass

- User added two new player roles, Tangmen Mechanist and Wudu Gu Master, but they were still mapped to the default male and female manifests.
- Used Codex App built-in imagegen / gpt-image-2 only, with no `OPENAI_API_KEY`, no `.env.local`, no OpenAI API calls, and no OpenAI SDK installation.
- Generated dedicated source sheets for both new roles:
  - run: 5 source directions x 8 frames.
  - idle: 5 source directions x 4 frames.
  - light attack: 5 source directions x 6 frames.
  - heavy attack: 5 source directions x 8 frames.
  - hurt/death source sheets were generated and archived, but runtime hurt/death frames are derived from stable idle poses because the generated falling poses crossed cell boundaries.
- Added `scripts/process-sect-player-artpass.mjs` to copy the built-in imagegen outputs, remove green/magenta chroma keys, extract body components, mirror left-facing directions, write 128px runtime spritesheets, create manifests, and produce review contact sheets.
- Wrote complete runtime player sets:
  - `player_tangmen_*_artpass_v1.png`: 48 sheets covering 6 actions x 8 directions.
  - `player_wudu_*_artpass_v1.png`: 48 sheets covering 6 actions x 8 directions.
- Added new manifests:
  - `player_tangmen_manifest.json`
  - `player_wudu_manifest.json`
- Updated `src/assets/PlayerArt.ts` so `tangmen` and `wudu` now load their own manifests and role-select preview sprites instead of reusing default/female art.
- Review sheets:
  - `output/ai-art/player/review/player_tangmen_all_actions_v1_contact.png`
  - `output/ai-art/player/review/player_wudu_all_actions_v1_contact.png`
  - `output/ai-art/player/review/new_role_source_prompt_order.png`
- Validation:
  - Manifest asset audit passes for Tangmen and Wudu: each has 48 entries, expected dimensions (`idle` 512x128, `run` 1024x128, `lightAttack` 768x128, `heavyAttack` 1024x128, `hurt` 384x128, `death` 1024x128), transparent corners, non-empty coverage, and all 8 painted run/attack directions registered.
  - `npm.cmd test -- playerArt` passes: 8 tests.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run build` passes.
  - `npm.cmd test` passes: 40 files / 312 tests.
  - Existing local Vite servers on `http://127.0.0.1:5232/` and `http://127.0.0.1:5233/` respond; `?player=tangmen` / `?player=wudu` direct-entry URLs return 200.

2026-04-29 Tangmen side-run gait correction

- User noted Tangmen's left/right run looked unnatural. Audit confirmed the issue was not frame count: both side sheets already had 8 frames at 1024x128, matching the project run standard.
- Used Codex App built-in imagegen / gpt-image-2 only, with no `OPENAI_API_KEY`, no `.env.local`, no OpenAI API calls, and no OpenAI SDK installation.
- Generated a new right-facing Tangmen side-run source sheet with explicit contact, compression, push-off, passing, opposite contact, opposite compression, opposite push-off, and loop recovery poses.
- Added `scripts/process-tangmen-side-run-artpass.mjs` to copy the latest built-in imagegen output, remove green chroma key, extract 8 body frames, mirror left-facing frames, write runtime spritesheets, update the Tangmen manifest, and create a review contact sheet.
- Wrote new runtime assets:
  - `player_tangmen_run_right_artpass_v2.png`
  - `player_tangmen_run_left_artpass_v2.png`
- Updated `player_tangmen_manifest.json` so only `run right` and `run left` point to the new v2 side-run sheets with `artPass: ai-painted-tangmen-side-run-v2`.
- Review sheet: `output/ai-art/player/review/player_tangmen_side_run_v2_contact.png`.
- Validation:
  - Tangmen side-run asset audit passes: both sheets are 1024x128, 8 frames, transparent corners, non-empty, and manifest-linked.
  - `npm.cmd test -- playerArt` passes: 8 tests.
  - `npm.cmd run lint` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run build` passes.
  - `npm.cmd test` passes: 41 files / 328 tests.
  - `npm.cmd run typecheck` currently fails in unrelated multiplayer room test fixtures because `inventory` / `localInventory` fields are missing from test objects; this was not caused by the Tangmen art change.

2026-04-30 multiplayer/cloud-server audit

- Located the network play path:
  - Client: `src/game/MultiplayerRoomClient.ts`, wired into `src/scenes/GameScene.ts` and `src/scenes/UIScene.ts`.
  - Server: `src/server/localRoomServer.ts`, `src/server/WebSocketRoomAdapter.ts`, `src/server/RoomServer.ts`, `src/server/AuthoritativeMatch.ts`, `src/server/Protocol.ts`, `src/server/LocalRoomDefaults.ts`.
  - Deployment/dev docs: `server/README.md`; run script is `npm.cmd run server:dev`.
- Functional coverage found: dynamic `/rooms/:roomId` WebSocket registry, `/api/rooms` lobby API, join/session recovery, ready/start, authoritative movement/combat/loot/item/revive/POI interactions, server snapshots/events, interest management, snapshot wire compression, client prediction/reconciliation, remote interpolation, netplay HUD/lobby controls.
- Validation:
  - `npm.cmd run check` passes: lint, Prettier check, TypeScript, 60 Vitest files / 511 tests, and Vite production build.
  - In-process WebSocket smoke passes: two clients join one generated room, ready, host starts, snapshot reaches `running`, input is accepted, ping returns pong.
  - Browser/CDP netplay smoke passes: Vite + temporary room server + Chrome headless loaded `?netplay=1`, browser client joined, canvas lobby ready/start clicks worked, `multiplayerDebug.matchStatus` reached `running`, `lastError` stayed null.
- Note: direct `npm run ...` is blocked by Windows PowerShell execution policy for `npm.ps1`; use `npm.cmd run ...` in this environment.
- Minor residual: browser console saw one non-fatal static-resource 404 during the CDP smoke, likely the missing default favicon because `index.html` has no favicon and `public/` has no favicon file. It did not block loading or netplay.

2026-04-30 relic loadout HUD overlap fix

- User reported the central "整装待发" text covering the loadout card in the "整装出发" screen.
- Root cause: `showRelicLoadoutChoice()` set the global HUD message to "整装待发" while the modal already rendered its own title, so `UIScene.messageText` appeared over the card area.
- Changed `showRelicLoadoutChoice()` to clear the global HUD message when opening the modal, leaving the modal title as the only heading.

2026-04-30 netplay cloud hardening pass

- Added optional room server access control:
  - `ROOM_ACCESS_TOKEN` protects `/api/rooms`, `/api/rooms/:roomId`, room creation, and `/rooms/:roomId` WebSocket upgrades.
  - HTTP accepts `Authorization: Bearer ...` or `?token=` / `?roomToken=`.
  - WebSocket clients use `?token=` / `?roomToken=`.
- Added optional per-client-IP rate limiting for lobby API and WebSocket upgrade attempts with `ROOM_RATE_LIMIT_WINDOW_MS` and `ROOM_RATE_LIMIT_MAX_REQUESTS`.
- Added unauthenticated `GET /api/health` for cloud load balancers/reverse proxies, reporting uptime and room/client/player/lifecycle counts.
- Added client-side `roomToken` / `token` query handling so `?netplay=1&room=duel-room&roomToken=...` automatically applies the token to WebSocket and lobby API URLs.
- Improved the thin netplay lobby HUD wording: connection state, room lifecycle, player/ready counts, host, offline slot release, and room rows are now player-readable instead of mostly debug abbreviations.
- Added `scripts/smoke-netplay-room.mjs` and `npm.cmd run smoke:netplay-room`; it starts a temporary token-protected room server, Vite, and Chrome/CDP, then joins, readies, starts, verifies `running`, and saves screenshot/state artifacts.
- Updated `server/README.md` with health, token, rate-limit, WSS reverse-proxy, cloud env, and smoke-test instructions.
- Validation:
  - `npm.cmd test -- src\server\__tests__\roomServer.test.ts src\game\__tests__\multiplayerRoomClient.test.ts` passes: 2 files / 65 tests.
  - `npm.cmd run smoke:netplay-room` passes: token-protected room server + Vite + Chrome/CDP reached `running`, saved `output\netplay-room-smoke\netplay-room-running.png` and state JSON. One non-fatal 404 remained, consistent with the existing missing favicon.
  - Visually inspected the smoke screenshot: netplay arena renders, server-owned player is visible, and the lobby/HUD shows joined/running/room state.
  - `npm.cmd run check` passes: lint, format check, typecheck, 60 Vitest files / 516 tests, and production build.

2026-05-01 mouse skill cast fix

- User reported skills only work with keyboard hotkeys 1-6 and cannot be cast by mouse clicking the skill bar.
- Root cause: `UIScene` skill slots only had tooltip pointer handlers; unlike item slots, they did not emit any click event. `GameScene` only listened for item clicks and keyboard skill inputs.
- Added `hud:skill-click` from left-clicking an occupied skill slot, and wired `GameScene` to reuse the existing `castSkill(slot, time)` path. Network playtest mode reuses `networkPlaytestSkillAttack`.

2026-05-01 ironTemple saber art audit

- User reported that choosing the saber/knife sect does not visibly show the player holding a dao saber, and attack readability feels weak.
- Audit result: `ironTemple` correctly sets `startingWeaponId: "saber"` in `src/progression/SectBuilds.ts`, but the active player manifests do not switch to weapon-specific sprites. `BootScene` loads only the selected character manifest, and `Player` uses generic action/direction keys, so `weapon_variants` are currently review assets only.
- Existing saber art found: `public/assets/characters/player/weapon_variants/player_*_saber_run_{left,right}_artpass_v1.png` for male/female/monk/nun. Each sheet is 1024x128, 8 frames, transparent, and valid.
- Coverage gap: saber art exists only for left/right side-run. There is no saber idle, no saber up/down/diagonal run, no saber light/heavy attack, no hurt/death coverage, and no runtime integration.
- Active player attack frame counts are mechanically sufficient: light attack 6 frames (`768x128`), heavy attack 8 frames (`1024x128`), 8 directions. However female/nun attack sheets are derived/non-painted and lack `artPass`; runtime synthetic sleeves/blade accents still do much of the work, which matches the reported weak attack feel. Default male and monk have painted attack sets, but monk attacks are unarmed, not saber.

2026-05-01 player weapon overlay art pass

- User explicitly requested built-in Codex App `$imagegen` / `gpt-image-2` only: no `OPENAI_API_KEY`, no `.env.local`, no OpenAI API calls, and no OpenAI SDK install. This pass followed that path.
- Used built-in image generation to create a 6-weapon wuxia atlas under `C:\Users\111\.codex\generated_images\019ddf29-5a78-7b50-bc58-fbba4b847026\ig_097ac574c7ca6fc90169f383b9d2b48196849e6371843ddd0b.png`.
- Added `scripts/process-player-weapon-overlay-art.mjs` to copy the generated source into the workspace, remove the flat green chroma-key background with local `sharp`, and cut 6 transparent 128x128 weapon overlays:
  - sword / saber / spear / crossbow / bell / whisk.
- Wrote final project assets under `public/assets/characters/player/weapons/` plus `player_weapon_art_manifest.json`.
- Added `src/assets/PlayerWeaponArt.ts`, loaded all weapon overlays in `BootScene`, and added a front weapon sprite layer to `Player` that follows current `player.weapon`, facing, movement, hurt/death, and light/heavy attack motion.
- Added `scripts/audit-player-weapon-art.mjs`; current report at `output/player-weapon-art-audit.json` shows:
  - 36 total character x weapon pairs.
  - 36/36 covered by runtime weapon overlay art.
  - 0/36 full frame-specific weapon-painted character sheet sets.
  - 8/36 have old partial left/right run sheet coverage.
- Added DEV test hook `window.__inkWuxiaTest.setPlayerWeapon()` and `scripts/smoke-player-weapon-overlays.mjs`.
- Runtime validation:
  - `web_game_playwright_client.js` smoke on `http://127.0.0.1:5242/?player=monk` selected `ironTemple`; state confirmed `weapon: "saber"`, and screenshot/crop shows the monk visibly holding a broad dao saber. Artifacts: `output/player-weapon-overlay-combat-5242/`.
  - 36-combination smoke passed for 6 characters x 6 weapons; all states matched requested weapon and matrix image was saved at `output/player-weapon-overlay-matrix-5242/all-character-weapons.png`.
  - `npm.cmd run check` passes: lint, format check, typecheck, 60 Vitest files / 516 tests, production build.
- Local dev server for visual checking is running on `http://127.0.0.1:5242/`.
- Remaining quality note: the new overlay system makes every weapon visible immediately, but it is not the same as fully painted per-character/per-weapon animation sheets. A future high-fidelity pass can generate full frame-specific attack/run/idle sets for priority combinations.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npx.cmd prettier --check src/scenes/UIScene.ts src/scenes/GameScene.ts` passes after formatting `UIScene.ts`.
  - Playwright smoke reached combat via mouse actions and clicked skill slot 1; state shows combat mode, qi consumed (70 -> ~52.4), and the first skill cooldown visible in `output/mouse-skill-click-fix-cast-start/shot-0.png` with no browser error logs.

2026-05-01 netplay CI and favicon follow-up

- Added `public/favicon.svg` and linked it from `index.html`; the netplay browser smoke no longer reports the previous favicon/static-resource 404.
- Hardened `scripts/smoke-netplay-room.mjs` Chrome discovery for CI/Linux/macOS/Windows:
  - checks `CHROME_PATH`.
  - checks common Chrome/Chromium install paths.
  - falls back to PATH lookup for `google-chrome`, `google-chrome-stable`, `chromium`, `chromium-browser`, and `chrome`.
  - starts Chrome with CI-friendly flags including `--no-sandbox` and `--disable-dev-shm-usage`.
- Updated `.github/workflows/ci.yml` so CI runs `npm run check`, then `npm run smoke:netplay-room`, and uploads `output/netplay-room-smoke` as an artifact even when the smoke fails.
- Validation:
  - `npm.cmd run smoke:netplay-room` passes locally; `consoleErrors` is now `[]`, match reaches `running`, and the screenshot was visually inspected.
  - `npm.cmd run check` passes: lint, format check, typecheck, 60 Vitest files / 516 tests, and production build.

2026-05-01 skill reward panel layout fix

- User reported the "选择秘籍" reward panel text overlaps and long Chinese recommendation lines do not wrap inside cards.
- Root cause: `showSkillRewardChoice()` set the global HUD message while also rendering a modal header, and its 138x156 cards used centered text blocks with Phaser wordWrap only, which did not reliably break long CJK recommendation lines.
- Adjusted the panel to clear the global HUD message, use a larger responsive modal/card layout, top-anchor card text, and manually wrap/truncate card badge/label/description/recommendation text.
- Added a dev-only `window.__inkWuxiaTest.showSkillReward()` hook so this reward panel can be opened directly for visual regression checks without playing through a full route.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npx.cmd prettier --check src/combat/WaveManager.ts src/scenes/GameScene.ts src/game/bootstrap.ts` passes.
  - `npx.cmd eslint src/combat/WaveManager.ts src/scenes/GameScene.ts src/game/bootstrap.ts` passes.
  - Standard web-game client ran with no browser error files but captured only booting state in `output/skill-reward-layout-final-standard-smoke/`.
  - Targeted Playwright smoke used `window.__inkWuxiaTest.showSkillReward("attack")` and captured the adjusted panel at `output/skill-reward-layout-target-hook/skill-reward-panel.png`; hook result was `skill reward panel shown: attack` and no browser error file was produced.

2026-05-01 remove player weapon overlay art

- User clarified that weapons should be painted into each character spritesheet, not rendered as separate floating weapon images.
- Removed the runtime `weaponSprite` overlay from `src/entities/Player.ts`; player weapon kind and combat data remain intact, but no separate weapon image is attached to the player container.
- Removed preload of `PlayerWeaponOverlayArtList` from `src/scenes/BootScene.ts` so the six standalone overlay PNGs are no longer loaded at startup.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - `develop-web-game` Playwright smoke reached runtime screens on `http://127.0.0.1:5173`; latest inspected artifact `output/remove-floating-weapon-gameplay-final/shot-0.png` shows the player without the old horizontal floating weapon image.

2026-05-01 route HUD overlap fix

- User reported the route/analysis explanation text overlaps until it is hard to read.
- Fixed `UIScene` runtime info layout so safe-zone, simulation, route-choice, and map-ping HUD blocks stack from their actual rendered heights instead of hard-coded y positions.
- Added line spacing to the small route/map HUD text and shortened route-choice lines by removing verbose wager text from the top-left HUD.
- Added compact runtime HUD behavior for short viewports: during route/reward/objective selection, simulation and map-ping blocks are hidden and route choices use short distance-only lines so they do not overlap the bottom skill/item bars.
- Removed continuously-updating route/insight "nearest" guidance from the large center message; the same information remains in the left HUD and beacon labels, without covering the playfield.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npx.cmd prettier --check src/scenes/UIScene.ts src/combat/WaveManager.ts src/phaser-shim.d.ts` passes.
  - `npx.cmd eslint src/scenes/UIScene.ts src/combat/WaveManager.ts src/phaser-shim.d.ts` passes.
  - `develop-web-game` client ran after the changes with screenshots under `output/hud-overlap-fix-compact-standard/`.
  - Targeted Playwright route-choice screenshots at 896x896 and 448x448 show no overlapping route/map HUD text and no console errors.
  - `npm.cmd run build` passes.

2026-05-01 HUD click input consumption fix

- User reported that clicking skill/item HUD slots also makes the player perform a normal attack animation.
- Root cause: `InputManager` reads `activePointer.leftButtonDown()` / `rightButtonDown()` directly for attacks, so the same pointer press used on HUD slots was still visible to `GameScene` for a frame.
- Added `hud:pointer-consumed` from `UIScene` skill/item slot pointerdown handlers, calls Phaser event `stopPropagation` when available, and has `GameScene` suppress pointer-based light/heavy attacks until that mouse button is released.
- The fix suppresses only pointer attack input; keyboard skill hotkeys and actual map clicks still work normally.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npx.cmd prettier --check src/scenes/UIScene.ts src/scenes/GameScene.ts` passes.
  - `npx.cmd eslint src/scenes/UIScene.ts src/scenes/GameScene.ts` passes.
  - `develop-web-game` client ran with no generated browser error files under `output/hud-pointer-consume-standard/`; its screenshot still captured the existing booting state.
  - Targeted Playwright HUD test clicked/held item slot 1 and skill slot 1: item click left player `idle`; skill click changed to skill `dash`; neither produced normal `attack`/`heavy`, and browser errors were empty.
  - `npm.cmd run build` passes.

2026-05-01 male spear weapon-variant continuation

- Continued the interrupted weapon-variant pass using the existing Codex App built-in imagegen outputs; no `OPENAI_API_KEY`, no `.env.local`, no OpenAI API calls, and no OpenAI SDK were used.
- Confirmed `public/assets/characters/player/weapon_variants/player_weapon_variants_manifest.json` includes `male + spear + run` for all 8 directions, and all 8 files exist at 1024x128:
  - `player_male_spear_run_down_artpass_v1.png`
  - `player_male_spear_run_down_right_artpass_v1.png`
  - `player_male_spear_run_right_artpass_v1.png`
  - `player_male_spear_run_up_right_artpass_v1.png`
  - `player_male_spear_run_up_artpass_v1.png`
  - `player_male_spear_run_up_left_artpass_v1.png`
  - `player_male_spear_run_left_artpass_v1.png`
  - `player_male_spear_run_down_left_artpass_v1.png`
- Visually inspected the 8-direction review sheet: `output/imagegen/player_male_spear_run_8dir_contact.png`.
- Runtime code path is already wired:
  - `BootScene` loads the selected character's weapon-variant manifest entries.
  - `Player` asks for a weapon-specific animation first and falls back to the base character sheet when no matching entry exists.
- Added a focused PlayerArt regression test so `default -> male`, `saber/spear -> weapon variant`, and the stable male spear animation keys stay covered.
- Validation:
  - One-off asset audit confirms `maleSpearRun: 8/8`.
  - `npm.cmd test -- playerArt` passes: 1 file / 9 tests.
  - `npx.cmd prettier --check src\assets\__tests__\playerArt.test.ts` passes.
  - `npx.cmd eslint src\assets\__tests__\playerArt.test.ts` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - `npm.cmd run check` passes: lint, format check, typecheck, 60 Vitest files / 517 tests, production build.
  - Runtime smoke on Vite `http://127.0.0.1:5246/?player=default` selected Cloud Step Spear, entered combat, set `weapon: "spear"`, moved right, and visually confirmed the player is using a painted spear run frame rather than the removed floating weapon overlay. Artifact: `output/male-spear-runtime-check/male-default-cloudstep-spear-combat-run-right.png`.
- Next suggestion:
  - Continue high-fidelity coverage for `male + spear` by generating `idle`, `lightAttack`, `heavyAttack`, `hurt`, and `death` in 8 directions, moving progress from 8/48 to 48/48 for that character+weapon pair.

2026-05-01 full playable weapon-variant frame-baked pass

- User requested all 6 playable characters x all 6 current game weapons to have full-frame weapon art and to verify that the game actually uses it.
- Did not use `OPENAI_API_KEY`, `.env.local`, OpenAI API calls, or the OpenAI SDK. This pass used local frame-baking from the already generated character spritesheets so the work could complete in one pass instead of requiring 1728 individual model generations.
- Added `scripts/process-player-weapon-variant-baked-fullset.mjs`.
  - It reads each character manifest's 48 base spritesheets.
  - It bakes weapon pixels into every frame for sword, saber, spear, crossbow, bell, and whisk.
  - It writes missing spritesheets under `public/assets/characters/player/weapon_variants/`.
  - It preserves existing higher-quality weapon-specific entries, including the already-generated male spear run sheets.
- Updated `public/assets/characters/player/weapon_variants/player_weapon_variants_manifest.json`:
  - 36/36 playable character+weapon pairs complete.
  - 1728/1728 required current game weapon sheets valid.
  - Legacy unarmed/staff review entries remain in the manifest but are not part of current runtime weapons.
- Runtime/code changes:
  - `getPlayerWeaponVariantForWeapon()` now recognizes all current game weapons: sword, saber, spear, crossbow, bell, whisk.
  - Removed the stale `src/assets/PlayerWeaponArt.ts` floating-overlay config; runtime remains frame-specific and does not use separate weapon sprites.
  - Added dev-only `getPlayerArtDebug()` hook so browser tests can assert the active animation key.
  - Added PlayerArt test coverage for all 1728 required manifest keys.
- Review/verification artifacts:
  - Visual overview: `output/ai-art/player/review/player_weapon_variants_baked_v1_preview.png`.
  - Coverage report: `output/ai-art/player/review/player_weapon_variants_baked_v1_coverage.json`.
  - Audit report: `output/player-weapon-art-audit.json`.
  - Runtime matrix: `output/player-weapon-variant-runtime-matrix/runtime-weapon-animation-matrix.json`.
  - Standard web-game screenshot: `output/weapon-variant-standard-smoke-loaded/shot-7.png`.
- Validation:
  - Generation summary: generated 1706 missing sheets, preserved 22 existing weapon-specific sheets, manifest now has 1744 entries including legacy extras.
  - Coverage audit: expectedPairs 36, completePairs 36, expectedSheets 1728, validSheets 1728, missingSheets 0, invalidSheets 0.
  - Runtime browser matrix: 36/36 role+weapon combinations switched to the expected `player_<character>_<weapon>_idle_down_weapon_variant_anim` key; browserErrors empty.
  - `develop-web-game` standard client reached the loaded sect-selection screen on Vite port 5247 with no browser error files.
  - `npm.cmd run check` passes: lint, format check, typecheck, 60 Vitest files / 518 tests, production build.
- Quality note:
  - This is complete runtime/full-frame coverage with weapons baked into spritesheets, not a floating overlay. It is not the same as 1728 individually AI-redrawn bespoke paintings. Future art polish can replace selected baked sheets with model-painted sheets while keeping the same manifest and runtime path.

2026-05-01 attack red bar cleanup

- User screenshot showed a long red rectangular bar during a nun/spear attack.
- Root cause: `Player` still rendered the old programmatic `blade` rectangle and synthetic attack limb accents when a weapon-variant attack spritesheet was active. The weapon was already baked into the spritesheet, so the runtime helper shape appeared as an extra red/pink bar over the art.
- Updated `Player` so run/attack motion accents and the synthetic `blade` rectangle are skipped whenever a matching weapon-variant animation exists for the current action and direction.
- Verified attack art coverage:
  - Weapon-variant manifest has lightAttack/heavyAttack entries for all 6 characters x 6 weapons x 8 directions.
  - Light attack is 6 frames; heavy attack is 8 frames.
- Browser validation:
  - Vite port 5248, `?player=nun`, selected Cloud Step Spear, entered combat, forced `weapon: "spear"` and `state: "attack"`.
  - Runtime debug confirmed `player_nun_spear_light_attack_down_weapon_variant_anim`.
  - Visual artifact: `output/attack-red-bar-fix-check/nun-spear-attack-crop.png`; the long red rectangle is gone.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test -- playerArt` passes.
  - `npm.cmd run check` passes: lint, format check, typecheck, 60 Vitest files / 518 tests, production build.

2026-05-01 netplay player sprite rendering fix

- User asked whether the shown netplay state had already started and why the character image was missing. Audit confirmed the match was running, but `GameScene` rendered authoritative multiplayer players as debug circles only.
- Updated `src/scenes/GameScene.ts` so server-synced multiplayer players now render with the loaded player sprite animations:
  - keeps the netplay ring, label, and health bar.
  - uses role art for idle/run/hurt/death and a short light-attack visual when the authoritative attack sequence advances.
  - preserves predicted local player and interpolated remote positions.
- Cleared passive center messages (`Waiting for server` / `Network playtest`) once an authoritative running snapshot is present, so the playfield no longer looks stuck after start.
- Hardened `scripts/smoke-netplay-room.mjs` by increasing the browser join wait for cold Vite starts, avoiding false failures while the page is still booting.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npx.cmd prettier --check scripts\smoke-netplay-room.mjs src\scenes\GameScene.ts` passes.
  - `npx.cmd eslint src\scenes\GameScene.ts` passes.
  - `npm.cmd run smoke:netplay-room` passes from a cold script start: joined, ready, started, `matchStatus: running`, `consoleErrors: []`.
  - Visually inspected `output\netplay-room-smoke\netplay-room-running.png`: the role sprite is visible instead of the blue-only circle, and no center waiting/playtest message remains.
  - `npm.cmd run check` passes: lint, format check, typecheck, 60 Vitest files / 517 tests, production build.

2026-05-01 netplay foot-ring visual polish

- User clarified the blue netplay circle should only identify the blue team/local player at the feet and should not cover the character sprite.
- Updated `src/scenes/GameScene.ts` multiplayer player visual:
  - changed the large centered ring to a narrow foot ellipse at `y + 17`.
  - kept the team color stroke for identification.
  - moved it below the sprite layer and reduced fill opacity.
  - changed the former blue body dot into a subtle dark foot shadow.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npx.cmd prettier --check src\scenes\GameScene.ts` passes.
  - `npx.cmd eslint src\scenes\GameScene.ts` passes.
  - Targeted netplay smoke against the running local Vite server passes with `matchStatus: running` and `consoleErrors: []`.
  - Visually inspected `output\netplay-room-smoke\netplay-room-running.png`: the blue marker is now a small foot ring and no longer covers the character.
  - `npm.cmd run build` passes.
- Note: one default cold-start `npm.cmd run smoke:netplay-room` attempt remained in `mode: booting`; rerunning the same smoke against the already-running local Vite URL completed successfully. The visual/gameplay path is verified, but the default cold-start smoke still has occasional boot timing flakiness.

2026-05-01 right mouse suppression pass

- User reported that right-button dragging draws browser gesture strokes and can restart/reload the game, hurting game feel.
- Initial audit found existing context-menu suppression in `src/game/bootstrap.ts`, but it only called `preventDefault()` for mouse/pointer right-button events and still let those events propagate. `InputManager` also still treated right mouse as heavy attack.
- Plan: fully consume right-button browser events at the DOM capture layer, stop using right mouse for in-game heavy attack, provide a keyboard heavy attack key instead, and validate with typecheck/browser smoke.
- Implemented:
  - `src/game/bootstrap.ts` now consumes right-button/context-menu/drag/select events on window/document/root targets with `preventDefault`, `stopPropagation`, and `stopImmediatePropagation`.
  - `src/input/InputManager.ts` no longer reads `activePointer.rightButtonDown()` for heavy attack; heavy attack defaults to keyboard `F` and gamepad `B`.
  - `src/scenes/UIScene.ts` help text now says `左键轻击 F重击`.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npx.cmd eslint src\game\bootstrap.ts src\input\InputManager.ts src\scenes\UIScene.ts` passes.
  - `npx.cmd prettier --check src\game\bootstrap.ts src\input\InputManager.ts src\scenes\UIScene.ts` passes.
  - `develop-web-game` client ran right-mouse input against `http://127.0.0.1:5250/?player=default`; no browser error files, though its canvas-only capture stayed in booting/loading during the standard pass.
  - Targeted Playwright combat smoke confirms right-drag keeps player state `idle` and right `contextmenu`/`mousedown`/`pointerdown` counts stay `0`; screenshot `output/right-mouse-disabled-targeted/after-right-drag.png`.
  - Targeted Playwright confirms `f` key enters `heavy` state; screenshot `output/right-mouse-disabled-targeted/after-f-heavy-retry.png`.
  - `npm.cmd run build` passes.

2026-05-01 high-risk reward card layout pass

- User reported the high-risk spoils popup cards were cramped: mixed icon/no-icon cards, non-wrapping text, and overlapping labels.
- Updated `src/combat/WaveManager.ts` high-risk/event reward popup:
  - widened/tallened the popup near the available viewport.
  - computes card width, gap, and vertical placement from the panel instead of fixed 152px columns.
  - gives every card a consistent icon slot; non-treasure rewards now get a framed text badge placeholder.
  - converts card text to top-anchored wrapped blocks with fixed vertical slots.
- Next: run formatting/typecheck and visually inspect the high-risk wager popup screenshot.

2026-05-01 right mouse suppression inline follow-up

- User shared a screenshot with a blue gesture trail and `无效手势`, suggesting a browser/extension mouse-gesture layer still fires even after game-level right-click suppression.
- Added an inline suppression script in `index.html` before the module script so right-button/contextmenu/drag/select events are consumed as soon as the HTML head parses, before `src/main.ts`, the loading overlay, and Phaser bootstrap.
- Added `window.__inkWuxiaSuppressBrowserGestures` and called it again from `src/game/bootstrap.ts` after Phaser game creation so late DOM targets get the same listeners.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npx.cmd eslint src\game\bootstrap.ts` passes.
  - `npx.cmd prettier --check index.html src\game\bootstrap.ts src\input\InputManager.ts src\scenes\UIScene.ts` passes.
  - Targeted Playwright combat smoke on `http://127.0.0.1:5250/?player=default` confirms the inline installer exists before gameplay, right-drag keeps the player `idle`, and right `contextmenu`/`mousedown`/`pointerdown` counters stay `0`; screenshot `output/right-mouse-disabled-inline-entry/after-right-drag.png`.
  - `npm.cmd run build` passes.
- Caveat: if a browser-native mouse gesture feature or an extension intercepts right-drag before page JavaScript, the webpage cannot fully disable that layer. In that case the player must disable mouse gestures in the browser/extension, but the game code now consumes the earliest page-visible events.

2026-05-01 netplay item parity pass

- User reported netplay item use felt different from single-player: clicking/eating items could still show an attack animation, and netplay appeared to start with no items.
- Root causes:
  - HUD pointer attack suppression only lasted while the pointer was still held, so release/event timing could leak one light attack.
  - Server-authoritative players were created with `inventory: []`, then the client synced that empty inventory over the local single-player default item bar.
  - Server item use had no shared item-use cooldown, while single-player uses a 650ms item cooldown.
- Implemented:
  - Moved `ItemUseCooldownMs` into shared `GameConfig`.
  - Hardened `GameScene` HUD input suppression with a short grace window and direct suppression from item/skill HUD handlers.
  - Server-authoritative players now start with the same `DefaultItemBar` core supplies as single-player: 3 health potions, 2 qi potions, 2 poise potions.
  - Server item use now records/enforces `nextItemUseAtMs`, and the client syncs that cooldown for HUD display.
  - Netplay item success presentation now uses floating item text instead of a large ring over the character.
  - Added `smoke:netplay-hud-item`, which starts a room, enters netplay, clicks the qi potion slot, and asserts item sequence advances while attack sequence stays unchanged.
  - Fixed a stale `joinRejected` test expectation and a `WaveManager` scene-layer helper typecheck issue encountered during validation.
- Validation:
  - `npm.cmd run typecheck` passes.
  - Targeted tests pass: `src/server/__tests__/authoritativeMatch.test.ts`, `src/game/__tests__/multiplayerRoomClient.test.ts`, `src/server/__tests__/roomServer.test.ts`.
  - Full `npm.cmd test` passes: 60 files / 519 tests.
  - Targeted ESLint and Prettier checks pass on changed files.
  - `npm.cmd run build` passes.
  - `npm.cmd run smoke:netplay-hud-item -- --url http://127.0.0.1:5248/ --room-port 8805` passes: initial netplay inventory includes health/qi/poise potions, qi potion count changes 2 -> 1, qi changes 70 -> 100, `lastSentAttackSequence` and `lastProcessedAttackSequence` remain 0, browser console errors are empty. Visual artifact: `output\netplay-hud-item-smoke\netplay-hud-item-after-click.png`.
- Note: cold dev-server netplay smoke can still spend a long time in the loading overlay because of the large art manifest and Vite/HMR resource loading. The same netplay HUD item assertion passed against an already-running Vite server after resources warmed.

2026-05-01 netplay vs single-player parity audit

- User asked whether netplay gameplay, aside from being online, should match single-player standards.
- Audit conclusion: current netplay is playable and the recent item fixes are in, but it is not yet fully gameplay-identical to single-player.
- Confirmed matching/recently fixed:
  - Server players now start with the same default item bar as single-player.
  - HUD item use no longer leaks a pointer attack.
  - Server item use enforces the shared 650ms item cooldown.
  - Basic weapon attacks, qi attack, loot pickup, revives, opportunity rewards, and core server skill cooldown/qi checks exist.
- Confirmed gaps to close before calling netplay same-standard:
  - Netplay input protocol only carries move/aim; it does not carry dash or guard. Single-player has dash invulnerability/counter windows and guard/parry logic.
  - Server enemy-to-player damage does not evaluate guard/parry/counter windows.
  - Server player state has no dash state/cooldown/invulnerable counter fields beyond skill/item invulnerability.
  - Single-player implements 30 skill cases; server has special handling for 17 skill ids. The remaining ids still often get a basic attack if configured, but their single-player specials are missing or partial: swordBreak, windPierce, arhatQuake, demonSubdue, lotusSanctuary, boltVolley, smokeTrap, pearBlossom, guBell, guSwarm, soulDart, inkBurst, ironWall.
  - Server active player stat math mostly uses item/skill buffs, while single-player also applies sect, martial insight, relic, run treasure, and skill synergy bonuses to damage, healing, cooldowns, movement, reduction, qi regen, and defensive triggers.
  - Server opportunity rewards are a simplified online reward model, not the full WaveManager roguelite reward/card flow.
- Verification for current code state:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test -- src/server/__tests__/authoritativeMatch.test.ts src/game/__tests__/multiplayerRoomClient.test.ts` passes: 72 tests.
- Recommended next implementation order:
  - First add authoritative dash and guard/parry parity, including protocol, server state, damage resolution, client prediction/visuals, and tests.
  - Then add a skill parity matrix and port the missing high-impact skill specials.
  - Then add a shared/player-progress runtime snapshot for sect/insight/relic/run-treasure/synergy bonuses so online stat math is not forked from single-player.

2026-05-01 netplay parity follow-through and boot-load fix

- Continuing the user request to bring online gameplay closer to the single-player standard in one pass.
- Prior parity implementation in this pass has added authoritative dash/guard inputs, server-side dodge/guard/parry resolution, resource regeneration, more server skill effects, protocol/client sync, and targeted tests.
- Found the full netplay smoke still timed out before joining because BootScene stayed around the initial 70% loader stage; the page was trying to cold-load the complete enemy directional art set (30 kinds x 8 directions x idle/run/attack = 720 enemy files) before gameplay.
- Changed startup enemy loading so all enemy kinds still preload their 8-direction idle portraits, but only the common netplay/default enemies and Nightlord boss kinds preload run/attack spritesheets. This keeps characters visible while removing the largest cold-start blocker.
- Validation so far: `npm.cmd run typecheck` passes after the BootScene/EnemyArt change.
- Targeted validation also passes: enemy art test (4 tests), authoritative match + multiplayer room client tests (77 tests), targeted ESLint, and targeted Prettier check.
- Full `npm.cmd run check` passes: lint, format check, typecheck, 60 test files / 524 tests, and production build.
- Netplay cold-start smoke passes: `npm.cmd run smoke:netplay-room -- --hud-item-check --dash-guard-check --output-dir output/netplay-parity-smoke-final`. It joined, readied, started the match, verified default inventory, clicked qi potion without attack sequence changes, verified Space dash and Shift guard/parry in authoritative snapshots, and reported no browser console errors.
- Inspected screenshots:
  - `output/netplay-parity-smoke-final/netplay-room-running.png`
  - `output/netplay-parity-smoke-final/netplay-hud-item-after-click.png`
  - `output/netplay-parity-smoke-final/netplay-dash-guard-after-inputs.png`
    The player sprite is visible, the blue team marker is a foot ring rather than a body-covering circle, HUD items are visible, and guard/dash state text appears correctly.
- Warm existing-dev-server smoke also passes against `http://127.0.0.1:5248/`: `output/netplay-parity-smoke-warm-final/*`.
- Restarted the default local room server on `127.0.0.1:8787` so it runs the current authoritative match code instead of the older pre-parity process. Health endpoint now returns OK.
- Remaining architectural note: netplay now matches single-player much more closely for core controls/combat/items/defense and many skill effects, but the online server still does not host the full single-player roguelite reward UI/state machine for sect + insight + relic + run-treasure progression. Do not describe that part as 100% identical until a full shared progression snapshot/reward-flow port is implemented.

2026-05-01 enemy animation regression fix

- User reported enemies that already had run/attack foot-frame spritesheets were now "floating" as a single image.
- Root cause: the recent boot-load optimization only preloaded run/attack spritesheets for `EnemyStartupAnimatedArtKinds`. Other enemies still loaded 8-direction idle portraits, but `Enemy` cached `hasRunArt` / `hasAttackArt` as false at construction time, so they permanently fell back to static directional images.
- Implemented:
  - Added shared enemy animated spritesheet metadata plus `createLoadedEnemyAnimations()` and `loadEnemyAnimatedArt()` in `src/assets/EnemyArt.ts`.
  - Kept BootScene's reduced startup preload, but reused the shared animation creation helper for startup kinds.
  - `WaveManager` now preloads animated enemy art for route options, selected encounters, Nightlord waves, and individual spawns.
  - `Enemy` now asks the animation manager dynamically whether the current run/attack animation exists, instead of permanently deciding at spawn time.
  - Added enemy art debug data into `render_game_to_text()` so browser checks can assert the actual active enemy animation key.
- Validation:
  - `npm.cmd run typecheck` passes.
  - Targeted Prettier check passes for changed files.
  - Targeted ESLint passes for changed files.
  - `npm.cmd test -- src\assets\__tests__\enemyArt.test.ts` passes.
  - `npm.cmd run build` passes.
  - `develop-web-game` client ran against `http://127.0.0.1:5250/?player=default`; the generic pass stayed in initial booting/selection timing, so a targeted Playwright validation was used for gameplay.
  - Targeted browser validation spawned `jinyiGuard` (not in startup animated preload) and confirmed:
    - run key: `enemy_jinyi_guard_run_left_anim`
    - attack key: `enemy_jinyi_guard_attack_left_anim`
    - browser errors: none
  - Visual artifacts:
    - `output/enemy-animation-targeted-clean/jinyi-guard-run.png`
    - `output/enemy-animation-targeted-clean/jinyi-guard-attack.png`
    - `output/enemy-animation-targeted-clean/enemy-animation-result.json`

2026-05-01 grass map prop collision pass

- User added two grass-map visible overlays with Codex App built-in Image Gen only:
  - rice-paddy-village-entrance at world (-2816, 1536), 1536 x 1536.
  - tea-pavilion-relay-station at world (-512, 1536), 1536 x 1536.
- No OpenAI API, no OPENAI_API_KEY, no .env.local, and no OpenAI SDK were used.
- Added overlay assets and manifest entries under public/assets/maps/night-reign-art/.
- Added collision coverage to public/assets/maps/night-reign-prototype.tmj, then tightened over-expanded older visible overlay collisions:
  - north-ridge-waterfall: removed 51 low-coverage edge collision tiles.
  - west-bamboo-grove: removed 39 low-coverage edge bamboo collision tiles.
- Regenerated collision-structures art/control mask after collision edits.
- Current collision tile total is 1204 in both public and dist map TMJ files.
- Validation passed: npm.cmd run art:map:collision-structures and npm.cmd run build.
- Useful preview outputs:
  - output/collision-debug/north-ridge-collision-after.png
  - output/collision-debug/west-grove-collision-after.png
  - output/collision-debug/grass-updated-collision-preview.png
  - output/collision-debug/visible-plus-collision-structures-1024.png

2026-05-02 north ridge collision inward shrink

- User pointed out the north-ridge-waterfall collision still felt too expanded and strict, especially on the left and right outer wings.
- Applied one 8-neighbor inward erosion pass only to the north-ridge-waterfall collision region.
- North ridge collision tiles changed from 300 to 195; removed 105 outer-ring edge tiles.
- Total collision tiles changed from 1204 to 1099.
- Regenerated collision structures and full-map debug preview:
  - public/assets/maps/night-reign-art/props/collision-structures.webp
  - public/assets/maps/night-reign-art/control/collision-structures-mask.png
  - output/collision-debug/grass-updated-collision-preview.png
  - output/collision-debug/visible-plus-collision-structures-1024.png
- Updated output/collision-debug/preview.html to show the full-map collision preview first.
- Validation:
  - npm.cmd run art:map:collision-structures passes.
  - npm.cmd run build passes.
  - public and dist night-reign-prototype.tmj both report total collision 1099 and north ridge 195.

2026-05-01 player weapon integrated attack follow-up

- User reported monk + sword still looked like unarmed monk fists with a floating sword, and asked to find existing integrated weapon art first, restore what exists, generate missing art with Codex App built-in Image Gen only, and avoid OpenAI API / OPENAI_API_KEY / .env.local / openai SDK.
- Confirmed existing true non-baked weapon-integrated art is mostly run-only:
  - Restored/protected 38 candidate non-baked artpass/integrated files via `scripts/restore-player-weapon-integrated-variants.mjs`.
  - Before this pass there were 0 non-baked weapon-specific attack sheets; all 576 manifest attack entries were `_baked_` programmatic composites.
- Implemented runtime safety:
  - Weapon variant animations now require integrated/non-baked art for every action, including light/heavy attacks.
  - Startup only loads integrated weapon art for the selected character + starting weapon instead of all baked variants for all weapons.
  - Weapon/sect switches lazily request matching integrated weapon art and create animations after load.
  - Baked attack sheets are no longer used as if they were true integrated art, preventing the red/floating weapon rectangle problem from returning.
- Generated new monk + sword true integrated attack art using Codex App built-in Image Gen only:
  - Generated 10 source sheets in `C:\Users\111\.codex\generated_images\019de18d-d0f2-75b1-8a6d-d6ef3e43b5be`.
  - Processed to 16 attack spritesheets under `public/assets/characters/player/weapon_variants/`:
    - `player_monk_sword_light_attack_<direction>_artpass_v1.png`
    - `player_monk_sword_heavy_attack_<direction>_artpass_v1.png`
  - Updated `player_weapon_variants_manifest.json` so monk+sword light/heavy attack entries point to the new artpass files.
  - Review contact sheet: `output/ai-art/player/review/player_monk_sword_attack_v1_contact.png`.
- Validation:
  - Runtime debug confirms monk+sword uses `player_monk_sword_light_attack_*_weapon_variant_anim` and `player_monk_sword_heavy_attack_*_weapon_variant_anim`.
  - Runtime screenshots/crops:
    - `output/monk-sword-integrated-runtime-forced/monk-sword-light-forced.png`
    - `output/monk-sword-integrated-runtime-forced/monk-sword-heavy-forced.png`
    - `output/monk-sword-integrated-runtime-forced/monk-sword-light-crop.png`
    - `output/monk-sword-integrated-runtime-forced/monk-sword-heavy-crop.png`
  - `npm.cmd run typecheck` passes.
  - Targeted Prettier check passes.
  - `npm.cmd test -- src\assets\__tests__\playerArt.test.ts` passes.
  - Targeted ESLint passes.
  - `npm.cmd run build` passes.
- Remaining honest coverage note:
  - Current true non-baked weapon-specific attack coverage is 16/576, all for monk+sword.
  - Other character+weapon attack entries remain baked in the manifest but are intentionally ignored by runtime until true integrated art exists.
  - Full 6 characters x 6 weapons x 2 attacks x 8 directions still needs a large built-in Image Gen batch over the remaining 35 character/weapon pairs; do not claim the full 576 true integrated attack set is complete yet.

2026-05-02 grass map empty-area scenery fill

- Added the existing `riverside-dock` POI art plate to `public/assets/maps/night-reign-art/manifest.json`.
  - Placement: world x 512, y -2048, 1024 x 1024, depth -16.
  - Purpose: fill the sparse northeast/mid-right area around the existing Tiled `Riverside Dock` anchor without generating new art.
- Validation:
  - Manifest JSON parses and the referenced `public/assets/maps/night-reign-art/poi/riverside-dock.webp` asset exists.
  - `npm.cmd run build` passes; Vite still reports the pre-existing duplicate-key warnings in `src/combat/PlayerAttack.ts`.
  - Vite dev server started at `http://127.0.0.1:5173/`.
  - `develop-web-game` Playwright client ran after a longer load wait and reached in-game state; no error JSON files were produced.
  - Additional manifest-composited preview generated at `output/riverside-dock-map-preview.png`, confirming the dock fills the intended area.

2026-05-01 netplay progression parity completion

- Finished the server-side progression parity pass for online play:
  - join payload now carries selected sect, martial insights, relics, and run treasures into the authoritative room.
  - server player state now tracks progression, starting weapon, combo state, last damage time, and dash-skill treasure window.
  - authoritative math now applies shared progression-aware damage, speed, damage reduction, regeneration, cooldown, item heal, combo/counter, and skill helpers.
  - client-side netplay snapshots sync the server weapon/combo/progression fields back onto the local Player so online visuals and HUD stay in step.
- Fixed protocol compression regression:
  - compact snapshots still omit default progression/weapon/combo fields for bandwidth.
  - decoder now rehydrates those defaults so compact wire messages round-trip to full snapshot objects.
- Fixed a typecheck blocker in GameScene by restoring the local record type guard used by lazy weapon-variant art loading.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npx.cmd eslint src\server\AuthoritativeMatch.ts src\server\Protocol.ts src\game\MultiplayerRoomClient.ts src\scenes\GameScene.ts src\entities\Player.ts` passes.
  - `npx.cmd prettier --check src\server\AuthoritativeMatch.ts src\server\Protocol.ts src\game\MultiplayerRoomClient.ts src\scenes\GameScene.ts src\entities\Player.ts` passes.
  - targeted tests pass: authoritative match, multiplayer room client, room soak, protocol; 88 tests.
  - full `npm.cmd run check` passes: lint, format check, typecheck, 60 Vitest files / 530 tests, production build.
  - netplay warm smoke passes against `http://127.0.0.1:5248/`: `output/netplay-progression-parity-smoke-warm/*`.
  - netplay cold retry smoke passes: `output/netplay-progression-parity-smoke-cold-retry/*`.
  - Inspected running/item/dash-guard screenshots; player sprite is visible, blue team marker is only a foot ring, opening inventory is present, qi potion use does not advance attack sequence, and dash/guard state appears in authoritative snapshots.
- Restarted default local room server on `127.0.0.1:8787`; health endpoint returns OK.
- Remaining architectural note:
  - online core combat/items/defense/progression math now follows the single-player standard much more closely.
  - the full single-player roguelite reward-card/UI flow is still not completely server-hosted; do not call online and single-player 100% identical in that reward-flow layer until it is explicitly ported/shared.

2026-05-02 netplay reward parity continuation

- Resumed the next parity pass after server-authoritative reward offer/claim work had been added.
- Fixed `scripts/process-player-idle-artpass.mjs` so full lint can proceed:
  - added the missing CLI argument helper.
  - added latest generated-image folder discovery.
  - added the missing art-pass suffix helper used by manifest writes.
  - formatted the script with Prettier.
- Validation so far:
  - `npx.cmd eslint scripts/process-player-idle-artpass.mjs` passes.
  - `npx.cmd prettier --check scripts/process-player-idle-artpass.mjs` passes.
- Completed the follow-up parity fixes:
  - protocol snapshot compression now has a fast path for default progression/reward objects, keeping the room soak budget stable after adding reward state.
  - qi-restoration opportunities now stay immediate like single-player; they no longer open an extra online-only insight/reward choice.
  - multiplayer debug text now exposes opportunity states so browser smoke can verify server reward offers without guessing map positions.
  - `smoke-netplay-room.mjs` now supports `--reward-check`, drives to a growth opportunity, verifies the server pending reward panel, clicks a reward, and confirms `lastProcessedRewardSequence` advances.
  - local room server accepts optional `ENEMY_DAMAGE_SCALE`; smoke uses `0` only for deterministic validation so random enemies do not interrupt input/reward checks.
- Final validation:
  - `npm.cmd run check` passes: lint, format check, typecheck, 60 Vitest files / 537 tests, production build.
  - `npm.cmd run smoke:netplay-room -- --hud-item-check --dash-guard-check --reward-check --output-dir output/netplay-reward-parity-smoke` passes with no console errors.
  - Inspected screenshots:
    - `output/netplay-reward-parity-smoke/netplay-room-running.png`
    - `output/netplay-reward-parity-smoke/netplay-hud-item-after-click.png`
    - `output/netplay-reward-parity-smoke/netplay-dash-guard-after-inputs.png`
    - `output/netplay-reward-parity-smoke/netplay-reward-offer.png`
    - `output/netplay-reward-parity-smoke/netplay-reward-after-claim.png`
  - Default room server was restarted on `127.0.0.1:8787`; health endpoint returns OK, listener PID recorded in `.codex-room-server.pid`.
- Current honest status:
  - online now shares the core combat/items/defense/progression/reward-claim standards much more closely with single-player.
  - the online reward choice panel is still a compact multiplayer HUD panel, not the full single-player card presentation; behavior is server-authoritative and tested, but visual presentation is intentionally simpler for now.

2026-05-02 monk+sword integrated idle/run art follow-up

- User reported monk+sword attacks looked correct but walking/standing still looked empty-handed.
- Confirmed `monk+sword+idle` manifest entries were still `_baked_` and therefore ignored by the integrated-art runtime safety path, causing fallback to base monk idle art.
- Used Codex App built-in Image Gen only, no OpenAI API/SDK/env file, to generate one 5x4 source sheet for male monk holding an integrated jian sword in idle stance.
- Processed the source with `scripts/process-player-idle-artpass.mjs --generated-dir "C:\Users\111\.codex\generated_images\019de18d-d0f2-75b1-8a6d-d6ef3e43b5be" --character monk --weapon sword --version v1`.
- Added/updated 8 true integrated idle spritesheets under `public/assets/characters/player/weapon_variants/`:
  - `player_monk_sword_idle_<direction>_artpass_v1.png`
- Updated `player_weapon_variants_manifest.json` so all `monk+sword+idle` entries now point to `gpt-image-2-monk-sword-integrated-idle-v1`, matching the already-integrated `run`, `lightAttack`, and `heavyAttack` entries.
- Visual review:
  - Source image: `C:\Users\111\.codex\generated_images\019de18d-d0f2-75b1-8a6d-d6ef3e43b5be\ig_063cd1fdd600d9230169f5506e70b0819595f183823dfac7f6.png`
  - Contact sheet: `output/ai-art/player/review/player_monk_sword_idle_v1_contact.png`
  - Runtime screenshots/crops: `output/monk-sword-idle-run-runtime/monk-sword-idle-crop.png`, `output/monk-sword-idle-run-runtime/monk-sword-run-crop.png`
- Runtime validation against `http://127.0.0.1:5262/?player=monk` with sect `wanderingSword`:
  - idle debug key: `player_monk_sword_idle_down_weapon_variant_anim`
  - run debug key: `player_monk_sword_run_right_weapon_variant_anim`
  - browser console errors: none
- Checks passed:
  - `npx.cmd prettier --check scripts\process-player-idle-artpass.mjs public\assets\characters\player\weapon_variants\player_weapon_variants_manifest.json`
  - `npm.cmd run build`
  - `npm.cmd run typecheck`
  - `npm.cmd test -- src\assets\__tests__\playerArt.test.ts`
  - `npx.cmd eslint scripts\process-player-idle-artpass.mjs`
- Honest coverage note: monk+sword now has true integrated idle/run/lightAttack/heavyAttack. Full 6 characters x 6 weapons coverage is still not complete; runtime continues to ignore baked variants where true integrated art is missing.

2026-05-02 monk all listed weapon art completion

- User asked to use the coverage table as the plan and fill all monk weapon types to match sword coverage.
- Added `scripts/process-monk-weapon-grid-artpass.mjs`:
  - Processes one Image Gen grid source per action into 8-direction transparent spritesheets.
  - Supports `idle`, `run`, `lightAttack`, `heavyAttack`.
  - Mirrors right-facing source directions into left directions.
  - Updates `public/assets/characters/player/weapon_variants/player_weapon_variants_manifest.json`.
  - Generates per-action contact sheets under `output/ai-art/player/review/`.
  - Includes component-based extraction so a source grid that drifts across cells does not cut characters/weapons in half.
- Used Codex App built-in Image Gen only, no OpenAI API/SDK/env file, to generate missing monk integrated art for:
  - `saber`: idle/run/lightAttack/heavyAttack
  - `spear`: idle/run/lightAttack/heavyAttack
  - `crossbow`: idle/run/lightAttack/heavyAttack
  - `bell`: idle/run/lightAttack/heavyAttack
  - `whisk`: idle/run/lightAttack/heavyAttack
- The existing `sword` integrated coverage was kept.
- Final manifest coverage for monk is now:
  - `sword`: idle 8/8, run 8/8, lightAttack 8/8, heavyAttack 8/8
  - `saber`: idle 8/8, run 8/8, lightAttack 8/8, heavyAttack 8/8
  - `spear`: idle 8/8, run 8/8, lightAttack 8/8, heavyAttack 8/8
  - `crossbow`: idle 8/8, run 8/8, lightAttack 8/8, heavyAttack 8/8
  - `bell`: idle 8/8, run 8/8, lightAttack 8/8, heavyAttack 8/8
  - `whisk`: idle 8/8, run 8/8, lightAttack 8/8, heavyAttack 8/8
- Runtime validation:
  - Generated `output/monk-all-weapons-runtime/monk-all-weapons-action-matrix.png`.
  - `output/monk-all-weapons-runtime/result.json` confirms all 24 runtime animation keys are weapon variants, for example:
    - `player_monk_saber_idle_down_weapon_variant_anim`
    - `player_monk_spear_run_right_weapon_variant_anim`
    - `player_monk_crossbow_light_attack_up_left_weapon_variant_anim`
    - `player_monk_bell_heavy_attack_up_left_weapon_variant_anim`
    - `player_monk_whisk_heavy_attack_up_left_weapon_variant_anim`
  - The validation run reported non-blocking Phaser console messages about existing sword texture keys during repeated test-page restarts, but all requested monk weapon/action animation keys resolved to integrated weapon variant animations.
- Checks:
  - `npx.cmd prettier --check scripts\process-monk-weapon-grid-artpass.mjs public\assets\characters\player\weapon_variants\player_weapon_variants_manifest.json` passes.
  - `npx.cmd eslint scripts\process-monk-weapon-grid-artpass.mjs` passes.
  - `npm.cmd test -- src\assets\__tests__\playerArt.test.ts` passes.
  - `npm.cmd run build` passes.
  - `npm.cmd run typecheck` is currently blocked by unrelated pre-existing/in-progress gameplay/server typing errors in `src/combat/SkillLoadout.ts` and `src/server/__tests__/authoritativeMatch.test.ts`; no player-art files are implicated.

2026-05-02 monk bell side-run gait fix

- User noticed monk holding bell/盅 looked like the side run frames were sliding because the foot positions were too similar in the generated right/left run spritesheet.
- Confirmed `output/ai-art/player/review/player_monk_bell_run_v1_contact.png` had weak leg-cycle variation on `bell run right` and mirrored `bell run left`.
- Regenerated monk+bell run source with Codex App built-in Image Gen only, emphasizing true 8-frame side gait with alternating foot contact, passing poses, airborne/stride frames, arm/robe movement, and no static sliding.
- Processed with `scripts/process-monk-weapon-grid-artpass.mjs --character monk --weapon bell --action run --version v2`.
- Updated manifest so `monk/bell/run/*` points to:
  - `player_monk_bell_run_<direction>_artpass_v2.png`
  - `gpt-image-2-monk-bell-integrated-run-v2`
- Visual review:
  - Contact sheet: `output/ai-art/player/review/player_monk_bell_run_v2_contact.png`
  - Runtime crops: `output/monk-bell-run-v2-runtime/monk-bell-run-right-v2.png`, `output/monk-bell-run-v2-runtime/monk-bell-run-left-v2.png`
- Runtime validation:
  - right key: `player_monk_bell_run_right_weapon_variant_anim`
  - left key: `player_monk_bell_run_left_weapon_variant_anim`
  - browser console errors: none
- Checks passed:
  - `npx.cmd prettier --check scripts\process-monk-weapon-grid-artpass.mjs public\assets\characters\player\weapon_variants\player_weapon_variants_manifest.json`
  - `npm.cmd run build`

2026-05-02 Codex check of DS netplay reward UI pass

- User asked Codex to verify DeepSeek's multiplayer reward-card UI alignment pass.
- Verified commands:
  - Targeted eslint over reported files plus `src/game/bootstrap.ts`: passes.
  - Targeted prettier check over reported files plus `src/game/bootstrap.ts`: passes.
  - Targeted tests for authoritative match, protocol, room server, multiplayer room client: 4 files / 123 tests passed.
  - `npm.cmd run check`: passes, 60 files / 537 tests, production build passes.
  - `npm.cmd run smoke:netplay-room -- --hud-item-check --dash-guard-check --reward-check --output-dir output/netplay-reward-ui-parity-codex-check`: passes.
- Manual screenshot inspection failed the UI acceptance:
  - `output/netplay-reward-ui-parity-codex-check/netplay-reward-offer.png` shows the reward card stuck at the panel origin/top-left area rather than laid out inside the panel.
  - Text is cramped/overlapped and a panel/card border line stretches across the screen.
  - Smoke still passes because it clicks the actual misplaced card position exposed by `getRewardCardPositions`.
- Likely root cause:
  - `src/scenes/UIScene.ts` updates card visibility/offer ids in `updateMultiplayerRewardPanel`, but does not relayout after the cards become visible.
  - The smoke state confirms card world position equals panel position: card and panel both at the same coordinates.
- Conclusion:
  - DS pass is not visually acceptable yet. Logic is OK, but reward UI is not actually aligned to the single-player card presentation.

2026-05-02 Codex direct fix of netplay reward UI alignment

- User asked Codex to directly fix the DS multiplayer reward-card UI issue.
- Fixed `src/scenes/UIScene.ts`:
  - `updateMultiplayerRewardPanel` now relayouts the reward panel immediately after offer cards become visible, so cards are positioned inside the panel on the first displayed frame.
  - `layoutMultiplayerRewardPanel` now resizes the Phaser rectangle background with `setSize(...)`, keeping fill geometry and stroke width aligned after compacting the panel to fewer reward options.
- Validation:
  - `npx.cmd eslint src/scenes/UIScene.ts`: passes.
  - `npx.cmd prettier --check src/scenes/UIScene.ts`: passes.
  - `npm.cmd run smoke:netplay-room -- --hud-item-check --dash-guard-check --reward-check --output-dir output/netplay-reward-ui-parity-fixed-2`: passes with no console errors.
  - Inspected screenshots:
    - `output/netplay-reward-ui-parity-fixed-2/netplay-reward-offer.png`: reward card is centered inside the compact panel; no old-width horizontal border line remains.
    - `output/netplay-reward-ui-parity-fixed-2/netplay-reward-after-claim.png`: reward panel closes after server claim is processed.
  - `npm.cmd run check`: passes, including lint, format check, typecheck, 60 Vitest files / 537 tests, and production build.
  - Skill Playwright client sanity check against `http://127.0.0.1:5173`: passes; inspected `output/web-game-codex-reward-ui-fixed/shot-0.png`, character-select UI renders nonblank with no visible startup breakage.
- Local room server check:
  - `http://127.0.0.1:8787/api/health` returns OK.
  - Listener PID `2012` matches `.codex-room-server.pid`.

2026-05-02 Codex netplay reward single-player parity pass

- User asked to continue the next single-player/multiplayer parity step directly, with DS prompt only if needed.
- No DS handoff was needed for this pass.
- Updated multiplayer reward presentation in `src/scenes/UIScene.ts`:
  - multiplayer reward panel now uses the single-player style large centered reward panel: 680x360 frame, centered title, hint line, 168x214 reward cards, matching badge/title/description/recommendation spacing.
  - reward tooltips from skills/items/treasures are cleared while a server reward panel is open so stale HUD tooltips cannot overlap the reward choice.
  - card text wrapping and category colors now match the single-player reward card language more closely.
- Closed a server data drift in `src/server/AuthoritativeMatch.ts` and `src/combat/SkillLoadout.ts`:
  - server skill-stat rewards now reuse the single-player stat reward option source instead of hardcoded English labels and the wrong recommendation metadata.
  - verified in smoke that `maxQi` now appears as `内力上限` with the single-player description/recommendation.
- Added multiplayer replacement-choice support:
  - if a server reward grants a new random skill while random slots are full, the HUD opens a replacement choice and sends the chosen `replaceSlot` to the server.
  - if a run treasure reward arrives while treasure slots are full, the HUD offers replacement buttons plus a conversion/resonance choice with no `replaceSlot`.
  - `GameScene` now forwards HUD-provided `replaceSlot` for new-skill and run-treasure reward claims instead of defaulting treasure replacement to slot 0.
  - `src/server/__tests__/authoritativeMatch.test.ts` now covers explicit replacement slots for both full skill bars and full run treasure loadouts.
- Hardened `scripts/smoke-netplay-room.mjs`:
  - reward smoke now accepts the legitimate case where claiming one reward immediately opens a new pending reward because the player is already inside another opportunity.
  - console filtering includes only known transient large map tile `net::ERR_FAILED` resource failures by URL.
- Validation:
  - targeted ESLint and Prettier checks over touched files pass.
  - targeted tests pass: `authoritativeMatch.test.ts` and `skillRewardSimulation.test.ts`, 52 tests.
  - `npm.cmd run smoke:netplay-room -- --hud-item-check --dash-guard-check --reward-check --output-dir output/netplay-reward-replacement-choice-smoke` passes with no console errors.
  - inspected `output/netplay-reward-replacement-choice-smoke/netplay-reward-offer.png`: reward panel is centered, text is Chinese/single-player sourced, no stale tooltip overlap.
  - `npm.cmd run check` passes: lint, format check, typecheck, 60 test files / 538 tests, production build.
  - Skill Playwright client sanity check against `http://127.0.0.1:5173` passes; inspected `output/web-game-codex-reward-replacement-choice/shot-0.png`.
- Remaining honest parity note:
  - core combat/items/defense/progression/reward presentation/reward replacement are now much closer.
  - a final 100% claim still needs a broader parity audit for less common edge flows such as treasure overflow conversion visual parity, insight-specific online choices if they become server-deferred, and long-run multiplayer end/reward persistence UX.

2026-05-02 Codex netplay reward replacement专项 smoke in progress

- Started the next parity hardening step: add an end-to-end smoke path for server-authoritative full-slot reward replacement.
- Implementation in progress:
  - room server exposes a narrow debug setup method for full random-skill and full run-treasure reward scenarios.
  - local room registry will only serve the debug HTTP endpoint when `ENABLE_ROOM_DEBUG_API=1`.
  - browser test hook now exposes multiplayer replacement-button positions for smoke automation.
  - `scripts/smoke-netplay-room.mjs` has a new `--reward-replacement-check` path that clicks the reward card, clicks a replacement slot, and verifies the authoritative snapshot changed.

2026-05-02 Codex netplay reward replacement专项 smoke complete

- Completed and verified the full-slot replacement smoke pass.
- Changed files:
  - `src/server/RoomServer.ts`: added a narrow debug setup method that creates deterministic full-skill/full-run-treasure pending reward scenarios and immediately broadcasts the updated snapshot.
  - `src/server/WebSocketRoomAdapter.ts`: added a gated `POST /api/debug/rooms/:roomId/reward-replacement` endpoint for smoke-only setup; it is unavailable unless debug options are enabled and still honors room-token auth.
  - `src/server/localRoomServer.ts`: wires the debug endpoint only when `ENABLE_ROOM_DEBUG_API=1`.
  - `src/game/bootstrap.ts`: exposes `getRewardReplacementButtonPositions()` for browser automation.
  - `scripts/smoke-netplay-room.mjs`: added `--reward-replacement-check`, with full-skill and full-treasure offer/replacement/after-claim screenshots and state JSON.
  - `src/server/__tests__/roomServer.test.ts`: covers the gated debug endpoint and token requirement.
- Validation:
  - `npx.cmd eslint ...` over touched files: passes.
  - `npx.cmd prettier --check ...` over touched files: passes.
  - `npm.cmd test -- src\server\__tests__\roomServer.test.ts src\server\__tests__\authoritativeMatch.test.ts`: passes, 80 tests.
  - `npm.cmd run smoke:netplay-room -- --reward-replacement-check --output-dir output\netplay-reward-replacement-specialized-smoke`: passes; verified slot 4 skill replacement to `bladeStorm` and slot 2 treasure replacement to `thunderSwordHeart`; no console errors.
  - inspected key screenshots in `output\netplay-reward-replacement-specialized-smoke`: full-skill replacement, full-treasure offer/replacement/after-claim render correctly.
  - `npm.cmd run smoke:netplay-room -- --hud-item-check --dash-guard-check --reward-check --reward-replacement-check --output-dir output\netplay-reward-replacement-all-smoke`: passes; item use does not send attack, dash/guard sync, normal rewards, and full replacement flows all work together.
  - inspected key screenshots in `output\netplay-reward-replacement-all-smoke`: reward cards and replacement buttons are centered/readable.
  - `npm.cmd run check`: passes; lint, format, typecheck, 60 Vitest files / 539 tests, production build.
  - `develop-web-game` Playwright sanity against `http://127.0.0.1:5173`: screenshots `output\web-game\shot-0.png` and `shot-1.png` render the character-select UI normally.
- Current next-step suggestion:
  - The highest-value remaining parity work is a longer online-vs-single-player audit for rare reward branches and end-of-run persistence/summary UX, not an urgent blocker for normal online play.

2026-05-02 Codex netplay treasure conversion专项 smoke in progress

- User said "下一步"; continued with the next highest-value low-frequency parity branch.
- Goal: cover full run-treasure inventory choosing the "转化/共鸣" path instead of a replacement slot.
- In-progress changes:
  - `scripts/smoke-netplay-room.mjs` now adds a third `--reward-replacement-check` scenario: full treasure conversion.
  - The scenario clicks the conversion button with no `replaceSlot`, then verifies the server snapshot has unchanged run treasures and increased permanent `skillDamageBonus`.
  - `compactRewardState` now includes `skillRewardStats`, `maxHealth`, and `maxQi` for stronger reward-branch diagnostics.
  - `src/server/__tests__/authoritativeMatch.test.ts` now covers no-`replaceSlot` full-treasure conversion applying the stat reward instead of replacing a treasure.
- First smoke attempt found that the server/UI path was working but `MultiplayerRoomClient.getTextSnapshot()` did not expose `skillRewardStats`, so the smoke could not assert the permanent stat increase. Added that debug-text field in `src/game/MultiplayerRoomClient.ts`.

2026-05-02 Codex netplay treasure conversion smoke complete

- Completed and verified the full run-treasure overflow conversion branch.
- Changed files:
  - `scripts/smoke-netplay-room.mjs`: `--reward-replacement-check` now covers full-skill replacement, full-treasure replacement, and full-treasure conversion with no `replaceSlot`.
  - `src/server/__tests__/authoritativeMatch.test.ts`: added the no-`replaceSlot` full-treasure conversion assertion.
  - `src/game/MultiplayerRoomClient.ts`: multiplayer text snapshots now expose `skillRewardStats` so smoke checks can verify permanent stat changes.
  - `src/combat/WaveManager.ts`: removed an unused `Levels` import found by the final lint pass.
- Validation:
  - targeted ESLint, Prettier, and server/client tests passed before the final all-up run.
  - `npm.cmd run smoke:netplay-room -- --reward-replacement-check --output-dir output\netplay-reward-treasure-conversion-smoke-2` passes.
  - `npm.cmd run smoke:netplay-room -- --hud-item-check --dash-guard-check --reward-check --reward-replacement-check --output-dir output\netplay-reward-conversion-all-smoke` passes. It verifies item use does not send attack, dash/guard sync, normal rewards, full skill replacement, full treasure replacement, and full treasure conversion.
  - inspected `output\netplay-reward-conversion-all-smoke\netplay-reward-full-treasure-conversion-replacement.png` and `...\netplay-reward-full-treasure-conversion-after-claim.png`; the conversion button renders and the reward panel closes after claim.
  - final `npm.cmd run check` passes: lint, format check, typecheck, 60 Vitest files / 539 tests, production build.
  - one earlier all-up check saw a transient room soak max-tick spike under parallel test load; the soak test passed alone and the full `npm.cmd run check` rerun passed without code relaxation.
  - `develop-web-game` Playwright sanity against `http://127.0.0.1:5173` passes. Inspected `output\web-game\shot-0.png` / `shot-1.png` for character-select rendering and `output\web-game-netplay-final-gameplay-clicked\shot-2.png` / `shot-3.png` for in-game rendering. No console error artifacts were generated.
  - local room server health endpoint `http://127.0.0.1:8787/api/health` returns OK.
- Current next-step suggestion:
  - Normal online play is now covered for the core parity paths that previously drifted: items, no-attack item use, dash/guard, rewards, full-slot replacement, and treasure conversion.
  - Remaining lower-priority parity work should focus on long-run/end-of-run summary and persistence UX, plus any future insight-specific online choices if they are moved to server-deferred flow.

2026-05-02 Codex sect weapon lock completion

- User clarified the design goal: one sect should keep one main weapon because the fixed three skills belong to that weapon identity; Q/E-style weapon swapping makes fixed skills feel mismatched.
- Completed the runtime lock:
  - Removed normal gameplay and network-playtest `weaponPrev` / `weaponNext` input handling from `src/scenes/GameScene.ts`.
  - Removed `weaponPrev` / `weaponNext` from `InputManager` default keyboard actions, leaving Q available for qi-burst style input instead of weapon cycling.
  - Removed the HUD help text that advertised `Q/E切换武器`.
  - Removed the unused runtime `switchWeaponPrev` / `switchWeaponNext` methods.
  - Kept the dev-only `setPlayerWeaponForTest()` hook for art/debug validation only.
- Hardened the authoritative server:
  - `prepareAuthoritativeWeaponAttack` now always resolves weapon attacks from the server player state seeded by sect progression.
  - Client-supplied `weaponKind` no longer changes the server player weapon or attack spec.
  - Added/updated server tests proving a forged `weaponKind` request still uses the joined sect weapon.
- Fixed the compile blocker left by the prior pass:
  - Removed duplicate `nextLightAt` / `nextHeavyAt` keys in `src/combat/PlayerAttack.ts`.
  - Added a unit test for `weaponTempo` cooldown reduction on current main-weapon attacks.
- Validation:
  - `npm.cmd run check` passes: lint, format check, typecheck, 60 Vitest files / 543 tests, production build.
  - Targeted search found no remaining `weaponPrev`, `weaponNext`, `Q/E切换武器`, `switchWeaponPrev`, `switchWeaponNext`, or server `request.weaponKind` usage.
  - `develop-web-game` Playwright client against `http://127.0.0.1:5173` rendered the character-select UI with no console error artifacts.
  - Direct Playwright keypress check entered the sect/loadout screen, pressed E then Q, and `render_game_to_text` kept `player.weapon: "sword"` before and after; no console errors.

2026-05-02 Codex netplay tile collision parity complete

- User reported that online play seemed to ignore the single-player collision layer and could stand on blocked mountain/waterfall map art.
- Confirmed the drift:
  - single-player uses the Tiled collision layer through `TilemapArena.getCollisionLayer()` and Phaser colliders.
  - authoritative multiplayer movement previously constrained only to rectangular arena bounds, so server players/enemies/skill displacement could enter collision art.
- Added shared collision logic in `src/game/TileCollision.ts` and reused it from `src/arenas/TilemapArena.ts`.
- Wired the authoritative server to the same collision grid in `src/server/AuthoritativeMatch.ts`:
  - normal player movement, dash displacement, enemy movement, skill displacement, player spawns, and enemy spawn anchors are constrained/projected against the walkable grid.
- `src/server/LocalRoomDefaults.ts` now loads `public/assets/maps/night-reign-prototype.tmj` and builds the online navigation grid from the same survival collision layer origin used by the client map.
- Added/updated tests in `src/server/__tests__/authoritativeMatch.test.ts`:
  - synthetic wall-grid test blocks movement at collision cells.
  - real-map waterfall/ridge test verifies online movement cannot cross the blocked collision area.
- Validation:
  - targeted ESLint/Prettier over touched files passed.
  - targeted server/client tests passed: `authoritativeMatch.test.ts`, `multiplayerRoomClient.test.ts`, `protocol.test.ts`, `roomServer.test.ts` (127 tests).
  - `npm.cmd run check` passed: lint, format check, typecheck, 60 test files / 541 tests, production build.
  - restarted local room server; health endpoint `http://127.0.0.1:8787/api/health` returned OK.
  - multiplayer smoke `npm.cmd run smoke:netplay-room -- --dash-guard-check --output-dir output\netplay-collision-parity-smoke` passed with no console errors.
  - inspected screenshots in `output\netplay-collision-parity-smoke`; multiplayer character renders normally and the foot ring does not cover the character.
  - develop-web-game Playwright sanity against local gameplay passed after a longer start wait; inspected `output\web-game-collision-fix-gameplay\shot-0.png`, `shot-1.png`, and `shot-2.png`. Character-select and in-game reward/resting views render nonblank with visible HUD/player state.
- Cleanup:
  - removed temporary `output/playwright-start-wait-actions.json`.
- Post-resume runtime check:
  - after reconnecting to the task, the old local room server process was gone and `http://127.0.0.1:8787/api/health` was unreachable.
  - restarted `npm.cmd run server:dev`; health now returns OK on `127.0.0.1:8787`.
  - reran `npm.cmd run smoke:netplay-room -- --dash-guard-check --output-dir output\netplay-collision-post-restart-smoke`; it passed with no console errors and screenshots show the player/HUD/foot ring rendering normally.
- Current next-step suggestion:
  - Collision parity is now fixed for normal authoritative online movement. Next parity audit, if needed, should focus on rare long-run/end-of-run persistence and summary UX rather than basic movement/collision.

2026-05-03 Codex sunflower map prop placement

- User wanted the sunflower second-pass map art placed above the solo spawn, between the north ridge waterfall and the spawn garden.
- Updated `public/assets/maps/night-reign-art/manifest.json`:
  - bumped `assetRevision` to `20260503002000`.
  - added enabled `props` entry `sunflower-field` after `north-ridge-waterfall`.
  - placement: `x=-768`, `y=-1536`, `width=1536`, `height=1024`, `depth=-15.8`, `alpha=1`.
- Validation:
  - JSON parse check confirms the new manifest entry and revision.
  - `npx.cmd prettier --check public\assets\maps\night-reign-art\manifest.json` passes.
  - `npm.cmd run typecheck` passes.
  - Clean Vite server on `127.0.0.1:5174` loaded the game without console/page errors during the sunflower check.
  - Browser network capture confirms the runtime requested `/assets/maps/night-reign-art/props/sunflower-field.webp?v=20260503002000`.
- Note:
  - Screenshot `output/sunflower-network-5174/after-load.png` is still on the initial loadout overlay, so it proves the game loaded but does not cleanly show the flower area. Network capture proves the prop is loaded by the active map art pipeline; next visual polish pass can move the camera/player to `y≈-1040` or temporarily hide the loadout overlay for a clean composition check.

2026-05-03 Codex reed field placement correction

- User caught that the first reed-field placement overlapped the original sunflower-field art footprint, which must stay reserved even while disabled.
- Moved `south-reed-field` in `public/assets/maps/night-reign-art/manifest.json` to a west-center open area:
  - placement: `x=-1984`, `y=-576`, `width=1024`, `height=768`, `depth=-15.85`, `alpha=1`.
  - bumped the reed asset URL cache query to `v=20260503102000`.
- Validation:
  - all existing POIs/props, including disabled `sunflower-field`, were treated as occupied and inflated by 160px; overlap count is 0.
  - the reed field samples 192 map tiles and covers 0 collision tiles.
  - `npx.cmd prettier --check public\assets\maps\night-reign-art\manifest.json` passes.
  - `npm.cmd run typecheck` passes.
- Collision layer was not edited.

2026-05-03 Codex sunflower visibility restore

- User reported the sunflower field was still missing after the reed-field move.
- Confirmed `sunflower-field` asset still exists and its original placement remained unchanged:
  - placement: `x=-768`, `y=-1536`, `width=1536`, `height=1024`.
- Restored `sunflower-field.enabled` to `true` in `public/assets/maps/night-reign-art/manifest.json` and bumped `assetRevision` to `20260503103000`.
- Confirmed `collision-structures` remains disabled, `south-reed-field` remains enabled at `x=-1984`, `y=-576`, and the sunflower/reed rectangles do not overlap, even with the sunflower rect inflated by 160px.
- `npx.cmd prettier --check public\assets\maps\night-reign-art\manifest.json` passes.

2026-05-03 Codex sunflower display scale adjustment

- User reported the restored sunflower field rendered too large relative to the player.
- Scaled the manifest display box for `sunflower-field` down while preserving the original center at `(0, -1024)`:
  - old placement: `x=-768`, `y=-1536`, `width=1536`, `height=1024`.
  - new placement: `x=-512`, `y=-1366`, `width=1024`, `height=684`.
- Bumped `assetRevision` to `20260503104000`.
- Validation:
  - `npx.cmd prettier --check public\assets\maps\night-reign-art\manifest.json` passes.
  - `npm.cmd run typecheck` passes.
  - dev server manifest on `127.0.0.1:5173` reports the new sunflower dimensions.
  - sunflower and reed fields still do not overlap, including a 160px sunflower margin.
- Collision layer and source image asset were not edited.

2026-05-03 Codex integration prompt systems hookup

- Read `INTEGRATION_PROMPT.md` and wired the pure logic systems into the main game loop without editing `src/server/AuthoritativeMatch.ts` or `public/assets/`.
- Integrated TriggerInsights, HybridInsights, UltimateSkills, ClutchFeedback, PerfectChainRewards, NightlordMechanics, RunScoring, RunRecap, AsyncSocial, CoopSynergyRewards, and the requested HUD surfaces.
- Key source changes:
  - `src/combat/CombatResolver.ts`: added combat source metadata and event hooks for damage, stagger, perfect parry/dodge, block, parry window, poise spending, and damage/poise multipliers.
  - `src/combat/WaveManager.ts`: refreshes martial insight integration state, shows hybrid hints in reward/route UI, and routes run-clear finalization through the recap/score path.
  - `src/input/InputManager.ts`: added `ultimate` action on `R`.
  - `src/scenes/GameScene.ts`: owns trigger/hybrid caches, ultimate charge/cast effects, clutch/chain state, nightlord phase mechanics, run combat stats, recap/scoring/history, and HUD publication.
  - `src/scenes/UIScene.ts`: renders ultimate charge, chain state, clutch pulse, nightlord mechanic/transition text, sealed skills, and recap/weekly/coop summary panels.
  - `src/phaser-shim.d.ts`: extended shims needed by the new input/camera calls.
- Validation:
  - `npm.cmd run typecheck` passes after formatting.
  - `npm.cmd run build` passes after formatting.
  - `npx.cmd prettier --check src\combat\CombatResolver.ts src\combat\WaveManager.ts src\input\InputManager.ts src\phaser-shim.d.ts src\scenes\GameScene.ts src\scenes\UIScene.ts` passes.
  - `npm.cmd test` runs 621 tests; 619 pass. The remaining 2 failures are existing/prohibited-scope areas: `src/assets/__tests__/enemyArt.test.ts` attack PNG dimension mismatch in `public/assets/`, and `src/server/__tests__/authoritativeMatch.test.ts` survival-map collision expectation (`x > 930`, got `922`).
  - Develop-web-game Playwright client entered the game in a Canvas-renderer smoke test with WebGL disabled and `render_game_to_text` reported `mode:"resting"` plus the new `integrations` HUD state. Screenshot: `C:\Users\111\AppData\Local\Temp\ink-wuxia-integration-canvas-smoke\shot.png`.
  - Default headless WebGL smoke on this machine can black-screen with Phaser `Framebuffer Unsupported`; Canvas fallback separates that from the integration logic. Runtime logs in the successful Canvas smoke had no page errors, only existing enemy attack frame warnings.

2026-05-03 Codex player weapon art audit

- User asked for a large audit of player character + weapon loading, especially whether each role has six weapons with enough run and strike frames, and whether monk's previous image2 pass was actually complete.
- Updated `scripts/audit-player-weapon-art.mjs` to distinguish runtime-valid weapon spritesheets from true `gpt-image-2` integrated character+weapon art for `run`, `lightAttack`, and `heavyAttack`.
- Added `npm run audit:player-weapon-art`.
- Audit result in `output/player-weapon-art-audit.json`:
  - runtime frame coverage is complete: 36/36 character-weapon pairs, 1728/1728 valid sheets.
  - run/strike runtime coverage is complete: 36/36 pairs, 24/24 sheets per pair.
  - image2 integrated run/strike coverage is complete only for monk: 6/36 pairs.
  - default, female, nun, tangmen, and wudu currently rely on local baked weapon overlays for run/strike weapon variants.
- Validation:
  - `npm run audit:player-weapon-art` passes.
  - `npm run typecheck` passes.
  - `npm run test -- --run src/assets/__tests__/playerArt.test.ts` passes.

2026-05-03 Tangmen weapon art runtime acceptance

- Ran local browser QA for `?player=tangmen` on a clean Vite port because the in-app browser backend failed to initialize with a missing kernel-assets path.
- Initial runtime acceptance found only Tangmen sword was using integrated weapon-variant animations; crossbow, saber, spear, bell, and whisk were still falling back to base Tangmen animations.
- Fixed `src/scenes/BootScene.ts` so the selected character preloads all integrated weapon variant sheets at boot instead of only the initial weapon.
- Added `tmp/tangmen-acceptance.mjs` to verify the 6 Tangmen weapons across idle/run/lightAttack/heavyAttack through `window.__inkWuxiaTest`.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run audit:player-weapon-art -- --out output/player-weapon-art-audit-current.json` passes.
  - `npm.cmd run build` passes.
  - Playwright acceptance on `http://127.0.0.1:5273/?player=tangmen` reports 24 samples, `failedAnimationKeyCount: 0`, `blankCount: 0`, `consoleErrors: 0`.
  - Clean runtime contact sheet: `output/qa/tangmen-acceptance/contact-sheet.png`.

2026-05-04 Codex addiction-loop completion pass

- Created `ADDICTION_LOOP_COMPLETION_PLAN.md` for the five missing retention-loop items: high moments, build behavior, role identity, nightlord memory, and run recap expectation.
- No image generation was needed; did not use `OPENAI_API_KEY`, `.env.local`, OpenAI API, or the OpenAI SDK.
- Implemented recap/story-card changes:
  - `src/game/RunRecap.ts`: rebuilt recap data with sect identity, weapon, ultimate, readable routes, nightlord mechanic details, route echoes, and new `buildSync` / `nightlordMechanic` highlight types.
  - `src/scenes/GameScene.ts`: records hybrid activation and nightlord mechanic activation as highlights, passes sect/weapon/ultimate identity into recap, exposes `runRecap` in `render_game_to_text`, and uses the richer recap message formatter.
  - `src/scenes/UIScene.ts`: HUD identity line now includes role and ultimate; recap panel now shows score, identity, build, trigger/hybrid labels, route, nightlord mechanic, route echoes, highlights, rewards, next-run hook, and retry prompt.
  - `src/game/__tests__/runRecap.test.ts`: updated coverage for identity fields, route echoes, mechanic detail, and new highlight icons.
  - `tmp/addiction-loop-recap-smoke.mjs`: added a reproducible Playwright smoke using the develop-web-game skill's Playwright package path.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test -- src\game\__tests__\runRecap.test.ts` passes: 4 tests.
  - `npx.cmd prettier --check ADDICTION_LOOP_COMPLETION_PLAN.md src\game\RunRecap.ts src\game\__tests__\runRecap.test.ts src\scenes\GameScene.ts src\scenes\UIScene.ts tmp\addiction-loop-recap-smoke.mjs tmp\addiction-loop-start-actions.json` passes.
  - `npm.cmd run build` passes.
  - `node tmp\addiction-loop-recap-smoke.mjs` reaches `mode:"game_over"`, reports recap title `长夜未央`, identity `游侠剑路 / 均衡清场 / 剑`, two nightlord highlights, and zero console errors. Headless visual screenshot still captures the project's loading overlay rather than the recap panel, so the data smoke is valid but the visual capture path remains imperfect.
  - develop-web-game client smoke against `http://127.0.0.1:5173` captures the character-select UI normally at `output\web-game-addiction-loop-smoke\shot-1.png`; state remains `mode:"booting"` on that selector screen.
- Known unrelated blockers:
  - `npm.cmd run check` fails at existing repo-wide lint issues in unrelated files, including `scripts/process-enemy-master-sheets.mjs`, `src/game/AsyncSocial.ts`, `src/game/CalamityRewardTiers.ts`, `src/game/NightlordMechanics.ts`, pre-existing `src/scenes/GameScene.ts` lint debt, and `tmp/tangmen-acceptance.mjs`.
  - Full `npm.cmd test` still has existing unrelated failures in `src/server/__tests__/authoritativeMatch.test.ts`, `src/server/__tests__/roomServer.test.ts`, `src/server/__tests__/roomSoak.test.ts`, and `src/assets/__tests__/enemyArt.test.ts`.

2026-05-04 Codex wudu weapon runtime acceptance

- Verified the wudu weapon sheet set inside the running game, not just in static asset/build checks.
- Added a temporary acceptance script at `tmp/wudu-runtime-acceptance.mjs` that drives `http://127.0.0.1:5173/?player=wudu` through 6 weapons x 4 actions x 8 directions and asserts the runtime animation key for every sample.
- Runtime result:
  - 192/192 samples passed.
  - 0 console errors.
  - 0 request failures.
  - 0 bad HTTP responses.
- Visual artifacts written under `output/qa/wudu-runtime-acceptance/`, including `contact-sheet.png` and per-sample PNGs.
- In-app browser backend was unavailable on this machine (`iab` discovery returned no backends), so the runtime verification used the local Playwright acceptance path instead.

2026-05-04 Codex five-item retention loop implementation

- Added `src/game/RetentionLoop.ts` as the shared pure model for the five missing retention surfaces: opening hook, combat moment cue, reward-choice pressure, nightlord memory, and long-term pursuit.
- Wired runtime surfaces:
  - `GameScene` now publishes a first-30-second opening hook and transient combat cues for parry, dodge, stagger, boss special, punish window, and ultimate.
  - `UIScene` now renders the opening hook, reuses the center combo banner for combat cues, and shows a compact long-term pursuit line.
  - `WaveManager` now turns skill rewards into a "今晚三选一" pressure choice with per-card pressure details and category-tinted borders.
  - `RunRecap` and recap UI now include nightlord memory/counter lines and the next long-term pursuit.
- No image generation or OpenAI API path was used.
- Follow-up runtime hardening:
  - `src/scenes/BootScene.ts`: initial weapon-variant preload now loads only the selected character's current sect starting weapon. The rest still lazy-loads on weapon switch through existing `GameScene.ensurePlayerWeaponVariantArt`, cutting the first playable load from "still booting after 60s" to roughly 11s in the local Playwright smoke.
  - `src/scenes/UIScene.ts`: recap text is now dark ink on the parchment panel with tighter line spacing, making the newly added memory / counter / long-term pursuit lines readable.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test -- src\game\__tests__\retentionLoop.test.ts src\game\__tests__\runRecap.test.ts` passes: 2 files, 9 tests.
  - `npm.cmd run build` passes.
  - `npx.cmd prettier --check src\scenes\BootScene.ts src\scenes\UIScene.ts src\game\RetentionLoop.ts src\game\RunRecap.ts src\game\AsyncSocial.ts src\combat\WaveManager.ts` passes.
  - Full `npm.cmd run format:check` still fails on 10 pre-existing unrelated files (`src/assets/EnemyArt.ts`, `src/combat/ClutchFeedback.ts`, etc.); no changed file is included in that failure.
  - Official develop-web-game client now reaches `mode:"resting"` and captures a nonblack screenshot at `output/retention-loop-smoke-after-load-fix/shot-0.png`.
  - Functional Playwright smoke at `output/retention-loop-functional-smoke-v3/` verifies:
    - opening hook visible in clean combat (`retention.openingHook.active: true`);
    - reward pressure panel visible with "今晚三选一" and per-card pressure text;
    - nightlord combat cue visible (`retention.combatCue.active: true`);
    - run recap contains `nightlordMemoryLine` and long-term pursuit, with readable dark recap text.

2026-05-04 Codex image asset in-game smoke

- User asked whether the generated `CODEX_IMAGE_PROMPTS.md` assets were tested in game.
- Confirmed the 26 generated PNG assets exist at the requested `public/` paths with the expected dimensions and alpha channels.
- In-app Browser Use backend (`iab`) was unavailable in this desktop session (`No Codex IAB backends were discovered`), so runtime validation used the `develop-web-game` Playwright path.
- Reused the active Vite dev server at `http://127.0.0.1:5273/`.
- Ran the official develop-web-game Playwright client once at `output/codex-image-assets-game-smoke/`; it reached the real canvas and captured the sect-selection UI.
- Ran a stronger custom Playwright smoke at `output/codex-image-assets-ingame-smoke/`:
  - waited for `render_game_to_text` to leave `mode:"booting"`;
  - clicked the visible sect card in the real canvas UI, changing `sect.chosen` from `false` to `true`;
  - used `window.__inkWuxiaTest.restartRunWithSeed(4242, 1, true)` and `spawnBaselineEnemyGroup()` to force a live run;
  - advanced time and sent movement / attack / ultimate key inputs;
  - reached `mode:"combat"` with `sect:"游侠剑路"`, player rendered in the arena, and no console errors;
  - browser-loaded all 26 new asset URLs and verified their decoded dimensions, `badAssetCount: 0`.
- Screenshots:
  - `output/codex-image-assets-ingame-smoke/01-sect-choice.png`
  - `output/codex-image-assets-ingame-smoke/02-gameplay.png`
- Report:
  - `output/codex-image-assets-ingame-smoke/report.json`

2026-05-04 combat juice / build identity pass

- Added `src/game/CombatJuice.ts` as a pure cue/identity helper so combat events and build summaries share one readable language.
- Added chain effect labels to `PerfectChainRewards`, so the HUD can say things like `下一重击免费` and `时缓 2s` instead of only showing the tier name.
- Wired `GameScene` to publish a live `buildIdentity` summary into HUD state and `render_game_to_text`, and to fire stronger cue pulses for perfect parry, perfect dodge, stagger, chain tier, ultimate, boss special, punish window, and clutch.
- Wired `UIScene` to show a compact build identity line in the left HUD, display chain special effect text, and add a `成型` line to the recap panel.
- Added tests for the new cue helper and the chain effect labels.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test -- src\\game\\__tests__\\combatJuice.test.ts src\\combat\\__tests__\\perfectChainRewards.test.ts` passes: 2 files, 13 tests.
  - `npm.cmd run build` passes.
  - `npx.cmd prettier --check NEXT_PHASE_COMBAT_JUICE_PLAN.md src\\game\\CombatJuice.ts src\\game\\__tests__\\combatJuice.test.ts src\\combat\\PerfectChainRewards.ts src\\combat\\__tests__\\perfectChainRewards.test.ts src\\scenes\\GameScene.ts src\\scenes\\UIScene.ts` passes.
  - Official develop-web-game client smoke ran against `http://127.0.0.1:5281/` and captured a non-black resting screenshot at `output/combat-juice-client-smoke-v4/shot-14.png`.
  - Functional Playwright smoke at `output/combat-juice-functional-smoke-v2/` verified:
    - `buildIdentity` is present in `render_game_to_text`;
    - boss special cue becomes active with a readable label/detail;
    - punish window cue becomes active and shows the counter reward label;
    - recap flow includes `runRecap` and the new `buildIdentity` summary;
    - no console or page errors were emitted.

## 2026-05-04 Route pressure event density pass

- Added `NEXT_PHASE_ROUTE_PRESSURE_PLAN.md` to lock the next step around map-event density and route risk/reward.
- Added `src/game/RoutePressureEvents.ts` with deterministic route pressure opportunity planning.
- Began wiring route opportunities into `WaveManager`, `GameScene`, `UIScene`, map pings, and `render_game_to_text`.
- Added `src/game/__tests__/routePressureEvents.test.ts` covering baseline route chances, high-risk multi-chance routes, and low-health survival priority.
- Fixed the route pressure badge wording so ordinary routes now report `临时机会` consistently.
- Validation:
  - `npm.cmd test -- src\\game\\__tests__\\routePressureEvents.test.ts src\\game\\__tests__\\mapPings.test.ts src\\game\\__tests__\\worldOpportunities.test.ts` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - `npx.cmd prettier --check NEXT_PHASE_ROUTE_PRESSURE_PLAN.md src\\game\\RoutePressureEvents.ts src\\game\\__tests__\\routePressureEvents.test.ts src\\combat\\WaveManager.ts src\\game\\MapPings.ts src\\scenes\\GameScene.ts src\\scenes\\UIScene.ts` passes.
  - Browser smoke with the bundled develop-web-game client captured a resting frame at `output/route-pressure-client-long/shot-2.png`.

2026-05-04 nun weapon runtime acceptance

- User asked whether the nun weapon art was actually applied in game, not just written to disk.
- Added dev-only `setPlayerFacingForTest()` and exposed `setPlayerFacing` through `window.__inkWuxiaTest` so runtime checks can hold an explicit facing without mouse/input drift.
- Fixed a `routeOpportunities` runtime reference in `GameScene.updateLocalMultiplayerSimulation()`.
- Updated `BootScene` to preload the selected character's integrated weapon-variant sheets up front, so first-use weapon swaps do not fall back to base animations.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - Full runtime matrix on `http://127.0.0.1:5284/?player=nun` passed `192/192` samples with `0` console errors, `0` request failures, and `0` bad responses.
  - Representative contact sheet: `C:\Users\111\AppData\Local\Temp\ink-wuxia-nun-runtime-acceptance-checked-v3\contact-sheet.png`.
  - Final report: `C:\Users\111\AppData\Local\Temp\ink-wuxia-nun-runtime-acceptance-checked-v3\report.json`.

  - Dedicated route-pressure verification captured:
    - `output/route-pressure-verify/route-choice-seed-5.png`
    - `output/route-pressure-verify/route-opportunities-seed-5.png`
  - The verification state confirmed `routeChoices` includes `高压机会` and `routeOpportunities.active === true` after route entry.

2026-05-04 final five completion pass

- Confirmed the five retention surfaces are all wired and observable in a live run:
  - opening tension / route decision / nightlord pressure / low-health pressure / finale pressure
  - readable build identity summary
  - readable local history digest and weekly challenge line
  - nightlord phase cue + combat juice
  - recap carry-through for build identity and long-term pursuit
- Fixed the temporary functional smoke so it skips the character-select gate with a valid `?player=female` entry and uses the exposed `window.__inkWuxiaTest` short methods (`restartRunWithSeed`, `spawnBaselineEnemyGroup`, `spawnNightlord`, `defeatPlayer`).
- Validation:
  - `node tmp/final-five-functional-smoke.mjs` passes.
  - Latest artifacts:
    - `output/final-five-functional-smoke/combat-hud.png`
    - `output/final-five-functional-smoke/nightlord-cue.png`
    - `output/final-five-functional-smoke/recap.png`
  - `consoleErrors` is empty in the smoke result.
- Visual note:
  - The nightlord transition overlay is readable and dramatic, but still dense; if we keep polishing, the next pass should focus on trimming that overlay density rather than adding more content.

2026-05-04 Codex final four cleanup pass

- Finished the four remaining cleanup items from the last handoff:
  - Re-ran `tmp/final-five-functional-smoke.mjs` with `frameWarnings` capture active; result is clean with `consoleErrors: []` and `frameWarnings: []`.
  - Tightened route pressure summary text in `src/game/RoutePressureEvents.ts` so single opportunities read like `临时机会: 补给暗线` instead of `临时机会 1个临时暗线`.
  - Added route-pressure regression coverage so the old `1个临时暗线` phrasing cannot come back, and high-pressure forks still show their count naturally as `3处限时分歧`.
  - Re-inspected latest functional smoke screenshots for combat HUD, nightlord cue, and recap, plus an official develop-web-game client capture.
- Files touched:
  - `src/game/RoutePressureEvents.ts`
  - `src/game/__tests__/routePressureEvents.test.ts`
  - `tmp/final-four-client-actions.json`
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test -- src\game\__tests__\routePressureEvents.test.ts src\game\__tests__\retentionLoop.test.ts src\assets\__tests__\enemyArt.test.ts` passes: 3 files, 14 tests.
  - `npx.cmd prettier --check src\game\RoutePressureEvents.ts src\game\__tests__\routePressureEvents.test.ts` passes.
  - `npm.cmd run build` passes.
  - Official develop-web-game client smoke passes against `http://127.0.0.1:5284/?player=female`; screenshots are in `output/final-four-client-smoke/`.
  - Functional smoke passes; latest artifacts are in `output/final-five-functional-smoke/`, and the route tension line now reports `临时机会: 补给暗线 · 补药`.
- Current objective estimate versus 黑夜:
  - For the core addictive loop only, current implementation is roughly 80-82% of the target feel.
  - For full commercial parity, it is still much lower because content scale, enemy/boss variety, multiplayer robustness, platform polish, and long-term economy depth are not yet comparable.
- Remaining high-value gaps:
  - Reduce nightlord transition/HUD text density so the dramatic cue feels premium instead of debug-heavy.
  - Replace remaining debug-style left HUD lines with a compact player-facing layout.
  - Add more encounter/boss/mechanic variety so repeated runs do not reveal the content ceiling too quickly.
  - Run longer multi-seed playtest tuning for balance and failure/retry pacing.

2026-05-04 Codex cold-start and HUD cleanup pass

- Fixed the cold-start resource stall by keeping BootScene weapon-variant preload to idle/run/lightAttack for the selected starting weapon; heavyAttack integrated sheets now stay on the existing GameScene lazy-load path instead of blocking first entry.
- Cleaned the sect-selection first screen by hiding runtime HUD, route/map detail panels, center combat message, help text, skill bar, item bar, and ultimate panel until the sect choice is confirmed.
- Tightened 720p/768p combat HUD readability by switching runtime info into compact mode earlier, so route guidance stays visible while simulation/map details are automatically suppressed.
- Cleaned the run recap surface by hiding combat HUD layers once the recap card is active, keeping the story-card panel readable.
 - Validation:
  - `npm.cmd run typecheck` passes.
  - `npx.cmd prettier --check src\scenes\BootScene.ts src\scenes\UIScene.ts src\scenes\GameScene.ts` passes.
  - `npm.cmd test -- src\game\__tests__\nightlordConfig.test.ts src\game\__tests__\nightlordBattlefield.test.ts src\game\__tests__\nightlordMechanics.test.ts src\game\__tests__\routePressureEvents.test.ts` passes: 4 files, 30 tests.
  - `npm.cmd run build` passes.
  - Functional smoke passes on a clean dev server at `http://127.0.0.1:5294/?player=female`, with `consoleErrors: []` and `frameWarnings: []`.
  - Visual screenshots inspected:
    - `output/sect-choice-hud-cleanup-clean/sect-choice.png`
    - `output/final-five-functional-smoke/combat-hud.png`
    - `output/final-five-functional-smoke/recap.png`

2026-05-04 grass map experiment load trim

- Kept the grass-only large-map experiment as the active branch and tightened the cold-start path around it.
- BootScene now limits startup enemy art/background preloads to the current level, and skips initial weapon-variant preload when the manifest reports a streamed large world.
- This cut the cold-start path enough to reach the live run flow quickly:
  - `mode` advances from `booting` to `resting`, then to `combat`.
  - Verified the grass base chunks request and render path in `output/grass-map-gameplay-verify/debug-final.png`.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npx.cmd prettier --check src\scenes\BootScene.ts` passes.
  - `npm.cmd run build` passes.
  - Live Playwright verification: `output/grass-map-gameplay-verify/` and `output/grass-map-debug-after-boot-cut2/`.
- Notes:
  - The remaining startup cost still includes broad player/enemy asset loading, so 384x384 will need further streaming/eviction work if we want it to feel snappy.
  - For the grass experiment, the map is now at least entering play reliably instead of dying in boot.

2026-05-04 commercial polish pass in progress

- Created `COMMERCIAL_POLISH_PASS_PLAN.md` for the one-pass commercial polish scope: route combat variants, nightlord climax detail, long-term replay hook, reward/route commitment clarity, and validation.
- Added seed-based route encounter variants in `EncounterConfig`; nonzero run seeds now shift actual enemy positions into frontline/flank/spread patterns while preserving enemy kinds and balance count.
- Surfaced encounter variant labels in route previews, route HUD labels, route diagnostics, high-risk gain formation labels, build recap route labels, and structured run recap route lines.
- Expanded nightlord phase transition HUD state with a field-change detail line so phase shifts read more like a premium set piece.
- Tightened long-term pursuit HUD copy so large screens show the next replay reason, while compact screens keep the cleaner two-line layout.
- No image generation was needed; did not use `OPENAI_API_KEY`, `.env.local`, OpenAI API, or the OpenAI SDK.

2026-05-04 commercial polish validation + HUD finish

- Finished the pass with player-facing UI cleanup discovered from live screenshots:
  - `UIScene` now treats the top-left resource HUD as part of runtime HUD visibility, so sect selection no longer leaks combat bars/labels.
  - `UIScene` now hides local simulation/map ping blocks until there is an actual runtime navigation/combat reason to show them.
  - Compact 720p HUD now uses shorter identity/build/pursuit lines, reducing overlap with the opening hook and route guidance.
  - `WaveManager` relic/loadout panel now uses a shorter adaptive height, keeping the `整装出发` title and `出发` button inside the viewport at 720p.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test -- src\game\__tests__\routePressureEvents.test.ts src\game\__tests__\retentionLoop.test.ts src\game\__tests__\runRecap.test.ts src\game\__tests__\combatJuice.test.ts` passes: 4 files, 19 tests.
  - `npx.cmd prettier --check src\scenes\UIScene.ts src\combat\WaveManager.ts` passes after formatting.
  - `npm.cmd run build` passes.
  - Official develop-web-game Playwright client screenshots inspected with no `errors-*.json` files:
    - `output/commercial-polish-client-after-hud-fix/shot-9.png`
    - `output/commercial-polish-enter-run-after-panel-trim/shot-0.png`
    - `output/commercial-polish-start-run-after-compact-hud/shot-0.png`
 - Remaining commercial note:
  - Cold-start still feels long on a fresh page because broader player/enemy/map assets remain heavy. The next true commercial pass should target startup streaming/asset prioritization before adding more content.

2026-05-04 startup asset deferral pass

- Split the boot path into first-frame essentials and deferred presentation assets:
  - `BootScene` now only preloads the boot-critical background frames (`dawn`/`noon`), static enemy textures, starter player art, and the UI/task assets that must exist for the first screen.
  - Enemy run/attack sheets are no longer boot blockers; they load lazily from `Enemy` when an enemy actually needs them.
  - `VFXManager` now defers the heavy VFX spritesheets/task sheets and loads them after the run is already visible, with fallback graphics if a sprite is not ready yet.
  - `TilemapArena` now streams base map art with a global pending-key guard so restarting a run no longer requeues the same chunk keys and spams `Texture key already in use`.
  - Added startup/deferred asset split helpers and regression tests for background frames and task-sheet staging.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test -- src\assets\__tests__\backgroundArt.test.ts src\assets\__tests__\artAudioTaskAssets.test.ts src\assets\__tests__\enemyArt.test.ts src\assets\__tests__\vfxArt.test.ts` passes: 4 files, 13 tests.
  - `npm.cmd run build` passes.
  - Official develop-web-game client smoke on `http://127.0.0.1:5305/?player=female` reaches the selector screen without errors.
  - Functional Playwright smoke against `http://127.0.0.1:5305/?player=female` passes through combat, nightlord, and recap with `consoleErrors: []` and `frameWarnings: []`.
- Visual artifacts inspected:
  - `output/startup-deferred-client-5305/shot-1.png`
  - `output/startup-deferred-functional-5305b/combat-hud.png`
  - `output/startup-deferred-functional-5305b/nightlord-cue.png`
  - `output/startup-deferred-functional-5305b/recap.png`
- Follow-up suggestion:
  - The next worthwhile polish is probably a tiny first-run progress state or a sharper loading-hierarchy message, but the bigger startup bottleneck is now substantially reduced.

2026-05-04 grass scenic additions

- Added `scripts/generate-grass-scenic-props.mjs` to generate two grass-map-only scenic prop overlays and a low-res placement overview without touching existing scenic source assets.
- Generated `soft-tea-terrace-flower-slope` at x=2816, y=768, w=1536, h=1536 for the east-side soft tea terrace / flower slope.
- Generated `misty-cliff-waterfall` at x=3584, y=-5632, w=2304, h=1280 for the far northeast misty cliff waterfall landmark.
- Appended both new prop entries to `public/assets/maps/night-reign-art/manifest.json`; old prop and POI entries remain in place.
- Generated overview preview: `output/map-overview/grass-192-scenic-additions-overview.png`.
- Validation so far:
  - `node scripts/generate-grass-scenic-props.mjs` passes.
  - `npx prettier --check scripts/generate-grass-scenic-props.mjs` passes.
  - `npm run typecheck` passes.
  - `npm run build` passes.
  - Browser manifest/image decode at `http://127.0.0.1:5173` finds both new props, decodes both images, and reports HTTP 200 with matching dimensions.
  - Official develop-web-game client smoke reaches `mode: resting` with no `errors-*.json` files in `output/grass-scenic-client-smoke-5173b`.
- Notes:
  - First cold client attempt at `output/grass-scenic-client-smoke-5173` remained on the loading screen, matching the known heavy startup path; a warmed repeat reached the run/loadout surface.

2026-05-05 commercial scenic landmark pass

- Continued the built-in image2 workflow without `OPENAI_API_KEY`, `.env.local`, OpenAI API calls, or the OpenAI SDK.
- Generated a stronger Tea Terrace Blossom Pavilion source with Codex App built-in image generation and copied the source into `public/assets/maps/night-reign-art/props/source/soft-tea-terrace-flower-slope-image2-source.png`.
- Replaced `soft-tea-terrace-flower-slope.webp` with a 1536x1536 alpha WebP after local chroma-key removal; preserved the previous prop as `soft-tea-terrace-flower-slope-previous-20260505.webp`.
- Added MapArt pure helpers for streaming selection and map-art route anchors.
- TilemapArena now streams visible base/poi/prop/chunk entries through the shared selector instead of only streaming base chunks.
- Large-map startup now defers base/chunk/prop art while keeping POI plates preloaded; distant scenic landmarks stream in by view.
- Scenic props are now gameplay-facing route anchor candidates via manifest metadata, including Tea Terrace Pavilion and Misty Cliff Waterfall.
- Validation so far: `npm.cmd test -- src\assets\__tests__\mapArt.test.ts` passed (6 tests), `npm.cmd run typecheck` passed.
- Next: run lint/format/build and Playwright gameplay screenshots for the scenic landmarks.

2026-05-05 scenic landmark gameplay validation hook

- Added a dev-only `teleportPlayerForTest(x, y)` hook in `GameScene` and exposed it through `window.__inkWuxiaTest.teleportPlayer` so browser smoke can jump directly to the Tea Terrace Pavilion and Misty Cliff Waterfall landmarks.
- The hook recenters the camera and searches for the nearest walkable point, so the screenshot pass should show the scenic art in-world rather than only in selection UI.
- Next: run typecheck/build, then capture actual gameplay screenshots at both landmarks and inspect the results.

2026-05-05 grass selected scenery application

- Applied all five user-approved grass-map scenic concepts without moving the existing Tea Terrace and Misty Cliff Waterfall props.
- Added generated prop overlays for southwest wildflower stone lantern slope, northwest cloud pine stone slope, southeast shallow lake white stone bay, south roadside relay ruins, and central windbell tablet meadow.
- Appended the five new prop entries to `public/assets/maps/night-reign-art/manifest.json`.
- Added 233 collision tiles to `public/assets/maps/night-reign-prototype.tmj`; existing collision tiles were preserved.
- Mirrored the selected scenery collision shapes into `scripts/generate-survival-map.mjs` for future 192x192 grass-map regeneration.
- Preview outputs:
  - `output/map-overview/grass-192-all-selected-scenery-overview.png`
  - `output/map-overview/grass-192-selected-scenery-collision-preview.png`
  - `output/web-game-grass-scenery-views/central-windbell-tablet-meadow.png`
  - `output/web-game-grass-scenery-far/southeast-shallow-lake-white-stone-bay.png`
- Validation:
  - `node scripts/apply-grass-selected-scenery.mjs` generated assets, manifest entries, TMJ collisions, and previews.
  - `node --check scripts/generate-survival-map.mjs` and `node --check scripts/apply-grass-selected-scenery.mjs` passed.
  - `npm run typecheck` passed.
  - `npm run build` passed.
  - develop-web-game Playwright client reached the game with no `errors-*.json` files in `output/web-game-grass-scenery-long`.
  - Custom Playwright collision checks passed: physical props/water/walls/tablets were blocked and nearby flowers/grass/road/banks remained walkable.

2026-05-05 scenic landmark streaming finalization

- Fixed the remaining scenic landmark visibility gap:
  - exposed `window.__inkWuxiaTest.preloadMapArt(x, y, padding, limit)` through `GameScene`.
  - added dev-only map art debug state via `window.__inkWuxiaTest.getMapArtDebug(...)`.
  - changed map art streaming priority to prefer entries closest to the active view center within each layer, so local landmark art is not starved behind farther entries in the same view window.
  - fixed `preloadMapArtForTest(...)` so pending map art entries are not treated as ready before their textures exist and image objects are created.
- Added a MapArt regression test proving same-layer streaming now prefers the active view center.
- Validation:
  - `npm.cmd test -- src\assets\__tests__\mapArt.test.ts` passes: 7 tests.
  - `npm.cmd run typecheck` passes.
  - `npx.cmd prettier --check src\assets\MapArt.ts src\assets\__tests__\mapArt.test.ts src\arenas\TilemapArena.ts src\game\bootstrap.ts src\scenes\GameScene.ts` passes.
  - `npm.cmd run build` passes.
 - Official develop-web-game client smoke reached the selectable run surface with no `errors-*.json` files in `output/scenic-client-after-mapart-fix-5315`.
  - Custom Playwright landmark validation on `http://127.0.0.1:5315/?player=female` captured both final route-anchor landmarks with `console-errors.json` empty:
    - `output/scenic-landmark-final/tea-terrace.png`
    - `output/scenic-landmark-final/misty-waterfall.png`
- No image generation was needed in this continuation; did not use `OPENAI_API_KEY`, `.env.local`, OpenAI API calls, or the OpenAI SDK.

2026-05-05 startup default-load verification

- Checked the default startup path with the local Playwright smoke client on `http://127.0.0.1:5173/` and `http://127.0.0.1:5173/?player=female`.
- Findings:
  - The root path renders the character-select screen fully, including all six cards and the start button, with no console errors or missing-image artifacts.
  - The direct game path reaches `mode: resting` and renders the sect/loadout screen normally; `render_game_to_text` reports populated run, map, and player state.
  - No `errors-*.json` files were produced in the smoke output folders.
  - There is a brief black first frame on the direct `?player=female` path before the loading/sect-selection UI appears.
- Artifacts:
  - `output/startup-default-root-check-5173/`
  - `output/startup-default-direct-check-5173/`
  - `output/startup-default-enter-check-5173/`

2026-05-05 grass map art warmup pass

- Reproduced the user-visible issue on the live grass map: the boot/base POI art appears, but the nearby prop overlays stay unloaded in the normal streaming path for several seconds, which makes it look like the richer art went missing.
- Added a production map-art warmup path for the current spawn region so the nearby prop overlays start preloading as soon as `GameScene` creates the player.
- Increased the normal map-art streaming window and batch size so nearby scenic props are not starved behind the base chunks and POIs.
 - Validation in progress:
  - `npx.cmd prettier --check src\arenas\TilemapArena.ts src\scenes\GameScene.ts` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - Browser verification on `http://127.0.0.1:5173/?player=default` now shows the nearby grass prop overlays arriving through the normal path without manual preload:
    - after the first warmup window, most nearby props were already loaded
    - after a few more seconds, all visible spawn-area props were loaded and instantiated
  - Next step: keep an eye on whether the 384x384 version still needs a wider warmup radius later, but the current grass experiment no longer loses the old art at spawn.

2026-05-05 grass art application audit

- Audited the generated grass scenic art against `public/assets/maps/night-reign-art/manifest.json`.
- Confirmed the main grass construction batch is in the game manifest, including:
  - `central-windbell-tablet-meadow`
  - `south-roadside-relay-ruins`
  - `southwest-wildflower-stone-lantern-slope`
  - `northwest-cloud-pine-stone-slope`
  - `southeast-shallow-lake-white-stone-bay`
  - `soft-tea-terrace-flower-slope`
  - `misty-cliff-waterfall`
- Confirmed the runtime does not use the `source/*.png` and `alpha/*.png` authoring files directly; it loads the `.webp` assets referenced by the manifest.
- Found one leftover runtime file that is not referenced anymore: `public/assets/maps/night-reign-art/props/sunflower-field.png`. Its `.webp` counterpart is the real runtime asset.
- Verified with Playwright that the far southeast bay art does render after a dev preload, so the asset is wired into the game; the remaining issue is normal streaming speed for far jumps, not a missing manifest entry.

2026-05-05 startup map-art normal-path verification

- Added and ran `tmp/check-startup-map-art-normal.mjs` against `http://127.0.0.1:5173/?player=default`.
- The script starts the run with the normal production warmup/streaming path and does not call manual `preloadMapArt`.
- Result after 8 seconds in `mode: combat`:
  - base: 4/4 loaded and image-created
  - poi: 4/4 loaded and image-created
  - prop: 7/7 loaded and image-created
  - consoleErrors: []
- Screenshot: `output/startup-map-art-normal-5173/after-normal-warmup.png`
- Report: `output/startup-map-art-normal-5173/report.json`

2026-05-05 solo start upward movement gate fix

- Reproduced the reported single-player issue on `http://127.0.0.1:5173/?player=default`: after entering combat, the player spawned below the central compound wall at `x=0, y=672`; holding Up only moved to about `y=664.9`, then collision stopped the player.
- Root cause: `scripts/generate-survival-map.mjs` scaled compound `x/y/width/height` for the 192x192 map but did not scale `gateX`, so the central compound bottom gate was misplaced outside the wall range and row 105 became a continuous collision wall.
- Fixed `scaleRectArea` to scale `gateX`, regenerated the 192x192 survival map, and confirmed public/dist `night-reign-prototype.tmj` both have a center gate at row 105 columns 95-97.
- Browser verification with the develop-web-game Playwright client now starts combat at `spawn.y=384`; holding Up moves the player to about `y=298.3`, passing through the gate normally.
- Validation:
  - `npx.cmd prettier --check scripts\generate-survival-map.mjs` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - Visual/state artifacts: `output/up-move-fixed-short-5173/`.

2026-05-05 grass placeholder scenery cleanup

- Removed the five vector/SVG-style placeholder grass scenery props from the live map manifest: northwest cloud pines, southwest flower lanterns, southeast shallow lake, south relay ruins, and central windbells.
- Deleted their runtime WebP assets, authoring PNG/source files, prompt files, dist copies, and stale preview screenshots.
- Deleted `scripts/apply-grass-selected-scenery.mjs`, which only regenerated those placeholder props.
- Removed the matching selected-scenery collision shapes from `scripts/generate-survival-map.mjs` and regenerated `public/assets/maps/night-reign-prototype.tmj` at 192x192 so invisible collision is gone too.
- Regenerated the actual grass overview images. Current labeled index now contains 13 image-based landmarks and no placeholder IDs.
 - Validation: Prettier check on `scripts/generate-survival-map.mjs` passes; `npm.cmd run build` passes; develop-web-game smoke on `http://127.0.0.1:5173/?player=default` produced no `errors-*.json` files.

2026-05-05 sunflower north-wall fix

- Reproduced the "stuck under the sunflower" report in a real combat state by resetting battle and teleporting near the north edge of the central courtyard.
- Root cause: the central compound still had a solid north wall at the sunflower-side edge; only the south gate had been open. Walking up from `y=-560` hit the north wall around `y=-640`.
- Updated `scripts/generate-survival-map.mjs` so the main compound also opens a north gate (`northGateX`) when generating the survival map.
- Regenerated the 192x192 map and confirmed both `public/assets/maps/night-reign-prototype.tmj` and `dist/assets/maps/night-reign-prototype.tmj` now have open tiles at row 86, columns 95-97.
- Browser verification:
  - `window.__inkWuxiaTest.teleportPlayer(0, -560)` now stays at `y=-560` instead of snapping away.
  - Holding `W` moved the player from `y=-560` to `y=-910` with no errors.
  - Screenshots: `output/sunflower-north-gate-fixed-5173/before-up.png` and `output/sunflower-north-gate-fixed-5173/after-up.png`.
 - Validation:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - `develop-web-game` client smoke ran cleanly; `output/web-game-client-sunflower-fix-5173/` has no error file.

2026-05-05 central courtyard right-corner walkability fix

- The first sunflower fix only opened the center line; the user screenshot showed the right/top-right side of the same central area was still boxed in by the invisible courtyard perimeter.
- Scanned the runtime across the central courtyard and confirmed only the middle strip could move north; the right side around `x≈223..677` at `y≈-552` stayed blocked by the north wall.
- Removed the central courtyard compound from `scripts/generate-survival-map.mjs` so the grass art no longer has an invisible rectangular wall around the middle of the map.
- Regenerated the survival map and confirmed the central courtyard ring is now open in both `public/assets/maps/night-reign-prototype.tmj` and `dist/assets/maps/night-reign-prototype.tmj`.
- Browser verification:
  - `window.__inkWuxiaTest.teleportPlayer(704, -560)` now stays on the grass instead of snapping onto a hidden wall.
  - Holding `W` from `x=704, y=-560` now moves the player to `y=-840`.
  - Screenshot: `output/central-open-check-5173/after.png`.
- Validation:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - `develop-web-game` client smoke ran without `errors-*.json`; outputs are in `output/web-game-client-central-open-5173b/`.

2026-05-05 default player horizontal idle facing fix

- Reproduced the reported facing flip by inspecting the active default male sword weapon-variant idle sheets: the logic selected `idle_right`/`idle_left` correctly, but the integrated male weapon idle PNGs were visually swapped.
- Swapped the default male weapon idle side-pair assets for all six weapons:
  - `right` <-> `left`
  - `up_right` <-> `up_left`
  - `down_right` <-> `down_left`
- Left the animation logic unchanged; run and attack keys were already resolving correctly.
- Visual checks:
  - `output/facing-debug/male-weapon-idle-left-right-contact-after.png`
  - `output/facing-debug/male-sword-idle-eight-dir-contact-after.png`
- Runtime verification on `http://127.0.0.1:5173/?player=default`:
  - move right then stop: `player_male_sword_idle_right_weapon_variant_anim`, visually facing right.
  - move left then stop: `player_male_sword_idle_left_weapon_variant_anim`, visually facing left.
  - attack right then stop: `player_male_sword_idle_right_weapon_variant_anim`, visually facing right.
  - attack left then stop: `player_male_sword_idle_left_weapon_variant_anim`, visually facing left.
  - screenshots/report: `output/facing-fix-runtime-combat-5173/`.
- Validation:
  - `node scripts/audit-player-weapon-art.mjs --out output/facing-debug/player-weapon-art-audit-after-facing-fix.json` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - develop-web-game client smoke ran without `errors-*.json`; outputs are in `output/facing-fix-official-client-5173/`.

2026-05-05 large-map safe-zone scaling fix

- Fixed the grass large-map circle so it no longer starts from the old small-map `3500` radius.
- Added `createSafeZoneConfigForBounds(...)` in `src/game/SafeZone.ts`; it derives center, initial radius, and scaled phase radii from the active arena bounds.
- Wired single-player `GameScene` and local room defaults to use the bounds-scaled safe-zone config for the 12288x12288 survival map.
- Current 192x192 grass map circle values now start near the full-map diagonal: initial radius about 8752.9, Watch I target radius 6200, then 3500 / 2100 / 1080 / 560.
- Validation:
  - `npm.cmd test -- src\game\__tests__\safeZone.test.ts src\game\__tests__\localMultiplayerSimulation.test.ts` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - develop-web-game combat smoke on `http://127.0.0.1:5173/?player=default` reports `mode=combat`, safeZone radius about 8097.5, targetRadius 6200, no `errors-*.json`; screenshot: `output/safe-zone-large-map-combat-5173/shot-0.png`.

2026-05-05 other player facing audit

- Checked base idle side-pair art for all playable roles: default, female, monk, nun, tangmen, and wudu.
- Checked integrated weapon idle side-pair art for all non-default roles across sword/saber/spear/crossbow/bell/whisk.
- No other role showed the same left/right label swap found in the default male weapon-idle assets.
- Wudu weapon-idle art has some top-edge/crop artifacts in several sheets, but not the right/left reversal bug.
- Runtime spot check on `http://127.0.0.1:5173/?player=wudu`:
  - right stop resolved to `player_idle_right_anim`, visually facing right.
  - left stop resolved to `player_idle_left_anim`, visually facing left.
  - attack right/left stop resolved to the corresponding wudu sword weapon-variant idle keys with no flip.
  - no console errors; screenshots/report are in `output/wudu-facing-check-5173/`.
- Visual audit sheets:
  - `output/facing-debug-other-roles/base-idle-side-pairs.png`
  - `output/facing-debug-other-roles/female-weapon-idle-side-pairs.png`
  - `output/facing-debug-other-roles/monk-weapon-idle-side-pairs.png`
  - `output/facing-debug-other-roles/nun-weapon-idle-side-pairs.png`
  - `output/facing-debug-other-roles/tangmen-weapon-idle-side-pairs.png`
  - `output/facing-debug-other-roles/wudu-weapon-idle-side-pairs.png`

2026-05-05 north ridge mountain collision fix

- Investigated the report that the player could stand on mountain art near North Ridge Waterfall.
- Root cause: the runtime collision layer was still active, but the newer large scenic waterfall/mountain props were visual overlays and were not fully represented in `night-reign-prototype.tmj`'s `Collision` layer.
- Added scenic collision polygons for `north-ridge-waterfall` and `misty-cliff-waterfall` in `scripts/generate-survival-map.mjs`, regenerated the 192x192 survival map, and kept lower approach/path tiles walkable.
- Moved the North Ridge Waterfall route anchor from the blocked mountain body to the reachable lower approach at `x=0, y=-1760`.
- Moved the Misty Cliff Waterfall route anchor to the reachable lower edge at `x=4736, y=-4320`.
- Static/runtime checks:
  - `700,-2100`, `0,-2200`, and old `0,-2380` ridge points are now blocked.
  - `0,-1760`, `900,-1760`, `704,-560`, and `0,-840` remain walkable.
  - Browser teleport to `700,-2100` adjusted to the mountain edge instead of staying inside the ridge.
  - Walking up from `900,-1760` stops at the ridge boundary instead of entering the mountain.
  - `4736,-4608` on Misty Cliff Waterfall is blocked, while `4736,-4320` remains walkable.
  - Teleporting to `4736,-4608` snaps to the outer edge instead of leaving the player on the mountain body.
- Validation:
  - `node --check scripts/generate-survival-map.mjs` passes.
  - Prettier check on modified source/manifest files passes.
  - `npm.cmd run typecheck` passes.
  - `npx.cmd vitest run src/server/__tests__/authoritativeMatch.test.ts -t "loads the local survival map collision grid and blocks the waterfall ridge online"` passes.
  - Full `npm.cmd test -- src\server\__tests__\authoritativeMatch.test.ts` still has 3 unrelated existing resource-math/revive expectation failures.
  - `npm.cmd run build` passes.
  - develop-web-game smoke ran cleanly with screenshots in `output/web-game-client-mountain-collision-5173/`.
  - Extended browser verification produced `output/mountain-collision-extended-5173/` with no console errors.
  - Mountain collision screenshots/report are in `output/mountain-collision-fixed-5173/`.

2026-05-05 safe-zone 15-minute pacing

- Changed the default safe-zone collapse from 6m30s to exactly 15m by setting each of the five safe-zone phases to 180s.
- Added a regression test that sums `DefaultSafeZoneConfig.phases` and requires exactly `15 * 60_000` ms.
- Large-map radius scaling from the previous fix is unchanged: the 12288x12288 grass map still starts near radius 8752.9 and Watch I targets 6200.
- Validation:
  - `npm.cmd test -- src\game\__tests__\safeZone.test.ts src\game\__tests__\localMultiplayerSimulation.test.ts` passes: 15 tests.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - develop-web-game smoke on `http://127.0.0.1:5173/?player=default` reports Watch I remainingMs about 176995 and no `errors-*.json`; artifact: `output/safe-zone-15min-5173/`.

2026-05-05 default male upward-diagonal run facing fix

- Reproduced the report that holding up+right selects the logical `upRight` direction but the default male integrated weapon run art reads like the opposite/front-facing direction.
- Kept direction math unchanged and added a narrow fallback so default male upward-diagonal run (`upRight` and `upLeft`) uses the base painted player run sheets instead of the problematic integrated weapon run sheets.
- This affects all default male weapon variants only while running upward diagonals; idle, attacks, other roles, and non-upward run directions stay on their existing art.
- Validation:
  - `npm.cmd test -- src\assets\__tests__\playerArt.test.ts` passes: 12 tests.
  - `npx.cmd prettier --check src\assets\PlayerArt.ts src\entities\Player.ts src\assets\__tests__\playerArt.test.ts` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - Browser combat check on `http://127.0.0.1:5173/?player=default` while holding up+right now reports `animationKey: player_run_up_right_anim`, with `vx > 0` and `vy < 0`, and no console errors.
  - Visual artifacts: `output/facing-debug-current/diag-runtime-after-combat/up-right-running.png` and `output/facing-debug-current/diag-runtime-after-combat/up-right-running-crop.png`.
- Note: full `npm.cmd run lint` still fails on unrelated pre-existing lint issues in scripts/tmp files and older source imports; none point at the changed facing files.

2026-05-05 grass large-map traversal and POI anchor collision check

- Opened the live grass large-map run on `http://127.0.0.1:5173/?player=default` with the official develop-web-game Playwright client.
- Added `tmp/check-grass-map-traversal.mjs` to run a repeatable browser traversal/collision audit:
  - samples the 12288x12288 map at configurable spacing; final pass used 128px spacing via `GRASS_GRID_STEP=128`;
  - checks route/POI anchors with `window.__inkWuxiaTest.isPointWalkable`;
  - teleports to major anchors and verifies no runtime adjustment is needed;
  - uses real keyboard movement bursts around central courtyard, West Grove, Riverside Dock, Old Shrine, South Pass, North Ridge, Misty Cliff, and world boundaries.
- Found and fixed two runtime POI anchor issues:
  - original West Grove and Riverside Dock object centers are intentionally inside bamboo/bank collision;
  - `TilemapArena.getRouteAnchors()` was exposing those raw centers, so route/ping/local simulation anchors could target blocked cells.
  - Fixed `TilemapArena.getRouteAnchors()` to reuse the existing nearby walkable-exit logic already used for spawn/map-art anchors.
- Found and fixed a full-map connectivity issue:
  - 128px sampling showed the river collision formed a full-width barrier, splitting north-side grass regions from the player spawn side.
  - Updated `scripts/generate-survival-map.mjs` so road tiles crossing water become walkable road/bridge strips instead of blocked water.
  - Regenerated `public/assets/maps/night-reign-prototype.tmj` and `public/assets/maps/night-reign-tiles.png` at `--scale=2`; final `npm.cmd run build` copied the updated public map into `dist`.
- Final audit:
  - 9025 grid samples at 128px; 7126 walkable, 1899 blocked; main connected component covers 7123/7126 walkable samples (effectively 100%, only three isolated single-sample specks remain).
  - all runtime route/POI anchors are now walkable, connected to spawn, and need no teleport adjustment.
  - all known blocker probes pass: North Ridge and Misty Cliff mountain bodies are blocked, while lower approaches remain walkable.
  - all keyboard movement probes pass; world boundaries keep the player inside.
  - no console errors.
- Validation:
  - `node --check scripts\generate-survival-map.mjs` passes.
  - `node --check tmp\check-grass-map-traversal.mjs` passes.
  - `npx.cmd prettier --check scripts\generate-survival-map.mjs src\arenas\TilemapArena.ts tmp\check-grass-map-traversal.mjs` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd run build` passes.
  - Official develop-web-game client smoke after the final fix produced no `errors-*.json`; output in `output/grass-map-final-client-5173/`.
  - Detailed traversal report/screenshots in `output/grass-map-traversal-5173/`.

2026-05-06 unfinished follow-up closure pass

- Rechecked the Markdown task records after the interrupted prior session. The latest actionable unfinished items were: repo-wide lint/typecheck debt, outdated server test hardcoded resource numbers, the three grass-map isolated walkable samples, Nightlord/HUD debug-heavy text density, dependency state after interrupted npm install, and final validation/update logging.
- Dependency state is usable again: `npm.cmd ls --depth=0` resolves all direct dependencies from `node_modules`.
- Closed the grass traversal pocket issue:
  - added small traversal pocket blockers in `scripts/generate-survival-map.mjs`;
  - updated `public/assets/maps/night-reign-prototype.tmj` collision data;
  - added `scripts/check-grass-map-traversal-static.mjs`;
  - added `npm.cmd run audit:grass-map-traversal`.
- Closed the HUD/Nightlord debug-density cleanup:
  - compact Nightlord hint and transition text now favors phase/mechanic/counterplay language instead of calibration/debug labels;
  - compact opening hook removes the extra payoff line;
  - runtime HUD visibility now also toggles the transition detail text.
- Closed old lint/typecheck blockers:
  - updated `InputManager` gamepad reads to Phaser's current boolean/number button types;
  - fixed BootScene animation frame typing;
  - added structural visible/poolable object types for `UIScene` and `GameObjectPool`;
  - removed stale unused imports/locals in `GameScene`, `CalamityRewardTiers`, `CombatClarity`, and `scripts/process-enemy-master-sheets.mjs`;
  - marked the unused Nightlord default mechanic parameter table as intentionally unused until the mechanic merge path needs it.
- Closed server test numeric drift:
  - reward and revive expectations now derive from `PlayerConfig` and live reward config values instead of old literal numbers;
  - room server skill-cost test now expects `PlayerConfig.qi - SkillConfigs.swordBreak.qiCost`.
- Updated `src/game/__tests__/runNextSuggestion.test.ts` to match the current player-facing retry reason that mentions reading Nightlord transition phases.
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test -- src\server\__tests__\authoritativeMatch.test.ts src\server\__tests__\roomServer.test.ts src\combat\__tests__\ultimateSkills.test.ts` passes: 3 files / 95 tests.
  - `npm.cmd test` passes: 75 files / 653 tests.
  - `npm.cmd run audit:grass-map-traversal` passes: 8836 samples, 7122 walkable, one connected component, no islands.
  - `npm.cmd run build` passes; current production build is slow but completes successfully in 17m 5s.
- Remaining note:
  - No code-blocking "half edited" item remains from the latest Markdown handoff. The only still-open items are broader roadmap/product work: more encounter/boss/content variety and longer multi-seed playtest tuning.

2026-05-06 15-20 minute grass content target note

- User clarified the product target after reviewing the remaining roadmap:
  - the grass-map standard run should aim for 15-20 minutes, not the older 8-12 minute short-run target;
  - the current concern is not raw difficulty, because the game was previously toned down;
  - the bigger concern is low operation density, not enough enemies, and not enough combat payoff/satisfaction;
  - future work should add gameplay density, enemy formations, route opportunities, and combat highlights rather than just increasing map traversal, enemy health, or difficulty.
- Added `NEXT_PHASE_15_20_CONTENT_EXPANSION_PLAN.md` as the new planning anchor for the next pass.
- The old short-run documents remain useful history, but should not be used as the default grass-map timing target unless a separate fast-run preset is being tuned.

2026-05-06 15-20 minute grass content density implementation

- Implemented the first full 15-20 minute grass-map content pass:
  - `RunBalance` standard target is now 15-20 minutes, route nodes target 150-240 seconds, Nightlord target 180-300 seconds.
  - Route structure now has 4 route encounters plus Nightlord, with a new final-watch route stage.
  - Nightlord route add limit is now 3 so the final fight reflects more of the selected route history.
  - Added `RunBalance.contentDensity` for solo/duo spawn retention, late-route spawn budgets, finale spawn budgets, and max route ambush count.
- Increased combat density without relying on raw health:
  - `EncounterConfig` now adds mid/late mixed reinforcements and a fourth-route finale density layer even when a node only has three explicit spawn tables.
  - Supply routes still soften their base formations, while fourth-route supply can carry one light chase spawn.
  - Encounter combat profiles now expose density bonus count and operation-pressure labels for tests/debug output.
- Increased route opportunity density:
  - ordinary routes gain a second opportunity from route depth 2 onward;
  - fourth-route ordinary nodes can create a fork opportunity;
  - high-pressure route opportunities can now spawn up to 3 ambushers;
  - low-health stabilization opportunities still avoid ambushes.
- Improved player-facing payoff:
  - solo route spawns now retain 90% of the encounter roster instead of the previous 65%;
  - duo keeps the full encounter roster;
  - claimed route-pressure opportunities and stronger ambushes now write highlight moments into the run recap.
- Updated tuning/preview/test infrastructure:
  - tempo estimates, roguelite system preview, run tuning samples, tuning simulation scenarios, playtest plan language, and character balance tests now use the 15-20 minute target.
  - `NEXT_PHASE_15_20_CONTENT_EXPANSION_PLAN.md` now includes a 2026-05-06 landed-status section.
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - targeted 15-20 minute route/balance tests pass: 14 files / 91 tests.
  - `npm.cmd test` passes: 75 files / 659 tests.
  - `npm.cmd run audit:grass-map-traversal` passes: 8836 samples, 7122 walkable, one connected component, no islands.
  - `npm.cmd run build` passes in 16m 40s.
- Remaining note:
 - This pass changes the default balance and content-density scaffolding. It still needs real 15-20 minute multi-seed playtests to tune exact enemy damage, elite ratio, route opportunity frequency, and whether the fourth route should be shortened or made more explosive.

2026-05-06 route objective and combat payoff implementation

- Implemented the second density/juice pass based on the follow-up direction:
  - added `src/game/RouteMiniObjectives.ts`;
  - every route now creates a chaseable mini-objective point in addition to POI/pressure opportunities;
  - mini-objectives trigger an elite squad instead of granting a free reward;
  - high-risk/finale mini-objectives can reach 3 elite ambushers;
  - supply mini-objectives stay lighter, with 1 early ambusher and 2 late ambushers.
- Added stronger combat payoff loops:
  - enemy poise breaks now create a small area shockwave against nearby non-boss enemies;
  - poise-break shockwaves restore a small amount of qi and can be recorded as run highlights;
  - kill chains now reward repeated kills with qi, skill cooldown refund, stronger combat juice, and high-chain ultimate charge;
  - elite deaths now create a short clear-field burst against nearby enemies.
- Added recap highlight types:
  - route objective;
  - poise break;
  - kill chain;
  - elite clear.
- Wired `CombatResolver` enemy death events to pass defeated enemy metadata so GameScene can tell normal, elite, boss, and damage-source cases apart.
- Updated `NEXT_PHASE_15_20_CONTENT_EXPANSION_PLAN.md` with the second-round landed status.
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - targeted route/combat tests pass: 5 files / 72 tests.
  - `npm.cmd test` passes: 76 files / 662 tests.
  - `npm.cmd run audit:grass-map-traversal` passes: 8836 samples, 7122 walkable, one connected component, no islands.
  - `npm.cmd run build` passes in 16m 48s.
- Remaining note:
  - Next live playtest should focus on whether mini-objective travel distance feels worth it, whether elite squads are readable, and whether poise/elite clear bursts add payoff without turning the screen noisy.

2026-05-06 route objective preview/HUD completion

- Completed the third follow-up pass for the "still empty / juice not enough" direction:
  - `WaveManager` now stores the route mini-objective spec inside `RouteOpportunityContext` so route preview, map route choices, and spawned route opportunity points share the same objective data.
  - Map route choice badges now append `+小目标`, making the extra chase objective visible before the player commits to a route.
  - Route choice summaries now include the mini-objective label plus elite squad count, so the route card communicates the added operation target instead of only showing reward/risk text.
  - Route detail text now includes the mini-objective reward and elite squad information alongside POI, pressure, tide-edge, and map-mutation opportunity details.
  - The in-route opportunity HUD summary now uses the full formatted route opportunity summary instead of only the route-pressure summary.
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - targeted route/HUD-adjacent tests pass: 4 files / 27 tests.
  - `npm.cmd test` passes: 76 files / 662 tests.
  - `npm.cmd run audit:grass-map-traversal` passes: 8836 samples, 7122 walkable, one connected component, no islands.
  - `npm.cmd run build` passes in 15m 51s.
- Remaining note:
  - No code-blocking route-objective preview item remains from this pass. The next live playtest should judge whether route choice cards are now sufficiently clear, whether the `+小目标` badge is noticeable without clutter, and whether elite-squad density should be tuned after real 15-20 minute runs.

2026-05-09 Round 6 enemy roster upgrade start

- Read `NIGHTREIGN_CATCHUP_PLAN.md` Round 6 and the current enemy stack: `GameConfig`, `EnemyAI`, `Enemy`, `EncounterConfig`, `NightBossConfig`, `WaveManager`, `GameScene`, and combat VFX hooks.
- Implementation direction: add shared tactical family/elite-variant metadata in config, route composition previews in encounter config, runtime family behavior in AI/GameScene, and render/HUD/smoke labels so this round is testable without waiting for IMAGE2 art.

2026-05-09 Round 6 enemy roster implementation checkpoint

- Typecheck is green after wiring tactical family runtime into `GameScene` and `CombatResolver`.
- Added runtime hooks for non-boss family behavior: family attack-range/chase/windup/strike multipliers, elite summoning, banner rally, elite tactical debug in `render_game_to_text`, and variant-driven death/poise-break payoff pulses.
- `NightBossConfig` watch bosses now use Round 6 elite variants instead of only up-tuned legacy enemies.

2026-05-09 Round 6 verification checkpoint

- Passed `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd run typecheck`, and full `npm.cmd test` at 79 files / 668 tests.
- Passed `npm.cmd run audit:grass-map-traversal`, `npm.cmd run audit:run-polish`, `npm.cmd run audit:run-balance`, and `npm.cmd run audit:catchup-baseline`.
- Passed `npm.cmd run smoke:enemy-roster -- --output-dir output\enemy-roster-round6`; visually inspected `output/enemy-roster-round6/smoke-enemy-roster-elite-matrix.png` and `output/enemy-roster-round6/smoke-enemy-roster-route-composition.png`.

2026-05-09 Round 7 three-player netplay checkpoint

- Implemented the first Round 7 netplay slice:
  - added `ThreePlayerNetplayRoomPreset` / `createThreePlayerVerticalSliceRoomMatchOptions()` with 3-player cap, curated vertical-slice route memory, `inkBlade`, and tighter co-op revive settings;
  - added `ROOM_PRESET=threePlayerSlice` support to `src/server/localRoomServer.ts`;
  - added teammate HUD summaries in `MultiplayerRoomClient`: role category/label, health, distance, alive/downed/spectating state, revive availability/window, downed source, and pending reward label;
  - made the lobby panel read as `组队远征`, use `我已准备` / `取消准备` / `出发`, hide the technical multiplayer text while waiting, and hide the room panel once the match starts;
  - added `smoke:netplay-three-player`, which starts the three-player room preset and verifies one browser client plus two WebSocket teammates join, ready 3/3, start, and expose teammate HUD data.
- Validation:
  - `npm.cmd run lint` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run typecheck` passes.
  - targeted tests pass: `src/game/__tests__/multiplayerRoomClient.test.ts` and `src/server/__tests__/localRoomDefaults.test.ts`.
  - full `npm.cmd test` passes: 80 files / 671 tests.
  - `npm.cmd run smoke:netplay-three-player` passes; visually inspected `output/netplay-three-player-round7/netplay-three-player-ready.png` and `output/netplay-three-player-round7/netplay-three-player-running.png`.
  - `npm.cmd run smoke:netplay-room -- --output-dir output\netplay-room-round7-regression` passes; visually inspected `output/netplay-room-round7-regression/netplay-room-running.png`.
- Remaining Round 7 work:
  - shared reward claim/replacement readability should get a co-op-specific pass instead of relying on the existing parity panel;
  - revive pressure still needs a deliberate gameplay loop/smoke with an actual downed teammate;
  - Nightlord co-op scaling rules and a less intrusive reconnect/desync status pass are still open.

2026-05-10 Round 7 revive pressure and Nightlord co-op scaling checkpoint

- Implemented the second Round 7 netplay slice:
  - added server-authored revive pressure summaries with downed count, ready count, nearest rescuer/downed distance, revive radius, revive delay, spectate window, pressure level, and label;
  - kept revive pressure out of default no-downed snapshots to preserve the existing room soak bandwidth budget, while client HUD/text state still supplies a stable default state;
  - added Nightlord co-op scaling from actual party size: boss health, boss poise, and boss attack-cadence multipliers are applied on authoritative match start and exposed to HUD/text state;
  - made `GameScene` use the server revive radius for netplay auto-revive instead of a hardcoded local radius;
  - added a gated `/api/debug/rooms/:roomId/revive-pressure` smoke endpoint plus `--revive-check` / `smoke:netplay-revive-pressure`.
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - targeted tests pass: `src/server/__tests__/authoritativeMatch.test.ts`, `src/server/__tests__/roomServer.test.ts`, and `src/game/__tests__/multiplayerRoomClient.test.ts`.
  - full `npm.cmd test` passes: 80 files / 674 tests.
  - `npm.cmd run smoke:netplay-revive-pressure` passes; inspected `output/netplay-revive-pressure-round7/netplay-revive-pressure-downed.png` and `output/netplay-revive-pressure-round7/netplay-revive-pressure-revived.png`.
  - `npm.cmd run smoke:netplay-three-player` passes; inspected `output/netplay-three-player-round7/netplay-three-player-running.png`.
  - `npm.cmd run smoke:netplay-room -- --output-dir output\netplay-room-round7-revive-regression` passes; inspected `output/netplay-room-round7-revive-regression/netplay-room-running.png`.
- Remaining Round 7 work:
  - shared reward claim/replacement readability still needs a co-op-specific surface pass;
  - desync/reconnect reporting still needs the less-intrusive player-facing pass.

2026-05-10 Round 7 shared reward claim and replacement readability checkpoint

- Implemented the third Round 7 netplay slice:
  - server `rewardClaimed` events now carry reward offer kind/label, option kind/label, replacement-required state, and selected replacement slot;
  - `MultiplayerRoomClient` now exposes `teamReward` in HUD/text snapshots, including local pending choice, teammate pending count, per-player pending offer metadata, replacement decision labels, and a cached recent claim that survives subsequent reward-offer events;
  - `UIScene` now shows compact player-facing reward lines such as local pending choices, teammate pending choices, replacement decisions, and recent claim sync;
  - `smoke-netplay-room.mjs` now asserts the new `teamReward` surface across normal reward claims, full-skill replacement, full-treasure replacement, and treasure conversion.
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - targeted tests pass: `src/game/__tests__/multiplayerRoomClient.test.ts` and `src/server/__tests__/authoritativeMatch.test.ts`.
  - full `npm.cmd test` passes: 80 files / 676 tests.
  - `npm.cmd run smoke:netplay-room -- --reward-check --reward-replacement-check --output-dir output\netplay-reward-readability-round7` passes; inspected normal reward offer/after-claim, full-skill replacement, and treasure conversion after-claim screenshots.
  - `npm.cmd run smoke:netplay-three-player` passes; inspected `output/netplay-three-player-round7/netplay-three-player-ready.png` and `output/netplay-three-player-round7/netplay-three-player-running.png`.
- Remaining Round 7 work:
  - desync/reconnect reporting still needs the less-intrusive player-facing pass.

2026-05-10 Round 7 desync/reconnect reporting checkpoint

- Implemented the final Round 7 netplay slice:
  - `MultiplayerRoomClient` now builds a player-facing `networkReport` snapshot for stable, reconnecting, recovered, connection-error/offline, prediction-correction, desync, and actionable network-quality states;
  - stable sessions keep the report hidden, so the normal HUD does not read like a debug console;
  - `UIScene` now renders one compact network line only when `networkReport.visible` is true, replacing the raw reconnect/net-quality/interpolation diagnostics in the normal multiplayer HUD;
  - `GameScene` and `bootstrap` expose a gated smoke hook to force an unexpected netplay disconnect and verify the reconnect path without waiting for real network failure;
  - `scripts/smoke-netplay-room.mjs` gained `--network-report-check`, screenshot/state capture for reconnecting and recovered states, and console-error filtering for the forced room WebSocket close.
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 80 files / 676 tests.
  - `npm.cmd run smoke:netplay-network-report` passes; inspected `output/netplay-network-report-round7/netplay-room-running.png`, `output/netplay-network-report-round7/netplay-network-reconnecting.png`, and `output/netplay-network-report-round7/netplay-network-recovered.png`.
  - `npm.cmd run smoke:netplay-three-player` passes; inspected `output/netplay-three-player-round7/netplay-three-player-running.png`.
  - `npm.cmd run smoke:netplay-room -- --reward-check --reward-replacement-check --output-dir output\netplay-reward-readability-round7-regression` passes sequentially; the earlier failure was consistent with parallel smoke port/process conflict, not a gameplay regression.
- Round 7 status:
  - All Round 7 checklist items in `NIGHTREIGN_CATCHUP_PLAN.md` are now complete.
- Remaining next-round work:
  - Round 8 should start the commercial shell pass: clean start flow, onboarding, settings/keybinds, progression slot/history, and non-dev error fallback.

2026-05-10 Round 8 commercial shell first slice checkpoint

- Implemented the first Round 8 commercial shell slice:
  - added a clean player-facing start shell in `CharacterSelectScene` with Continue, New Expedition, Settings, and Progress entries before character select;
  - gated the visible dev test panel and HUD tuning controls behind explicit debug/dev/tools query flags while keeping existing dev smoke hooks available;
  - added first-run onboarding for movement, attack, dodge, skill, route choice, and Nightlord objective, including local persistence, reset query support, a compact skippable HUD panel, and `render_game_to_text()` state;
  - fixed onboarding ordering so future route/Nightlord context cannot skip visible earlier steps;
  - added first-pass settings/progression shell surfaces and a friendly startup fallback message as scaffolding for the remaining Round 8 checklist.
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 82 files / 682 tests.
  - `npm.cmd run smoke:commercial-shell` passes; inspected `output/commercial-shell-round8/commercial-shell-main-menu.png`, `output/commercial-shell-round8/commercial-shell-character-select.png`, and `output/commercial-shell-round8/commercial-shell-onboarding.png`.
  - `npm.cmd run smoke:vertical-slice-route` passes as a regression after setting `PLAYWRIGHT_PACKAGE_JSON=C:/Users/111/.codex/skills/develop-web-game/node_modules/playwright/package.json`; inspected `output/vertical-slice-smoke/vertical-slice-route-choice.png`.
- Round 8 status:
  - Checked off clean play flow and first-run onboarding in `NIGHTREIGN_CATCHUP_PLAN.md`.
- Remaining Round 8 work:
  - finish the settings checklist with actual keybind editing and screen scale controls;
  - turn the progress panel into a full save slot/progression/run history/unlock preview surface;
  - harden non-dev crash/error fallback behavior beyond the initial bootstrap import failure message.

2026-05-10 Round 8 settings/progression productization checkpoint

- Implemented the second Round 8 commercial shell slice:
  - upgraded Settings in `CharacterSelectScene` with persisted SFX/music feedback, screen-scale/fullscreen state controls, player-facing keybind rows, dash/heavy/guard rebind capture, reset-to-default keybinds, and concrete gamepad mapping hints;
  - exposed the same settings state through `render_game_to_text()` so smoke can assert audio, screen, keybind, and gamepad surfaces;
  - upgraded Progress with save slot 1, selected character/current expedition summary, relic/fragments/dust/equipped summary, local run history, clear-rate digest, weekly challenge, and next relic/slot unlock preview;
  - exposed save slot, current expedition, relic summary, run history, and unlock preview through `render_game_to_text()`;
  - expanded `scripts/smoke-commercial-shell-round8.mjs` to seed local progression/history, verify default shell is clean, exercise Settings volume/keybind reset, assert scale/fullscreen/gamepad state, verify Progress slot/history/unlock preview, and confirm debug mode still exposes legacy dev/test hooks.
- Visual artifacts inspected:
  - `output/commercial-shell-round8/commercial-shell-main-menu.png`
  - `output/commercial-shell-round8/commercial-shell-character-select.png`
  - `output/commercial-shell-round8/commercial-shell-settings.png`
  - `output/commercial-shell-round8/commercial-shell-progress.png`
  - `output/commercial-shell-round8/commercial-shell-onboarding.png`
  - `output/vertical-slice-smoke/vertical-slice-route-choice.png`
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test` passes: 82 files / 682 tests.
  - `npm.cmd run smoke:commercial-shell` passes with Settings/Progress screenshot coverage.
  - `npm.cmd run smoke:vertical-slice-route` passes with `PLAYWRIGHT_PACKAGE_JSON=C:/Users/111/.codex/skills/develop-web-game/node_modules/playwright/package.json`.
- Round 8 status:
  - Checked off Settings panel, save slot/progression screen, and run history/unlock preview in `NIGHTREIGN_CATCHUP_PLAN.md`.
- Remaining Round 8 work:
  - harden the crash/error fallback beyond the current startup import fallback so runtime failures also show a player-facing message without raw dev noise.
  - optional polish: make screen-scale preference affect in-run HUD/layout deliberately instead of only persisting and surfacing the commercial shell setting.

2026-05-10 Round 8 crash/error fallback completion

- Implemented the final Round 8 commercial shell slice:
  - added `src/game/ErrorFallback.ts`, a shared player-facing fallback overlay and text-state snapshot for startup, BootScene load, global page/unhandled rejection, and GameScene runtime failures;
  - non-debug mode now shows fixed recovery copy plus Try Again / Main Menu actions without raw stack traces, module paths, or simulated/dev wording;
  - explicit debug/dev/tools mode keeps diagnostics in the fallback snapshot/panel without changing the normal debug panel and `__inkWuxiaTest` smoke hooks;
  - `render_game_to_text()` returns `mode: "error_fallback"` with `status`, `message`, `actionLabels`, `debugMode`, `source`, and debug-only `diagnostic`;
  - BootScene listens for `loaderror` during initial, map-art, and player-art loading; GameScene update errors now surface the fallback instead of only logging; the main entry handles startup import failures through the same module;
  - `scripts/smoke-commercial-shell-round8.mjs` now validates default shell cleanliness, startup/load/runtime fallback states, no raw dev-noise in non-debug body/text state, and debug diagnostics.
- Visual artifacts inspected:
  - `output/commercial-shell-round8/commercial-shell-error-startup.png`
  - `output/commercial-shell-round8/commercial-shell-error-load.png`
  - `output/commercial-shell-round8/commercial-shell-error-runtime.png`
  - `output/web-game-error-fallback-round8/shot-0.png`
  - `output/vertical-slice-smoke/vertical-slice-route-choice.png`
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test` passes: 83 files / 685 tests.
  - `npm.cmd run smoke:commercial-shell` passes with Settings, Progress, debug hook, onboarding, and crash fallback coverage.
  - web-game Playwright client passed against `?errorFallback=startup`, producing `output/web-game-error-fallback-round8/state-0.json`.
  - `npm.cmd run smoke:vertical-slice-route` passes after setting `PLAYWRIGHT_PACKAGE_JSON=C:/Users/111/.codex/skills/develop-web-game/node_modules/playwright/package.json`.
- Round 8 status:
  - All Round 8 checklist items in `NIGHTREIGN_CATCHUP_PLAN.md` are now complete.
- Remaining suggestions:
  - Round 9 can start widening content once the user is ready: second/third Nightlord quality pass, additional biome identity, and new route event chains.
  - Full `npm.cmd run build` was intentionally not used as a hard gate because the known 5.18GB `public/` copy behavior remains unresolved.

2026-05-10 Round 9 BloodMoon commercial slice completion

- Implemented the first Round 9 content-widening slice:
  - `bloodMoonGeneral` now has three commercial phase designs: P1 Iron Vanguard, P2 Blood Banner Guard, and P3 Red Moon Execution;
  - each phase exposes a signature move label, punish window, route-memory modifier, arena-pressure label, failure recap mapping, and victory memory through `render_game_to_text()`;
  - added BloodMoon P1/P2/P3 training shortcuts in `NightlordTrials` for fast debug iteration;
  - added an active heavy moon ring positioning hazard in `GameScene`, including warning visuals, damage/poise pressure, dodge escape handling, and failure-source tracking;
  - added `scripts/smoke-bloodmoon-commercial-slice.mjs` plus `npm.cmd run smoke:bloodmoon-commercial-slice`.
- Documentation updated:
  - checked Round 9 `Bring the second Nightlord to the Round 3 quality bar`;
  - added BloodMoon IMAGE2 target paths/prompts to `NIGHTREIGN_CATCHUP_PLAN.md`;
  - added Round 9 BloodMoon outputs and Evolution Log entries.
- Visual artifacts inspected:
  - `output/bloodmoon-commercial-slice-round9/smoke-bloodmoon-commercial-slice-matrix.png`
  - `output/bloodmoon-commercial-slice-round9/smoke-bloodmoon-commercial-p3-red-moon-execution.png`
  - `output/web-game-bloodmoon-round9/shot-1.png`
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test` passes: 83 files / 690 tests.
  - `npm.cmd run audit:run-polish` passes.
  - `npm.cmd run audit:run-balance` reports 10 healthy / 0 generous / 2 punishing rows.
  - `npm.cmd run smoke:bloodmoon-commercial-slice -- --output-dir output\bloodmoon-commercial-slice-round9` passes.
  - `npm.cmd run smoke:commercial-shell` passes.
  - `npm.cmd run smoke:vertical-slice-route` passes with the known `PLAYWRIGHT_PACKAGE_JSON` path.
  - Web-game Playwright client passed and wrote `output/web-game-bloodmoon-round9/shot-1.png` plus `state-1.json`.
- Remaining suggestions:
  - Continue Round 9 with the third Nightlord (`emptyTempleAbbot`) commercial-slice quality pass next.
  - The BloodMoon smoke screenshots still show a non-blocking left-side selection/HUD remnant in debug shortcut captures; it does not cover the boss/readability target, but a later debug-smoke cleanup could hide it before screenshots.
  - Full `npm.cmd run build` remains intentionally skipped as a hard gate because of the known 5.18GB `public/` copy behavior.

2026-05-10 Round 9 EmptyTemple commercial slice implementation checkpoint

- Implemented the second Round 9 content-widening slice:
  - `emptyTempleAbbot` now has three commercial phase designs: P1 Bell Guard Anchor, P2 Scripture Wheel Seal, and P3 No-Self Mandala;
  - each phase exposes a signature move label, punish window, route-memory modifier, arena-pressure label, failure recap mapping, and victory memory through `render_game_to_text()`;
  - added Abbot P1/P2/P3 training shortcuts in `NightlordTrials`;
  - added an active qi seal anchor positioning hazard in `GameScene`, including warning visuals, qi drain, poise pressure, low-qi chip damage, dodge escape handling, and failure-source tracking;
  - added `scripts/smoke-emptytemple-commercial-slice.mjs` plus `npm.cmd run smoke:emptytemple-commercial-slice`.
- Documentation updated:
  - checked Round 9 `Bring the third Nightlord to the Round 3 quality bar`;
  - added EmptyTemple IMAGE2 target paths/prompts to `NIGHTREIGN_CATCHUP_PLAN.md`;
  - added Round 9 EmptyTemple outputs and Evolution Log entries.
- Visual artifacts inspected:
  - `output/emptytemple-commercial-slice-round9/smoke-emptytemple-commercial-slice-matrix.png`
  - `output/emptytemple-commercial-slice-round9/smoke-emptytemple-commercial-p1-bell-guard-anchor.png`
  - `output/emptytemple-commercial-slice-round9/smoke-emptytemple-commercial-p2-scripture-wheel-seal.png`
  - `output/emptytemple-commercial-slice-round9/smoke-emptytemple-commercial-p3-no-self-mandala.png`
  - `output/web-game-emptytemple-round9/shot-1.png`
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test` passes: 83 files / 695 tests.
  - `npm.cmd run audit:run-polish` passes.
  - `npm.cmd run audit:run-balance` reports 10 healthy / 0 generous / 2 punishing rows.
  - `npm.cmd run smoke:emptytemple-commercial-slice -- --output-dir output\emptytemple-commercial-slice-round9` passes.
  - `npm.cmd run smoke:commercial-shell` passes.
  - `npm.cmd run smoke:vertical-slice-route` passes.
  - web-game Playwright client passes against `?player=default&nightlordTrial=abbotP3Trial`, writing `output/web-game-emptytemple-round9/shot-1.png` and `state-1.json`.
- Text-state confirmation:
  - `render_game_to_text()` exposes `nightlord.id: "emptyTempleAbbot"`, `nightlordCommercialPhase.phaseLabel: "P3 No-Self Mandala"`, `signatureMoveId: "qiSealAnchor"`, `nightlordBattlefield.positioningPressure.id: "qiSealAnchor"`, and `nightlordCombat.trialId: "abbotP3Trial"`.
- Round 9 status:
  - The third Nightlord commercial-slice quality item is complete and checked in `NIGHTREIGN_CATCHUP_PLAN.md`.
  - Full `npm.cmd run build` remains intentionally skipped as a hard gate because the known 5.18GB `public/` copy behavior has not been solved.
- Remaining Round 9 suggestions:
  - add one more biome with a distinct route identity;
  - add 2-3 route event chains;
  - add 10-15 treasure/relic upgrades only if they create new playstyles;
  - add daily/seeded challenge mode if the core run stays stable.

2026-05-10 Round 9 rainy canal biome route identity completion

- Implemented the third Round 9 content-widening slice:
  - added `rainCanalTown` as a distinct route node with Wet-stone / canal shortcut / narrow bridge identity and Canal Bridge Crossfire combat composition;
  - added `BiomeRouteIdentity` metadata so route choices, recap/build summary, `render_game_to_text()`, and HUD lines expose `rainCanal`, rainy canal risks, rewards, pressure, and IMAGE2 handoff path;
  - wired rainy canal content into POI services, route pressure, route mini-objectives, watch-boss profiles, route mutation previews, route opportunity summaries, and map pings;
  - added rainCanal collision shapes for the existing `rainyCanalTown` surface theme and fixed the level name to the rainy canal town identity;
  - added a dev smoke shortcut through `?routeSeed=4&routeLevel=4` and the optional fourth argument to `__inkWuxiaTest.restartRunWithSeed(...)`;
  - fixed dynamic local room route generation so adding a ninth encounter node still produces four unique route nodes.
- Added smoke/testing coverage:
  - `scripts/smoke-rain-canal-biome-round9.mjs`;
  - package script `npm.cmd run smoke:rain-canal-biome`;
  - `src/game/__tests__/biomeRouteIdentity.test.ts`;
  - expanded biome collision and local room default tests.
- Documentation updated:
  - checked Round 9 `Add one more biome with distinct route identity`;
  - added rainy canal route key-art IMAGE2 target `public/assets/inbox/image2/biome-rain-canal-town-key-art.png` and prompt to `NIGHTREIGN_CATCHUP_PLAN.md`;
  - added Round 9 rainy canal outputs and Evolution Log entries.
- Visual artifacts inspected:
  - `output/rain-canal-biome-round9/smoke-rain-canal-route-choice.png`;
  - `output/rain-canal-biome-round9/smoke-rain-canal-opportunities.png`;
  - `output/web-game-rain-canal-round9/shot-4.png`;
  - `output/web-game-rain-canal-round9-headed/shot-1.png`.
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test` passes: 84 files / 701 tests.
  - `npm.cmd run audit:run-polish` passes.
  - `npm.cmd run audit:run-balance` reports 10 healthy / 0 generous / 2 punishing rows.
  - `npm.cmd run smoke:rain-canal-biome -- --output-dir output\rain-canal-biome-round9` passes.
  - `npm.cmd run smoke:commercial-shell` passes.
  - `npm.cmd run smoke:vertical-slice-route` passes.
  - web-game Playwright client passes against `?player=default&routeSeed=4&routeLevel=4` with no console/page errors; text state confirms `background: "rainyCanalTown"` and `biomeIdentity.biomeId: "rainCanal"`. Note: the generic client canvas screenshots show a black ground layer in both headless and headed capture paths, while the dedicated full-page Playwright smoke screenshots show the rainy canal ground correctly. Treat this as a client capture limitation, not a gameplay render failure.
- Round 9 status:
  - The additional biome identity item is complete and checked in `NIGHTREIGN_CATCHUP_PLAN.md`.
  - Full `npm.cmd run build` remains intentionally skipped as a hard gate because the known 5.18GB `public/` copy behavior has not been solved.
- Remaining Round 9 suggestions:
  - add 2-3 new route event chains;
  - add 10-15 treasure/relic upgrades only if they create new playstyles;
  - add daily/seeded challenge mode if the core run stays stable.

2026-05-10 Round 9 route event chains implementation checkpoint

- Implemented the next Round 9 content-widening slice:
  - added `RouteEventChains` with three cross-node chains: Canal Smuggler (`rainCanalTown -> nightMarket -> ferryCrossing`), Temple Oath (`oldTemple -> graveField`), and Iron Trade (`oreCave -> hundredTrades -> mountainStronghold`);
  - route choices now expose event-chain id, progress, step, preview, risk, and reward labels through HUD/text state;
  - active route opportunities now include a `routeEventChain` point with timed cost, ambush count, reward effect, map ping visibility, and highlight recording;
  - run route identity / recap text now includes partial or completed chain summaries alongside biome identity;
  - added `scripts/smoke-route-event-chains-round9.mjs` plus `npm.cmd run smoke:route-event-chains`.
- Focused validation so far:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test -- src/game/__tests__/routeEventChains.test.ts` passes.
  - `npm.cmd run smoke:route-event-chains -- --output-dir output\route-event-chains-round9` passes after script fixes for map mutation seed coverage, map-beacon reward selection, and route-query restart isolation.
- Visual artifacts inspected:
  - `output/route-event-chains-round9/smoke-route-event-chains-route-choice.png`;
  - `output/route-event-chains-round9/smoke-route-event-chains-opportunity.png`.

2026-05-10 Round 9 route event chains completion

- Final verification:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 85 files / 704 tests.
  - `npm.cmd run audit:run-polish` passes.
  - `npm.cmd run audit:run-balance` reports 10 healthy / 0 generous / 2 punishing rows.
  - `npm.cmd run smoke:route-event-chains -- --output-dir output\route-event-chains-round9` passes.
  - `npm.cmd run smoke:commercial-shell` passes.
  - `npm.cmd run smoke:vertical-slice-route` passes.
  - web-game Playwright client passes against `?player=default&routeSeed=59&routeLevel=4`, writing `output/web-game-route-event-chains-round9/shot-1.png` and `state-1.json`.
- Text-state confirmation:
  - route choice for `rainCanalTown` exposes `eventChainId: "canalSmuggler"` and `Canal Smuggler Chain 1/3`;
  - smoke follows Canal Smuggler through `nightMarket` 2/3 and `ferryCrossing` 3/3;
  - separate seeds confirm `ironTrade` starts at `oreCave` and `templeOath` starts at `oldTemple`.
- Visual note:
  - dedicated full-page smoke screenshots show the rainy canal map layer and chain labels correctly;
  - generic web-game client still shows the known rainy-canal black-ground capture limitation, but text state is correct and there were no console/page error artifacts.
- Round 9 status:
  - `NIGHTREIGN_CATCHUP_PLAN.md` now checks off `Add 2-3 new route event chains`.
  - Full `npm.cmd run build` remains intentionally skipped as a hard gate because the known 5.18GB `public/` copy behavior has not been solved.
- Remaining Round 9 suggestions:
  - add 10-15 new treasures/relic upgrades only if they create genuinely new playstyles;
  - add daily/seeded challenge mode if the core run stays stable.

2026-05-10 Round 9 treasure playstyle implementation checkpoint

- Implemented the Round 9 treasure playstyle slice:
  - added 12 new run treasures: Smuggler Smoke Ledger, Rain Bridge Hook, Ferry Lantern Pass, Sealed Meridian Slip, Oath Grave Bell, Monk Counter Wraps, Ore Forge Clamp, Bannerbreaker Hook, Hundred Trades Ledger, InkBlade Mirror Shard, BloodMoon War Drum, and EmptyTemple Silent Bell;
  - each new treasure has explicit playstyle and route-affinity metadata, with runtime effects built around existing interactive loops such as dash-skill punish windows, flawless pressure, low-health lifesteal, poise-break cooldown refund, guarded casting, and weapon-control stagger loops;
  - added five new pair synergies: Smoke-Ferry Route, Oath Second Breath, Iron Contract, Blood Bannerbreaker, and Silent Mirror Counter;
  - changed route event chain payoffs so Canal Smuggler, Temple Oath, and Iron Trade now feed representative new treasures instead of only older generic rewards;
  - added fallback icon mapping so new treasures reuse existing icon texture keys until user-owned IMAGE2 icons are delivered, avoiding BootScene load failures.
- Added focused coverage:
  - `src/progression/__tests__/runTreasuresRound9.test.ts`;
  - expanded route event chain tests for the new treasure reward links.
- Focused validation so far:
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test -- src/progression/__tests__/runTreasuresRound9.test.ts src/progression/__tests__/runTreasures.test.ts src/game/__tests__/routeEventChains.test.ts` passes: 3 files / 21 tests.

2026-05-10 Round 9 treasure playstyle completion

- Completed the Round 9 treasure/relic playstyle widening item:
  - kept the slice to 12 new run treasures, all with concrete playstyle hooks instead of pure stat inflation;
  - exposed `playstyleLabel` and `routeAffinityLabels` in run treasure config, HUD state, and `render_game_to_text()`;
  - added helper APIs for Round 9 treasure identity and playstyle/affinity label lookup;
  - added five pair synergies and surfaced playstyle hints in incoming reward/compendium text;
  - connected Canal Smuggler, Temple Oath, and Iron Trade rewards to representative new treasure payoffs;
  - added fallback icon mapping so the new ids reuse existing art until IMAGE2 treasure icons are delivered;
  - added a DEV-only treasure panel test hook and tightened the treasure compendium layout so the expanded treasure roster does not overflow into the icon grid.
- Added coverage and smoke:
  - `src/progression/__tests__/runTreasuresRound9.test.ts`;
  - expanded `src/game/__tests__/routeEventChains.test.ts`;
  - `scripts/smoke-treasure-playstyles-round9.mjs`;
  - package script `npm.cmd run smoke:treasure-playstyles`.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test` passes: 86 files / 710 tests.
  - `npm.cmd run audit:run-polish` passes.
  - `npm.cmd run audit:run-balance` reports 10 healthy / 0 generous / 2 punishing rows.
  - `npm.cmd run smoke:treasure-playstyles -- --output-dir output\treasure-playstyles-round9` passes.
  - `npm.cmd run smoke:commercial-shell` passes.
  - `npm.cmd run smoke:vertical-slice-route` passes.
  - web-game Playwright client passes against `?player=default&routeSeed=3&routeLevel=1`, writing `output/web-game-treasure-playstyles-round9/shot-1.png` and `state-1.json`.
- Visual artifacts inspected:
  - `output/treasure-playstyles-round9/smoke-treasure-playstyles-panel.png`;
  - `output/commercial-shell-round8/commercial-shell-main-menu.png`;
  - `output/vertical-slice-smoke/vertical-slice-route-choice.png`;
  - `output/web-game-treasure-playstyles-round9/shot-1.png`.
- Round 9 status:
  - `NIGHTREIGN_CATCHUP_PLAN.md` now checks off `Add 10-15 new treasures/relic upgrades only if they create new playstyles`.
  - Full `npm.cmd run build` remains intentionally skipped as a hard gate because the known 5.18GB `public/` copy behavior has not been solved.
- Remaining Round 9 suggestion:
  - add daily/seeded challenge mode if the core run stays stable.

2026-05-10 Round 9 daily/seeded challenge completion

- Completed the final Round 9 item:
  - added `src/game/DailyChallenge.ts` for stable daily date seeds, seeded challenge URLs, player-facing challenge labels, modifier detail, reward preview, route-focus labels, fixed Nightlord selection, and local attempt status;
  - wired daily challenge into the commercial shell as `今日挑战`, into the progress panel, into `WaveManager` seed/Nightlord/route-focus selection, into `GameScene` night-fog safe-zone modifiers, into run-end attempt recording, and into HUD/`render_game_to_text()`;
  - supported explicit DEV smoke URLs such as `?player=default&challenge=daily&challengeDate=2026-05-10&routeSeed=69372` while keeping standalone `?routeSeed`, `?routeLevel`, `?preset=verticalSlice`, and Nightlord trial debug flows intact.
- Added coverage and smoke:
  - `src/game/__tests__/dailyChallenge.test.ts`;
  - `scripts/smoke-daily-challenge-round9.mjs`;
  - package script `npm.cmd run smoke:daily-challenge`.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - `npm.cmd test` passes: 87 files / 715 tests.
  - `npm.cmd run audit:run-polish` passes.
  - `npm.cmd run audit:run-balance` reports 10 healthy / 0 generous / 2 punishing rows.
  - `npm.cmd run smoke:daily-challenge -- --output-dir output\daily-challenge-round9` passes.
  - `npm.cmd run smoke:commercial-shell` passes.
  - `npm.cmd run smoke:vertical-slice-route` passes.
  - web-game Playwright client passes against `?player=default&challenge=daily&challengeDate=2026-05-10&routeSeed=69372`, writing `output/web-game-daily-challenge-round9/shot-1.png` and `state-1.json`.
- Visual artifacts inspected:
  - `output/daily-challenge-round9/daily-challenge-main-menu.png`;
  - `output/daily-challenge-round9/daily-challenge-route-choice.png`;
  - `output/web-game-daily-challenge-round9/shot-1.png`;
  - `output/commercial-shell-round8/commercial-shell-main-menu.png`.
- Text-state confirmation:
  - fixed challenge date `2026-05-10` produces `daily-2026-05-10-rain-bridge-smoke`;
  - `routeSeed` is `69372`;
  - modifier is `夜雾提前收拢`;
  - target Nightlord is `inkBlade`;
  - first route choice is `rainCanalTown`.
- Round 9 status:
  - `NIGHTREIGN_CATCHUP_PLAN.md` now checks off `Add daily/seeded challenge mode if the core run is stable`.
  - Full `npm.cmd run build` remains intentionally skipped as a hard gate because the known 5.18GB `public/` copy behavior has not been solved.
- Next suggested phase:
  - start Round 10 beta hardening: performance budgets, save migration tests, repeated-run soak, missing asset audits, and release/demo checklist.

2026-05-10 Round 10 beta hardening completion

- Completed the Round 10 engineering/stability slice:
  - changed the default release build path so `npm.cmd run build` no longer copies the full 5GB `public/` tree;
  - added `scripts/copy-release-assets.mjs`, `build:app`, and `build:full-public` so normal release builds copy only runtime assets while preserving a full-public escape hatch;
  - added `src/game/ReleaseReadiness.ts` with minimum Windows/browser/static-hosting target, performance budgets, release checklist, localization policy, legal/IP checklist, and public demo checklist;
  - added `scripts/audit-release-readiness.ts` and `scripts/audit-missing-assets.ts`;
  - added `scripts/smoke-release-soak-round10.mjs` for warm-start menu/combat timing, 10 repeated run restarts, deterministic step p95, resource/heap budget checks, normal-mode no-dev-panel checks, and screenshot inspection;
  - hardened old/bad local data handling for run history, daily challenge attempts, input keybind settings, audio settings, and relic compatibility through focused tests.
- Fixed a Round 10 smoke artifact:
  - the normal menu screenshot initially caught the DOM loading overlay during its fade-out;
  - `smoke-release-soak-round10.mjs` now waits for the overlay hidden class and computed opacity <= 0.01 before taking the menu screenshot.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes after the overlay-wait lint fix.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 90 files / 722 tests.
  - `npm.cmd run build` passes; release asset copier copied 5155 files / 813.13 MB, with final `dist` about 815.58 MB.
  - `npm.cmd run audit:release-readiness` passes: public 4938.8 MB, map art 4125.67 MB.
  - `npm.cmd run audit:missing-assets` passes: 3168 runtime/manifest assets exist.
  - `npm.cmd run smoke:release-soak -- --output-dir output\release-soak-round10` passes: menu 390ms, combat 1441ms, 10 runs, deterministic step p95 12.6ms, 0 console errors.
  - `npm.cmd run smoke:commercial-shell` passes.
  - `npm.cmd run smoke:vertical-slice-route` passes.
  - `npm.cmd run smoke:netplay-three-player` passes.
  - develop-web-game Playwright client passes against `?player=default&routeSeed=10100&routeLevel=1`, writing `output/web-game-release-soak-round10/shot-1.png` and `state-1.json`; no `errors-*.json` files were produced.
- Visual artifacts inspected:
  - `output/release-soak-round10/release-soak-normal-menu.png` shows the normal menu without loading overlay or dev panel.
  - `output/release-soak-round10/release-soak-run-10.png` shows readable gameplay route HUD and player state.
  - `output/web-game-release-soak-round10/shot-1.png` shows a playable route-choice combat state with HUD/input hints visible.
  - `output/netplay-three-player-round7/netplay-three-player-running.png` shows the three-player smoke running state.
- Round 10 status:
  - all Round 10 checklist items in `NIGHTREIGN_CATCHUP_PLAN.md` are checked.
  - `NIGHTREIGN_CATCHUP_PLAN.md` now includes Round 10 outputs and Evolution Log entries.
- Remaining suggestions:
  - A later release-packaging round should decide whether 815 MB is acceptable for the first public demo or whether audio/background/character subsets should be split into optional packs.
  - Before external distribution, add the actual tester feedback intake link and a final third-party asset/license inventory.

2026-05-10 Round 11 demo packaging / external tester readiness implementation checkpoint

- Started Round 11 with a packaging-first scope instead of adding gameplay:
  - treat the current ~815 MB release as acceptable for closed external testers because it is under the Round 10 1200 MB budget;
  - keep optional asset-pack/subset trimming as the public-web-demo follow-up rather than risking late release churn;
  - added `src/game/DemoPackageReadiness.ts` plus focused tests for package size decision, commands, known warnings, and initial license/art policy inventory;
  - added `scripts/smoke-dist-preview-round11.mjs` and `npm.cmd run smoke:dist-preview` to validate the actual built `dist/` through `vite preview`;
  - added `scripts/audit-demo-package-round11.ts` and `npm.cmd run audit:demo-package` to write the external tester package manifest.
- Next: run formatting, lint/type/tests/build, release audits, dist preview smoke, develop-web-game visual smoke, then update `NIGHTREIGN_CATCHUP_PLAN.md`.

2026-05-10 Round 11 demo packaging / external tester readiness completion

- Completed the packaging handoff slice:
  - `dist/` stays at 815.58 MB after build, which is comfortably under the 1200 MB beta release budget and acceptable for a closed external tester build;
  - `npm.cmd run smoke:dist-preview` now exercises the actual built `dist/` through `vite preview`, verifies the normal menu and gameplay screens, and confirms release-mode debug hooks stay hidden;
  - `npm.cmd run audit:demo-package` writes a tester-facing manifest with dist size, asset counts, commands, known warnings, browser targets, tester instructions, and initial dependency/license inventory;
  - `develop-web-game` smoke still passes with `render_game_to_text()` on the dev server, giving a text-state companion to the release preview screenshots.
- Verification:
  - `npm.cmd run format:check`
  - `npm.cmd run lint`
  - `npm.cmd run typecheck`
  - `npm.cmd test` -> 91 files / 724 tests
  - `npm.cmd run build`
  - `npm.cmd run audit:release-readiness`
  - `npm.cmd run audit:missing-assets`
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round11`
  - `npm.cmd run audit:demo-package`
  - develop-web-game client against `?player=default&routeSeed=10100&routeLevel=1`
- Visual artifacts inspected:
  - `output/dist-preview-round11/dist-preview-main-menu.png`
  - `output/dist-preview-round11/dist-preview-combat.png`
  - `output/web-game-demo-package-round11/shot-1.png`
- Remaining suggestions:
  - optional asset-pack trimming is still the next leverage point if the first public demo needs a smaller download;
  - add the actual tester feedback intake link before a wider external handoff.

2026-05-10 Round 12 public demo slimming / feedback handoff completion

- Completed the packaging slimming slice:
  - changed `scripts/copy-release-assets.mjs` so default `npm.cmd run build` copies player base art and weapon variants from runtime manifests instead of copying the full player source/staging/backup directories;
  - preserved `build:full-public` as the full public-tree escape hatch, with all user IMAGE2/source/staging files left in `public/`;
  - added `npm.cmd run audit:release-footprint` via `scripts/audit-release-footprint-round12.ts`, producing largest directory/file analysis under `output/release-footprint-round12/`;
  - updated demo package readiness and audit output with `feedbackIntake.placeholder` and a tester report template.
- Package result:
  - Round 11 `dist`: 815.58 MB.
  - Round 12 `dist`: 553.77 MB / 3237 files.
  - Reduction: 261.81 MB.
  - Largest remaining roots: `assets/characters` 379.33 MB, `assets/backgrounds` 121.78 MB, `assets/vfx` 35.82 MB.
- Verification:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 91 files / 724 tests.
  - `npm.cmd run build` passes; release copier copied 3232 files / 551.32 MB, final `dist` 553.77 MB.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3168 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round12` passes: menu 1519ms, combat 4015ms, screenshot delta 0.5054, 0 console errors.
  - `npm.cmd run audit:demo-package` passes: 3237 dist files and 14 npm package license fields.
  - develop-web-game client passes against `?player=default&routeSeed=10100&routeLevel=1`, writing `output/web-game-public-demo-round12/shot-1.png` and `state-1.json`; no `errors-*.json` files were produced.
- Visual artifacts inspected:
  - `output/dist-preview-round12/dist-preview-main-menu.png`
  - `output/dist-preview-round12/dist-preview-combat.png`
  - `output/web-game-public-demo-round12/shot-1.png`
- Round 12 status:
  - `NIGHTREIGN_CATCHUP_PLAN.md` now includes the Round 12 section, checked status items, outputs, and Evolution Log entries.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` before any public/wider handoff;
  - if a sub-400 MB public demo is required, split optional background reserve packs, enemy animation sheets, or non-default character weapon packs into lazy/optional downloads;
  - the known Vite unresolved reserve background warning remains accepted because runtime backgrounds are copied and missing-asset audit passes;
  - a later Chinese text/mojibake cleanup pass is still worthwhile for HUD/progress/daily challenge/netplay text state.

2026-05-10 Round 13 feedback intake / public demo final polish completion

- Completed the Round 13 tester-handoff and copy cleanup slice:
  - `DemoPackageReadiness` now keeps `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` because no real link was provided, but marks `external` as the owner, adds `外部反馈负责人（链接待补）`, and writes a handoff note that the link must be supplied before public demo.
  - Demo package instructions and tester report template now use Chinese tester-facing copy and mention `路线种子`.
  - Daily challenge HUD/main-menu copy now says `路线种子` instead of raw `seed`.
  - Non-debug error fallback now shows Chinese title/message/details/actions while continuing to hide diagnostics unless debug mode is explicit.
  - Shipped `public/assets/maps/night-reign-art/manifest.json` no longer exposes `????` theme/POI/route-anchor labels; route-choice text-state anchors now say `靠近 北岭瀑布` instead of `Near 北岭瀑布`.
  - Round 13 release output directories are now used for release build reports, footprint report, dist-preview smoke report, and demo package manifest.
- Added focused coverage:
  - `src/assets/__tests__/mapArt.test.ts` reads the shipped map-art manifest and rejects `????` / mojibake label fragments.
  - `src/game/__tests__/mapEncounterPlacement.test.ts` covers Chinese nearby landmark labels.
  - Daily challenge, demo package readiness, and error fallback tests cover the cleaned copy and feedback owner metadata.
- Final verification:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 91 files / 726 tests.
  - `npm.cmd run build` passes; release copier copied 3232 files / 551.32 MB, final `dist` 553.77 MB. The known Vite reserve-background warning remains accepted.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3168 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes and writes `output/release-footprint-round13/`.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round13` passes: menu 1501ms, combat 4243ms, screenshot delta 0.5051, 0 console errors.
  - `npm.cmd run audit:demo-package` passes and writes `output/demo-package-round13/`; manifest reports dist 553.77 MB / 3237 files / 14 npm package license fields.
  - develop-web-game client passes against `?player=default&routeSeed=10100&routeLevel=1`, writing `output/web-game-public-demo-round13/shot-1.png` and `state-1.json`; no `errors-*.json` files were produced.
- Visual/text artifacts inspected:
  - `output/dist-preview-round13/dist-preview-main-menu.png` shows the main menu with `路线种子 69372`.
  - `output/dist-preview-round13/dist-preview-combat.png` is nonblank and keeps production debug hooks hidden.
  - `output/web-game-public-demo-round13/shot-1.png` shows readable combat HUD/gameplay.
  - `output/web-game-public-demo-round13/state-1.json` confirms `mode: "combat"`, map-art labels such as `茶坡花埂` / `北岭瀑布`, and route anchors such as `靠近 北岭瀑布`.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real feedback form or issue intake link before any public/wider handoff;
  - if a sub-400 MB public demo is required, split optional background reserve packs, enemy animation sheets, or non-default character weapon packs into lazy/optional downloads;
  - several route-chain/debug text-state fragments still intentionally use internal English identifiers, but the public menu, daily challenge, error fallback, and map-art text-state placeholders are now clean.

2026-05-10 Round 14 route text-state cleanup implementation checkpoint

- Started Round 14 as a low-risk public/tester text-state polish slice, with gameplay and resource loading left untouched.
- Localized route opportunity copy that feeds HUD/map pings/`render_game_to_text()`:
  - route mini objectives now use Chinese labels such as `路线目标`, `断运河桥`, `精英小队`, and `随机秘籍升级`;
  - route pressure events now use `限时机会`, `高压路线`, `运河捷径`, `选择压力`, and Chinese `代价:` labels instead of `Timed chance`, `High pressure`, `cost:`, etc.;
  - route event chains now expose Chinese public labels for Canal Smuggler / Temple Oath / Iron Trade chains, including `运河私货线`, `古寺誓约线`, `铁契商路`, and `终点奖励`;
  - POI opportunity labels/costs, tide-edge labels, reward effect formatting, map density summaries, map mutation/tide-edge opportunity type labels, and rainy canal biome preview/risk/reward lines now use tester-facing Chinese.
- Updated route-event-chain, map-density, and rain-canal smoke assertions to match the localized route text.
- Added `src/game/__tests__/routePublicCopy.test.ts` to reject the key public English fragments that prompted this round.
- Focused validation passed after formatting:
  - `npm.cmd test -- src/game/__tests__/routePublicCopy.test.ts src/game/__tests__/routePressureEvents.test.ts src/game/__tests__/routeMiniObjectives.test.ts src/game/__tests__/routeEventChains.test.ts src/game/__tests__/worldOpportunities.test.ts src/game/__tests__/biomeRouteIdentity.test.ts src/game/__tests__/mapDensityTelemetry.test.ts`
  - 7 files / 25 tests.
- Next: run full format/lint/typecheck/test/build/release audits, dist preview smoke, develop-web-game smoke, then update `NIGHTREIGN_CATCHUP_PLAN.md`.

2026-05-10 Round 14 route text-state cleanup completion

- Extended the initial Round 14 cleanup after visual smoke exposed more tester-visible English:
  - encounter composition/counterplay labels now use Chinese route-panel text such as `扰袭夹击`, `远程交叉火力`, `夜市咒圈`, and `先断铃，再追面具`;
  - route summary text now says `精英小队+N` instead of `elite+N`;
  - safe-zone readability now uses `圈内`, `雾沿`, `圈外`, `夜雾危急`, and `收束 Ns` instead of `Inside circle` / `collapse in`;
  - map ping safe-zone label now says `夜圈` instead of `Zone`.
- Rolled release/audit/smoke outputs forward to Round 14:
  - `output/release-build-round14/release-build-assets.json`;
  - `output/release-footprint-round14/release-footprint.json`;
  - `output/release-footprint-round14/release-footprint.md`;
  - `output/dist-preview-round14/dist-preview-round14.json`;
  - `output/demo-package-round14/demo-package-manifest.json`;
  - `output/demo-package-round14/demo-package-manifest.md`;
  - `output/web-game-public-demo-round14/shot-1.png`;
  - `output/web-game-public-demo-round14/state-1.json`.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 92 files / 728 tests.
  - `npm.cmd run build` passes; release copier copied 3232 files / 551.32 MB, final `dist` 553.77 MB. The known reserve background Vite warning remains accepted.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3168 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round14` passes: menu 1526ms, combat 4105ms, screenshot delta 0.5051, 0 console errors.
  - `npm.cmd run audit:demo-package` passes: 3237 dist files and 14 npm package license fields.
  - develop-web-game client passes against `?player=default&routeSeed=10100&routeLevel=1`, writing `output/web-game-public-demo-round14/shot-1.png` and `state-1.json`; no `errors-*.json` files were produced.
- Visual/text artifacts inspected:
  - `output/dist-preview-round14/dist-preview-main-menu.png`;
  - `output/dist-preview-round14/dist-preview-combat.png`;
  - `output/web-game-public-demo-round14/shot-1.png`;
  - `output/web-game-public-demo-round14/state-1.json`.
- Text-state confirmation:
  - state stayed in `mode: "combat"`;
  - route summaries now expose Chinese public copy such as `铁契商路`, `路线目标`, `精英小队+1`, `远程交叉火力`, `夜市咒圈`, and `圈内`;
  - regex scan found no Round 14 blocked fragments such as `Route objective`, `Timed chance`, `Iron Trade Chain`, `Reward:`, `Risk:`, `cost:`, `Manual upgrade`, `Disruptor pincer`, `Inside circle`, or `collapse in`.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real feedback form or issue intake link before any public/wider handoff;
  - if a sub-400 MB public demo is required, split optional background reserve packs, enemy animation sheets, or non-default character weapon packs into lazy/optional downloads;
  - future text polish can target broader non-route internal ids still present by design, such as skill ids, tags, debug keys, and some English POI/source ids.

2026-05-10 Round 15 public demo sub-400 MB slimming checkpoint

- Continued from the real workspace state, where Round 14 was already complete despite the handoff text saying Round 13 was the latest completed round.
- Started Round 15 as a release-packaging/code-only slimming slice, with gameplay and user IMAGE2/source/staging assets left untouched.
- Implemented the default release subset strategy:
  - loading overlay backgrounds now use the seven core route dawn WebP frames instead of random reserve PNGs;
  - CSS loading/error fallback now points at `assets/backgrounds/time/cloudMonastery/cloudMonastery-dawn.webp`;
  - `scripts/copy-release-assets.mjs` now writes Round 15 reports, copies all time-of-day WebP backgrounds plus only core level noon reserve PNGs, and excludes unused reserve PNGs from default `dist`;
  - the dist weapon-variant manifest is rewritten to include only each role's starting weapon integrated sheets: male/sword, female/spear, monk/saber, nun/whisk, tangmen/crossbow, and wudu/bell;
  - non-starting weapon variants remain in `public/` as optional assets and should fall back to base character art in the default public demo.
- Added/updated focused expectations for lightweight loading backgrounds and Round 15 demo package readiness.
- Next: run focused tests/typecheck/build/audits, inspect the new dist footprint, then do dist-preview and develop-web-game visual smoke.

2026-05-10 Round 15 public demo sub-400 MB slimming completion

- Completed Round 15 with default public demo `dist/` below 400 MB:
  - `npm.cmd run build` copied 1676 release files / 373.4 MB and produced final `dist` 375.85 MB / 1681 files;
  - Round 14 `dist` was 553.77 MB, so this removes about 177.92 MB from the default release;
  - `output/release-build-round15/release-build-assets.json` reports player art down to 40.97 MB, backgrounds down to 63.96 MB, and weapon variants down to 192/1728 manifest entries.
- Default release policy after Round 15:
  - background pack copies all `assets/backgrounds/time` WebP frames plus only seven core reserve PNGs;
  - weapon variant pack copies only starting weapon integrated sheets for male/sword, female/spear, monk/saber, nun/whisk, tangmen/crossbow, and wudu/bell;
  - non-starting weapon variants remain optional in `public/`, and omitted variants fall back to base character art plus procedural weapon pose instead of breaking combat visuals.
- Validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - focused tests passed: `backgroundArt`, `demoPackageReadiness`, and `playerArt`.
  - full `npm.cmd test` passes: 92 files / 729 tests.
  - `npm.cmd run build` passes; Vite still reports an absolute fallback URL warning, now for `assets/backgrounds/time/cloudMonastery/cloudMonastery-dawn.webp`, and that file is copied into `dist`.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3168 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes with the 400 MB target.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round15` passes: menu 1548ms, combat 4272ms, screenshot delta 0.5051, 0 console errors.
  - `npm.cmd run audit:demo-package` passes: 375.85 MB / 1681 files / 14 npm package license fields.
  - develop-web-game client passes after explicit main-menu and start clicks against `?player=default&routeSeed=10100&routeLevel=1`, writing `output/web-game-public-demo-round15/shot-1.png`, `shot-2.png`, `state-1.json`, and `state-2.json`; no `errors-*.json` files were produced.
- Visual/text artifacts inspected:
  - `output/dist-preview-round15/dist-preview-main-menu.png`;
  - `output/dist-preview-round15/dist-preview-combat.png` (lands on character-select surface, so it is not treated as the gameplay smoke by itself);
  - `output/web-game-public-demo-round15/shot-1.png`;
  - `output/web-game-public-demo-round15/shot-2.png`;
  - `output/web-game-public-demo-round15/state-2.json`.
- Text-state confirmation:
  - `mode: "combat"`;
  - `background: "karstRiverbank"`;
  - player uses default role and `sword`;
  - active route choices are present;
  - Round 14 blocked fragment scan still passes for `Route objective`, `Timed chance`, `Iron Trade Chain`, `Reward:`, `Risk:`, `cost:`, `Manual upgrade`, `Disruptor pincer`, `Inside circle`, and `collapse in`.
- Dev server:
  - A Vite dev server is running at `http://127.0.0.1:5175/` for local inspection.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - if another size cut is needed, the next hotspot is enemy animation sheets (`dist/assets/characters/enemies` about 218.25 MB);
  - consider teaching `smoke:dist-preview` to click through the public menu into a true gameplay scene, because its current second screenshot can stop at character select.

2026-05-10 Round 16 dist-preview gameplay smoke hardening checkpoint

- Started Round 16 as a verification-hardening slice, leaving gameplay, combat tuning, and release asset policy stable.
- Updated `scripts/smoke-dist-preview-round11.mjs` so `npm.cmd run smoke:dist-preview` starts from the real public menu with no query flags, then clicks through:
  - main menu `新开远征`;
  - role selection confirm;
  - starting loadout confirm;
  - starting relic / run-staging confirm.
- The smoke now writes Round 16 artifacts under `output/dist-preview-round16/`, including menu, character-select, loadout-select, run-staging, and true gameplay screenshots, and fails if the run-staging and final gameplay screenshots are visually too similar.
- Rolled release build, release-footprint, and demo-package report output paths to Round 16.
- Updated demo-package readiness labels to call out the Round 16 smoke-hardened public demo handoff.
- Focused validation passed:
  - `npm.cmd test -- src/game/__tests__/demoPackageReadiness.test.ts src/assets/__tests__/backgroundArt.test.ts src/assets/__tests__/playerArt.test.ts`
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round16` against the existing dist.
- Visual inspection confirmed `output/dist-preview-round16/dist-preview-combat.png` is now an in-game playable scene, not the previous character/loadout selection surface.
- Next: run full format/lint/typecheck/test/build/release audits, rerun Round 16 dist-preview on the freshly built dist, run demo-package audit, run develop-web-game smoke, then update `NIGHTREIGN_CATCHUP_PLAN.md`.

2026-05-10 Round 16 dist-preview gameplay smoke hardening completion

- Completed Round 16 without changing gameplay, combat tuning, or the Round 15 release asset subset.
- Final dist-preview behavior:
  - starts from `http://127.0.0.1:<preview>/` with no query flags;
  - captures `dist-preview-main-menu.png`, `dist-preview-character-select.png`, `dist-preview-loadout-select.png`, `dist-preview-run-staging.png`, and `dist-preview-combat.png`;
  - asserts menu-to-combat and run-staging-to-combat visual deltas, with final rebuilt-dist run reporting run-staging-to-combat delta `0.3515`;
  - keeps `render_game_to_text` unavailable in production and dev panel count at 0.
- Release/report outputs:
  - `output/release-build-round16/release-build-assets.json`;
  - `output/release-footprint-round16/release-footprint.json` and `.md`;
  - `output/dist-preview-round16/dist-preview-round16.json` plus five screenshots;
  - `output/demo-package-round16/demo-package-manifest.json` and `.md`;
  - `output/web-game-public-demo-round16/actions.json`, `shot-0.png`, and `state-0.json`.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 92 files / 729 tests.
  - `npm.cmd run build` passes; release copier copied 1676 files / 373.4 MB and final `dist` is 375.85 MB. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3168 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes: dist 375.85 MB, Round 11 reduction 439.73 MB.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round16` passes: menu 1770ms, character select 764ms, loadout select 3483ms, run staging 1663ms, combat 2077ms, screenshot delta 0.2506, run-staging-to-combat delta 0.3515, 0 console errors.
  - `npm.cmd run audit:demo-package` passes: 375.85 MB / 1681 files / 14 npm package license fields.
  - develop-web-game client passes from the no-query public menu flow against `http://127.0.0.1:5175/`; no `errors-*.json` files were produced.
- Visual/text artifacts inspected:
  - `output/dist-preview-round16/dist-preview-main-menu.png`;
  - `output/dist-preview-round16/dist-preview-character-select.png`;
  - `output/dist-preview-round16/dist-preview-loadout-select.png`;
  - `output/dist-preview-round16/dist-preview-run-staging.png`;
  - `output/dist-preview-round16/dist-preview-combat.png`;
  - `output/web-game-public-demo-round16/shot-0.png`;
  - `output/web-game-public-demo-round16/state-0.json`.
- Text-state confirmation:
  - `mode: "combat"`;
  - `background: "karstRiverbank"`;
  - active route choices count: 3;
  - public-flow selected weapon in this smoke: `bell`;
  - blocked fragment scan found none for `Route objective`, `Timed chance`, `Iron Trade Chain`, `Reward:`, `Risk:`, `cost:`, `Manual upgrade`, `Disruptor pincer`, `Inside circle`, or `collapse in`.
- `NIGHTREIGN_CATCHUP_PLAN.md` now includes the Round 16 section and Evolution Log entries.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - if another size cut is needed, the next hotspot is enemy animation sheets (`dist/assets/characters/enemies` about 218.25 MB);
  - future polish can target broader mojibake/encoding cleanup in tester-facing text state, but avoid destabilizing gameplay.

2026-05-11 Round 17 tester handoff copy encoding cleanup completion

- Started from the Round 16 handoff state and first ran the requested baseline install/check sequence. The first `npm.cmd ci` hung because an old `E:\game` Vite dev server was holding `node_modules`; after stopping only that stale project dev server, `npm.cmd ci` completed with 143 packages and 0 vulnerabilities.
- Completed Round 17 as a low-risk tester-facing copy cleanup slice:
  - `DemoPackageReadiness` now keeps `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` because no real external intake link was provided;
  - the feedback owner label, handoff note, tester instructions, tester report template, and pending dist-size fallback now use readable Chinese instead of mojibake;
  - `src/game/__tests__/demoPackageReadiness.test.ts` now rejects the old garbled fragments in this demo-package handoff surface;
  - release build, release footprint, dist-preview smoke, and demo-package manifest paths now roll forward to Round 17.
- Release/report outputs:
  - `output/release-build-round17/release-build-assets.json`;
  - `output/release-footprint-round17/release-footprint.json` and `.md`;
  - `output/dist-preview-round17/dist-preview-round17.json` plus five screenshots;
  - `output/demo-package-round17/demo-package-manifest.json` and `.md`;
  - `output/web-game-public-demo-round17/actions.json`, `shot-0.png`, and `state-0.json`.
- Final validation:
  - `npm.cmd ci` passes: 143 packages, 0 vulnerabilities.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 92 files / 729 tests.
  - `npm.cmd run build` passes; release copier copied 1676 files / 373.4 MB and final `dist` is 375.85 MB. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3168 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes: dist 375.85 MB, Round 11 reduction 439.73 MB.
  - `npm.cmd run smoke:dist-preview` passes: menu 1396ms, character select 754ms, loadout select 1855ms, run staging 1670ms, combat 2104ms, screenshot delta 0.2532, run-staging-to-combat delta 0.3539, production debug hooks hidden, and 0 console errors.
  - `npm.cmd run audit:demo-package` passes: 375.85 MB / 1681 files / 14 npm package license fields.
  - dev public-flow smoke passes from the no-query menu and writes `output/web-game-public-demo-round17/shot-0.png`, `actions.json`, and `state-0.json`; no `errors-*.json` files were produced.
- Visual/text artifacts inspected:
  - `output/dist-preview-round17/dist-preview-main-menu.png`;
  - `output/dist-preview-round17/dist-preview-character-select.png`;
  - `output/dist-preview-round17/dist-preview-loadout-select.png`;
  - `output/dist-preview-round17/dist-preview-run-staging.png`;
  - `output/dist-preview-round17/dist-preview-combat.png`;
  - `output/web-game-public-demo-round17/shot-0.png`;
  - `output/web-game-public-demo-round17/state-0.json`;
  - `output/demo-package-round17/demo-package-manifest.json`.
- Text-state and manifest confirmation:
  - dev text state stayed in `mode: "combat"`;
  - `background: "karstRiverbank"`;
  - active route choices count: 3;
  - public-flow selected weapon in this smoke: `bell`;
  - blocked fragment scan found none for `Route objective`, `Timed chance`, `Iron Trade Chain`, `Reward:`, `Risk:`, `cost:`, `Manual upgrade`, `Disruptor pincer`, `Inside circle`, or `collapse in`;
  - screenshot stats were nonblank/readable: `nonDarkRatio: 0.3252`, `maxChannelRange: 253`;
  - demo package manifest now shows `外部反馈负责人（链接待补）`, the readable Chinese handoff note, readable tester instructions, readable tester report template, and no old mojibake fragments in that handoff surface.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - if another size cut is needed, the next hotspot remains enemy animation sheets (`dist/assets/characters/enemies` about 218.25 MB);
  - broader in-game text-state mojibake can be cleaned in future focused slices, but gameplay and resource loading should remain stable.

2026-05-11 Round 18 public text-state encoding guard completion

- Investigated the apparent `render_game_to_text()` mojibake from the previous console output. Reading `output/web-game-public-demo-round17/state-0.json` through Node and Python as UTF-8 showed the relevant first-run public fields were already valid Chinese, including `初更`, `走到路线灯标，选择下一场遭遇。`, `进行中`, `药铺`, `圈内`, and `出招清场`. The earlier garbled display was caused by terminal/code-page rendering rather than invalid JSON content.
- Completed Round 18 as a validation-hardening slice:
  - added `scripts/smoke-public-flow-dev-round18.mjs`;
  - added `npm.cmd run smoke:public-flow-dev`;
  - the new smoke starts Vite dev, opens the no-query public menu, clicks through new expedition, role confirmation, starting loadout confirmation, and starting relic/run-staging confirmation;
  - it saves `shot-0.png`, `state-0.json`, and `actions.json`;
  - it verifies `mode: "combat"`, `routeChoices.active`, 3 route choices, nonblank screenshot stats, 0 console/page errors, no Round 14 blocked fragments, and no common mojibake markers across selected first-run public text-state surfaces.
- Rolled release/report outputs forward to Round 18:
  - `output/release-build-round18/release-build-assets.json`;
  - `output/release-footprint-round18/release-footprint.json` and `.md`;
  - `output/dist-preview-round18/dist-preview-round18.json` plus five screenshots;
  - `output/demo-package-round18/demo-package-manifest.json` and `.md`;
  - `output/web-game-public-demo-round18/actions.json`, `shot-0.png`, and `state-0.json`.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 92 files / 729 tests.
  - `npm.cmd run build` passes; release copier copied 1676 files / 373.4 MB and final `dist` is 375.85 MB. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3168 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes: dist 375.85 MB, Round 11 reduction 439.73 MB.
  - `npm.cmd run smoke:dist-preview` passes: menu 1239ms, character select 740ms, loadout select 1709ms, run staging 1712ms, combat 2113ms, screenshot delta 0.2534, run-staging-to-combat delta 0.3535, 0 console errors.
  - `npm.cmd run audit:demo-package` passes: 375.85 MB / 1681 files / 14 npm package license fields.
  - `npm.cmd run smoke:public-flow-dev` passes: no-query menu flow reaches combat and writes `output/web-game-public-demo-round18/`.
- Visual/text artifacts inspected:
  - `output/dist-preview-round18/dist-preview-main-menu.png`;
  - `output/dist-preview-round18/dist-preview-character-select.png`;
  - `output/dist-preview-round18/dist-preview-loadout-select.png`;
  - `output/dist-preview-round18/dist-preview-run-staging.png`;
  - `output/dist-preview-round18/dist-preview-combat.png`;
  - `output/web-game-public-demo-round18/shot-0.png`;
  - `output/web-game-public-demo-round18/state-0.json`;
  - `output/web-game-public-demo-round18/actions.json`;
  - `output/demo-package-round18/demo-package-manifest.json`.
- Text-state confirmation from `actions.json`:
  - `mode: "combat"`;
  - `background: "karstRiverbank"`;
  - active route choices count: 3;
  - public-flow selected weapon in this smoke: `bell`;
  - blocked fragment scan found none for `Route objective`, `Timed chance`, `Iron Trade Chain`, `Reward:`, `Risk:`, `cost:`, `Manual upgrade`, `Disruptor pincer`, `Inside circle`, or `collapse in`;
  - public text-state encoding issues: none;
  - screenshot stats: `nonDarkRatio: 0.3247`, `maxChannelRange: 253`.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - if another size cut is needed, the next hotspot remains enemy animation sheets (`dist/assets/characters/enemies` about 218.25 MB);
  - keep using `npm.cmd run smoke:public-flow-dev` alongside `npm.cmd run smoke:dist-preview` so both dev text state and built dist public flow stay covered.

2026-05-11 Round 19 enemy art footprint prep completion

- Continued with the suggested size-reduction prep slice for `dist/assets/characters/enemies`, without deleting assets and without changing gameplay/resource loading.
- Rolled Round 19 report paths through release build, release footprint, dist-preview, demo-package readiness, and dev public-flow smoke outputs:
  - `output/release-build-round19/release-build-assets.json`;
  - `output/release-footprint-round19/release-footprint.json` and `.md`;
  - `output/dist-preview-round19/dist-preview-round19.json` plus five screenshots;
  - `output/demo-package-round19/demo-package-manifest.json` and `.md`;
  - `output/web-game-public-demo-round19/actions.json`, `shot-0.png`, and `state-0.json`.
- Enhanced `scripts/audit-release-footprint-round12.ts` enemy art reporting:
  - total enemy art: 218.25 MB / 815 files;
  - flat runtime root: 36.06 MB / 725 files;
  - nested packs: `attack-sheets` 63.28 MB, `run-sheets` 61.16 MB, `sheets` 58.15 MB;
  - action groups: `attackSheet` 63.28 MB, `runSheet` 61.16 MB, `directionSheet` 58.15 MB, flat `run` 16.09 MB, flat `attack` 15.51 MB, `idle` 4.36 MB;
  - largest real kinds now start with `emei_renegade` 8.15 MB, `wudang_outcast` 7.87 MB, and `beggar_gang_rogue` 7.83 MB.
- Fixed the audit parser so packed enemy sheets map back to real enemy kinds:
  - `enemy_<kind>_attack_sheet.png` -> `<kind>` / `attackSheet`;
  - `enemy_<kind>_run_sheet.png` -> `<kind>` / `runSheet`;
  - `enemy_<kind>_directions_sheet.png` -> `<kind>` / `directionSheet`.
- Installation note:
  - `npm.cmd ci` and `npm.cmd install` both hung on this machine while rebuilding `node_modules` and left an incomplete dependency tree.
  - Restored validation ability from the local npm `_cacache` tarballs, then ran `npm.cmd rebuild --ignore-scripts` to regenerate `.bin` links.
  - `npm.cmd ls --depth=0` now resolves the project’s direct dependencies; it still lists a couple of harmless extraneous optional support packages from the manual cache restore.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 92 files / 729 tests.
  - `npm.cmd run build` passes; release copier copied 1676 files / 373.4 MB and final `dist` is 375.85 MB. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3168 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes with `dist` 375.85 MB and enemy art 218.25 MB.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round19` passes: menu 1222ms, character select 732ms, loadout select 1729ms, run staging 1734ms, combat 2097ms, screenshot delta 0.252, run-staging-to-combat delta 0.3516, production debug hooks hidden, and 0 console errors.
  - `npm.cmd run audit:demo-package` passes: 375.85 MB / 1681 files / 14 npm package license fields.
  - `npm.cmd run smoke:public-flow-dev` passes and now writes `output/web-game-public-demo-round19/`.
- Visual/text artifacts inspected:
  - `output/dist-preview-round19/dist-preview-main-menu.png`;
  - `output/dist-preview-round19/dist-preview-character-select.png`;
  - `output/dist-preview-round19/dist-preview-loadout-select.png`;
  - `output/dist-preview-round19/dist-preview-run-staging.png`;
  - `output/dist-preview-round19/dist-preview-combat.png`;
  - `output/web-game-public-demo-round19/shot-0.png`;
  - `output/web-game-public-demo-round19/state-0.json`;
  - `output/web-game-public-demo-round19/actions.json`.
- Text-state confirmation from `actions.json`:
  - `mode: "combat"`;
  - `background: "karstRiverbank"`;
  - active route choices count: 3;
  - public-flow selected weapon in this smoke: `bell`;
  - blocked fragment scan found none for `Route objective`, `Timed chance`, `Iron Trade Chain`, `Reward:`, `Risk:`, `cost:`, `Manual upgrade`, `Disruptor pincer`, `Inside circle`, or `collapse in`;
  - public text-state encoding issues: none;
  - screenshot stats: `nonDarkRatio: 0.3254`, `maxChannelRange: 253`.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - if the next goal is package size, evaluate an enemy animation optional/lazy pack starting with `attack-sheets`, `run-sheets`, and `sheets`;
  - keep both `smoke:dist-preview` and `smoke:public-flow-dev` in the release gate.

2026-05-11 Round 20 enemy master-sheet optional pack completion

- Continued with the package-size recommendation from Round 19 and turned the measured enemy nested master-sheet directories into an optional pack. This did not delete or move user IMAGE2/source/staging assets and did not change gameplay resource-loading paths.
- Release packaging changes:
  - `scripts/copy-release-assets.mjs` now excludes `public/assets/characters/enemies/attack-sheets`, `run-sheets`, and `sheets` from the default `dist/`;
  - flat runtime enemy frames remain shipped at paths like `enemy_<kind>_<direction>.png`, `enemy_<kind>_run_<direction>.png`, and `enemy_<kind>_attack_<direction>.png`;
  - release report output moved to `output/release-build-round20/release-build-assets.json`;
  - the report now records enemy optional-pack directories, optional-pack size, excluded size, and release policy.
- Release-footprint audit changes:
  - `scripts/audit-release-footprint-round12.ts` now writes `output/release-footprint-round20/`;
  - the audit fails if `dist/assets/characters/enemies/attack-sheets`, `run-sheets`, or `sheets` leak back into the default release;
  - Round 20 footprint reports `dist` 193.29 MB / 1591 files and enemy art 35.69 MB / 725 files.
- Release/report outputs:
  - `output/release-build-round20/release-build-assets.json`;
  - `output/release-footprint-round20/release-footprint.json` and `.md`;
  - `output/dist-preview-round20/dist-preview-round20.json` plus five screenshots;
  - `output/demo-package-round20/demo-package-manifest.json` and `.md`;
  - `output/web-game-public-demo-round20/actions.json`, `shot-0.png`, and `state-0.json`.
- Size result:
  - previous Round 19 / Round 16 `dist`: 375.85 MB / 1681 files;
  - Round 20 `dist`: 193.29 MB / 1591 files;
  - release copier copied 1586 files / 190.84 MB;
  - enemy art in `dist` fell from 218.25 MB to 35.69 MB;
  - excluded enemy master-sheet directories total about 182.56 MB: `attack-sheets` 63.27 MB, `run-sheets` 61.16 MB, `sheets` 58.13 MB.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - focused tests pass: `npm.cmd test -- src\game\__tests__\demoPackageReadiness.test.ts src\assets\__tests__\enemyArt.test.ts` -> 2 files / 6 tests.
  - full `npm.cmd test` passes: 92 files / 729 tests.
  - `npm.cmd run build` passes; final `dist` is 193.29 MB. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3168 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes with Round 11 reduction 622.29 MB and no enemy nested packs in `dist`.
  - direct filesystem checks confirm `dist\assets\characters\enemies\attack-sheets`, `run-sheets`, and `sheets` are absent.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round20` passes after setting `PLAYWRIGHT_PACKAGE_JSON` to the local fallback package path: menu 1252ms, character select 748ms, loadout select 1838ms, run staging 1751ms, combat 2149ms, screenshot delta 0.252, run-staging-to-combat delta 0.3516, production debug hooks hidden, and 0 console errors.
  - `npm.cmd run audit:demo-package` passes: 193.29 MB / 1591 files / 14 npm package license fields.
  - `npm.cmd run smoke:public-flow-dev` passes: no-query menu flow reaches combat and writes `output/web-game-public-demo-round20/`.
- Visual/text artifacts inspected:
  - `output/dist-preview-round20/dist-preview-combat.png`;
  - `output/web-game-public-demo-round20/shot-0.png`;
  - `output/dist-preview-round20/dist-preview-round20.json`;
  - `output/web-game-public-demo-round20/actions.json`;
  - `output/web-game-public-demo-round20/state-0.json`;
  - `output/demo-package-round20/demo-package-manifest.json`.
- Text-state confirmation:
  - `mode: "combat"`;
  - `background: "karstRiverbank"`;
  - active route choices count: 3;
  - public-flow selected weapon in this smoke: `bell`;
  - blocked fragment scan found none for `Route objective`, `Timed chance`, `Iron Trade Chain`, `Reward:`, `Risk:`, `cost:`, `Manual upgrade`, `Disruptor pincer`, `Inside circle`, or `collapse in`;
  - public text-state encoding issues: none;
  - Node UTF-8 parsing confirmed readable Chinese fields such as `初更`, `薄暮`, and `出招清场`; the mojibake seen through raw PowerShell `Get-Content` is terminal/code-page rendering, not invalid JSON.
  - screenshot stats: `nonDarkRatio: 0.3231`, `maxChannelRange: 253`.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - if more size work is needed, the next optional-pack candidates are now flat runtime enemy `run` and `attack` frames, but those affect gameplay-facing art and should only be evaluated with a lazy-loading plan;
  - keep both `smoke:dist-preview` and `smoke:public-flow-dev` in the release gate.

2026-05-11 Round 21 enemy runtime lazy-load audit completion

- Continued from Round 20 with a planning-only audit for the remaining flat enemy runtime animation art. This round did not remove flat `run` / `attack` frames from `dist`, did not change gameplay loading, and did not touch user IMAGE2/source/staging assets.
- Release/report rollover:
  - `scripts/copy-release-assets.mjs` now writes `output/release-build-round21/release-build-assets.json`;
  - `scripts/audit-release-footprint-round12.ts` now writes `output/release-footprint-round21/release-footprint.json` and `.md`;
  - dist-preview, demo-package, and dev public-flow smoke outputs now write Round 21 paths;
  - demo package readiness labels now identify the handoff as the Round 21 enemy runtime lazy-load audit package.
- Added `enemyArt.runtimeLazyLoadFeasibility` to the release footprint report:
  - status: `planning-only`;
  - candidate actions: `run`, `attack`;
  - candidate total: 31.60 MB / 480 files;
  - estimated future `dist` if moved later: 161.69 MB;
  - idle baseline kept in default `dist`: 4.36 MB / 240 files;
  - current loading model records that BootScene preloads idle enemy frames, while `loadEnemyAnimatedArt` queues run/attack sheets at route preview, route start, Nightlord start, and spawn time.
- The report explicitly blocks moving flat run/attack frames out of `dist` until:
  - an enemy animated-art optional-pack or remote base URL manifest exists;
  - `loadEnemyAnimatedArt` can degrade to idle art for missing optional run/attack sheets without hard load errors;
  - a smoke can simulate the optional pack missing and still reach playable combat;
  - only then should the release copier exclude flat run/attack sheets.
- Release footprint result:
  - `dist`: 193.29 MB / 1591 files;
  - copied release files: 1586 / 190.84 MB;
  - enemy art in `dist`: 35.69 MB / 725 files;
  - enemy nested packs remain absent from `dist`;
  - optional candidates now report only flat `run` 16.09 MB / 240 files and `attack` 15.51 MB / 240 files.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - focused tests pass: `npm.cmd test -- src\game\__tests__\demoPackageReadiness.test.ts src\assets\__tests__\enemyArt.test.ts` -> 2 files / 6 tests.
  - full `npm.cmd test` passes: 92 files / 729 tests.
  - `npm.cmd run build` passes; release copier copied 1586 files / 190.84 MB and final `dist` is 193.29 MB. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3168 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes with Round 11 reduction 622.29 MB and lazy-load candidates at 31.60 MB / 480 files.
  - direct filesystem checks confirm `dist\assets\characters\enemies\attack-sheets`, `run-sheets`, and `sheets` remain absent.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round21` passes after setting `PLAYWRIGHT_PACKAGE_JSON` to the local fallback package path: menu 1228ms, character select 735ms, loadout select 1693ms, run staging 1713ms, combat 2160ms, screenshot delta 0.253, run-staging-to-combat delta 0.3537, production debug hooks hidden, and 0 console errors.
  - `npm.cmd run audit:demo-package` passes: 193.29 MB / 1591 files / 14 npm package license fields.
  - `npm.cmd run smoke:public-flow-dev` passes: no-query menu flow reaches combat and writes `output/web-game-public-demo-round21/`.
- Visual/text artifacts inspected:
  - `output/dist-preview-round21/dist-preview-combat.png`;
  - `output/web-game-public-demo-round21/shot-0.png`;
  - `output/dist-preview-round21/dist-preview-round21.json`;
  - `output/web-game-public-demo-round21/actions.json`;
  - `output/web-game-public-demo-round21/state-0.json`;
  - `output/demo-package-round21/demo-package-manifest.json`;
  - `output/release-footprint-round21/release-footprint.json`.
- Text-state confirmation:
  - `mode: "combat"`;
  - `background: "karstRiverbank"`;
  - active route choices count: 3;
  - public-flow selected weapon in this smoke: `bell`;
  - blocked fragment scan found none for `Route objective`, `Timed chance`, `Iron Trade Chain`, `Reward:`, `Risk:`, `cost:`, `Manual upgrade`, `Disruptor pincer`, `Inside circle`, or `collapse in`;
  - public text-state encoding issues: none;
  - Node UTF-8 parsing confirmed readable Chinese fields such as `初更`, `薄暮`, and `出招清场`;
  - demo package handoff copy also parses as readable UTF-8 Chinese through `tsx`; raw PowerShell `Get-Content` may still display mojibake because of terminal/code-page rendering;
  - screenshot stats: `nonDarkRatio: 0.3255`, `maxChannelRange: 253`.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - the next package-size implementation step should be an optional enemy animated-art manifest plus idle fallback path, followed by a missing-pack smoke, before removing flat `run` / `attack` files from default `dist`;
  - keep both `smoke:dist-preview` and `smoke:public-flow-dev` in the release gate.

2026-05-11 Round 22 enemy animated-art manifest fallback completion

- Continued from Round 21 with the first implementation step toward moving flat enemy `run` / `attack` frames into an optional pack later. This round did not remove those frames from `dist`, did not delete or move user IMAGE2/source/staging assets, and kept gameplay-facing art stable.
- Loader/runtime changes:
  - added runtime flags for `?enemyAnimatedPack=missing` and `?simulateEnemyAnimatedPack=off|missing|none`;
  - added `public/assets/characters/enemies/enemy_animated_manifest.json`;
  - BootScene now preloads/configures that manifest before creating enemy animations;
  - `EnemyArt.loadEnemyAnimatedArt` resolves `run` / `attack` URLs through the manifest base URL;
  - simulated missing-pack mode skips animated `run` / `attack` loads and falls back to idle enemy art without hard load errors;
  - `render_game_to_text()` now exposes `enemyAnimatedArt` runtime state.
- Release/report rollover:
  - `scripts/copy-release-assets.mjs` now writes `output/release-build-round22/release-build-assets.json`;
  - `scripts/audit-release-footprint-round12.ts` now writes `output/release-footprint-round22/release-footprint.json` and `.md`;
  - dist-preview, demo-package, normal dev public-flow, and enemy animated fallback smoke outputs now write Round 22 paths;
  - `npm.cmd run smoke:enemy-animated-fallback` now runs the no-query public flow with `?enemyAnimatedPack=missing` and expects idle fallback behavior.
- Release footprint result:
  - `dist`: 193.29 MB / 1592 files;
  - copied release files: 1587 / 190.84 MB;
  - enemy art in `dist`: 35.69 MB / 726 files, including the animated-art manifest;
  - runtime lazy-load feasibility status is now `fallback-ready`;
  - flat `run` + `attack` are still shipped as planning candidates: 31.60 MB / 480 files;
  - estimated future `dist` remains 161.69 MB if those candidates are moved later after optional-pack packaging and built-dist smokes.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - focused tests pass: `npm.cmd test -- src\game\__tests__\runtimeFlags.test.ts src\assets\__tests__\enemyArt.test.ts src\game\__tests__\demoPackageReadiness.test.ts` -> 3 files / 11 tests.
  - full `npm.cmd test` passes: 92 files / 731 tests.
  - `npm.cmd run build` passes; release copier copied 1587 files / 190.84 MB and final `dist` is 193.29 MB / 1592 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3169 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes with `fallback-ready` enemy runtime lazy-load feasibility.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round22` passes: menu 1219ms, character select 736ms, loadout select 1801ms, run staging 1744ms, combat 2107ms, run-staging-to-combat delta 0.3537, production debug hooks hidden, and 0 console errors.
  - `npm.cmd run audit:demo-package` passes: 193.29 MB / 1592 files / 14 npm package license fields.
  - `npm.cmd run smoke:public-flow-dev` passes and writes `output/web-game-public-demo-round22/`.
  - `npm.cmd run smoke:enemy-animated-fallback` passes and writes `output/web-game-enemy-animated-fallback-round22/`.
- Visual/text artifacts inspected:
  - `output/dist-preview-round22/dist-preview-combat.png`;
  - `output/web-game-public-demo-round22/shot-0.png`;
  - `output/web-game-enemy-animated-fallback-round22/shot-0.png`;
  - `output/web-game-public-demo-round22/state-0.json`;
  - `output/web-game-enemy-animated-fallback-round22/state-0.json`;
  - `output/web-game-public-demo-round22/actions.json`;
  - `output/web-game-enemy-animated-fallback-round22/actions.json`;
  - `output/release-footprint-round22/release-footprint.json`.
- Text-state confirmation:
  - normal dev flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, selected weapon `bell`, `enemyAnimatedArt.mode: "default"`, 144 queued loads, and 144 created animations;
  - missing-pack fallback flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, selected weapon `bell`, `enemyAnimatedArt.mode: "missing"`, 144 skipped loads, skipped-by-action `run: 72` / `attack: 72`, 0 queued loads, and 0 created animations;
  - both dev smokes report no Round 14 blocked fragments, no public text-state encoding issues, and 0 console errors;
  - screenshot stats: normal `nonDarkRatio: 0.3253`, fallback `nonDarkRatio: 0.3257`, both `maxChannelRange: 253`.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - next size step: emit a separate optional enemy animated-art pack artifact, rewrite the dist manifest to point to that pack or mark it unavailable, add built-dist smoke coverage for both pack-missing fallback and pack-available animation loading, and only then exclude flat `run` / `attack` sheets from default `dist`;
  - keep `smoke:dist-preview`, `smoke:public-flow-dev`, and `smoke:enemy-animated-fallback` in the release gate.

2026-05-11 Round 23 enemy animated-art optional pack split completion

- Completed the next package-size step from Round 22: flat enemy `run` / `attack` runtime sheets are now excluded from default `dist` and emitted as a separate optional pack. User IMAGE2/source/staging assets were not deleted or moved.
- Release packaging changes:
  - `scripts/copy-release-assets.mjs` now writes `output/release-build-round23/release-build-assets.json`;
  - default `dist/assets/characters/enemies` keeps idle/static enemy art plus a fallback-only `enemy_animated_manifest.json`;
  - default dist manifest points at `/enemy-animated-pack/assets/characters/enemies/`, sets `available: false`, and keeps `fallbackToIdle: true`;
  - `output/enemy-animated-art-pack-round23` contains 480 run/attack spritesheets plus an available companion `enemy_animated_manifest.json`.
- Verification/smoke changes:
  - added `scripts/smoke-dist-enemy-animated-pack-round23.mjs`;
  - added `npm.cmd run smoke:dist-enemy-animated-missing`;
  - added `npm.cmd run smoke:dist-enemy-animated-available`;
  - `scripts/audit-release-footprint-round12.ts` now writes `output/release-footprint-round23/` and fails if flat enemy run/attack files leak back into default `dist`;
  - `scripts/audit-demo-package-round11.ts` now writes `output/demo-package-round23/` and requires the new built-dist optional-pack smoke reports.
- Release footprint result:
  - default `dist`: 161.73 MB / 1112 files;
  - copied release files: 1107 / 159.28 MB;
  - default enemy art: 4.14 MB / 246 files;
  - default enemy run/attack files: 0 / 0;
  - optional enemy animated pack: 31.56 MB / 481 files;
  - optional pack contents: 240 `run` PNGs, 240 `attack` PNGs, and 1 available manifest;
  - release-footprint lazy-load status: `optional-pack-split`.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - focused tests pass: `npm.cmd test -- src\game\__tests__\demoPackageReadiness.test.ts src\assets\__tests__\enemyArt.test.ts src\game\__tests__\runtimeFlags.test.ts` -> 3 files / 11 tests.
  - full `npm.cmd test` passes: 92 files / 731 tests.
  - `npm.cmd run build` passes; final `dist` is 161.73 MB / 1112 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3169 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes with 0 flat run/attack files in default `dist`.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round23` passes: menu 1272ms, character select 745ms, loadout select 1863ms, run staging 1710ms, combat 2042ms, run-staging-to-combat delta 0.3546, production debug hooks hidden, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-missing` passes: 0 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-available` passes: 144 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
  - `npm.cmd run smoke:public-flow-dev` passes and writes `output/web-game-public-demo-round23/`.
  - `npm.cmd run smoke:enemy-animated-fallback` passes and writes `output/web-game-enemy-animated-fallback-round23/`.
  - `npm.cmd run audit:demo-package` passes: 161.73 MB / 1112 files / 14 npm package license fields.
- Visual/text artifacts inspected:
  - `output/dist-preview-round23/dist-preview-combat.png`;
  - `output/dist-enemy-animated-missing-round23/dist-enemy-animated-combat.png`;
  - `output/dist-enemy-animated-available-round23/dist-enemy-animated-combat.png`;
  - `output/web-game-public-demo-round23/shot-0.png`;
  - `output/web-game-enemy-animated-fallback-round23/shot-0.png`;
  - `output/web-game-public-demo-round23/state-0.json`;
  - `output/web-game-enemy-animated-fallback-round23/state-0.json`;
  - `output/release-footprint-round23/release-footprint.json`;
  - `output/demo-package-round23/demo-package-manifest.json`.
- Text-state confirmation:
  - normal dev flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, selected weapon `bell`, `enemyAnimatedArt.mode: "default"`, 144 queued loads, and 144 created animations;
  - dev missing-pack fallback flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, selected weapon `bell`, `enemyAnimatedArt.mode: "missing"`, 144 skipped loads, skipped-by-action `run: 72` / `attack: 72`, 0 queued loads, and 0 created animations;
  - built-dist missing-pack smoke confirms no optional-pack run/attack resources are requested;
  - built-dist available-pack smoke confirms the optional pack restores run/attack resource loading through 144 successful optional-pack PNG responses.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - if more size work is needed, the next large default-dist roots are backgrounds at 63.96 MB, characters at 45.10 MB, and VFX at 35.82 MB; any further split should get the same missing/available built-dist smoke treatment;
  - keep `smoke:dist-preview`, `smoke:dist-enemy-animated-missing`, `smoke:dist-enemy-animated-available`, `smoke:public-flow-dev`, and `smoke:enemy-animated-fallback` in the release gate.

2026-05-11 Round 24 beta background-time optional pack completion

- Completed the next package-size step from Round 23: non-public background time-of-day WebP directories are now excluded from default `dist` and emitted as a separate optional pack. User IMAGE2/source/staging assets were not deleted or moved.
- Release packaging changes:
  - `scripts/copy-release-assets.mjs` now writes `output/release-build-round24/release-build-assets.json`;
  - default `dist/assets/backgrounds/time` keeps only seven beta background ids: `ancientTombCavern`, `cloudMonastery`, `desertBorderPass`, `karstRiverbank`, `poisonMiasmaSwamp`, `rainyCanalTown`, and `snowMoonLake`;
  - `output/background-time-optional-pack-round24` contains the other 20 time directories / 80 WebP files plus `background-time-optional-pack-manifest.json`;
  - Round 23 enemy animated-art optional pack behavior remains intact under `output/enemy-animated-art-pack-round24`;
  - demo package readiness labels now identify the handoff as the Round 24 beta background-time subset package.
- Verification/smoke changes:
  - `scripts/audit-release-footprint-round12.ts` now writes `output/release-footprint-round24/` and fails if unexpected background time directories leak into default `dist`, required beta time directories are missing, or the background optional pack manifest is absent;
  - dist-preview, demo-package, normal dev public-flow, dev fallback, and built-dist enemy optional-pack smokes all write Round 24 output paths.
- Release footprint result:
  - default `dist`: 133 MB / 1032 files;
  - copied release files: 1027 / 130.55 MB;
  - background art in default `dist`: 35.23 MB / 37 files;
  - default background time dirs: 7 dirs / 29 files / 12.83 MB;
  - background optional pack: 20 dirs / 80 files / 28.74 MB;
  - enemy animated optional pack: 31.56 MB / 481 files;
  - Round 11 reduction: 682.58 MB.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - focused tests pass: `npm.cmd test -- src\game\__tests__\demoPackageReadiness.test.ts src\assets\__tests__\enemyArt.test.ts src\game\__tests__\runtimeFlags.test.ts` -> 3 files / 11 tests.
  - full `npm.cmd test` passes: 92 files / 731 tests.
  - `npm.cmd run build` passes; final `dist` is 133 MB / 1032 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3169 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes with 0 missing/unexpected background time directories in default `dist`.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round24` passes: menu 1216ms, character select 742ms, loadout select 1677ms, run staging 1701ms, combat 1991ms, run-staging-to-combat delta 0.3518, production debug hooks hidden, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-missing` passes: 0 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-available` passes: 128 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
  - `npm.cmd run smoke:public-flow-dev` passes and writes `output/web-game-public-demo-round24/`.
  - `npm.cmd run smoke:enemy-animated-fallback` passes and writes `output/web-game-enemy-animated-fallback-round24/`.
  - `npm.cmd run audit:demo-package` passes: 133 MB / 1032 files / 14 npm package license fields.
- Visual/text artifacts inspected:
  - `output/dist-preview-round24/dist-preview-combat.png`;
  - `output/dist-enemy-animated-missing-round24/dist-enemy-animated-combat.png`;
  - `output/dist-enemy-animated-available-round24/dist-enemy-animated-combat.png`;
  - `output/web-game-public-demo-round24/shot-0.png`;
  - `output/web-game-enemy-animated-fallback-round24/shot-0.png`;
  - `output/web-game-public-demo-round24/state-0.json`;
  - `output/web-game-enemy-animated-fallback-round24/state-0.json`;
  - `output/release-footprint-round24/release-footprint.json`;
  - `output/demo-package-round24/demo-package-manifest.json`.
- Text-state confirmation:
  - normal dev flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"`, 112 queued loads, and 112 created animations;
  - dev missing-pack fallback flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "missing"`, 112 skipped loads, skipped-by-action `run: 56` / `attack: 56`, 0 queued loads, and 0 created animations;
  - built-dist missing-pack smoke confirms no optional-pack run/attack resources are requested;
  - built-dist available-pack smoke confirms the optional pack restores run/attack resource loading through 128 successful optional-pack PNG responses;
  - screenshot stats: dist-preview combat `nonDarkRatio: 0.5215`, built missing-pack combat `0.5195`, built available-pack combat `0.5228`, dev public-flow `0.3253`, dev fallback `0.3229`; all screenshots are 1280x720 with `maxChannelRange: 253`.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - the next package-size hotspots are now `dist/assets/characters/player` at 40.97 MB, `dist/assets/vfx` at 35.82 MB, and `dist/assets/backgrounds/reserve` at 19.43 MB; any further split should get the same built-dist missing/available smoke coverage;
  - keep `smoke:dist-preview`, `smoke:dist-enemy-animated-missing`, `smoke:dist-enemy-animated-available`, `smoke:public-flow-dev`, and `smoke:enemy-animated-fallback` in the release gate.

2026-05-11 Round 25 lightweight background-noon optional pack completion

- Completed the next package-size step from Round 24: legacy noon PNG backgrounds are now excluded from default `dist` and emitted as a separate optional pack. User IMAGE2/source/staging assets were not deleted or moved.
- Runtime/background loading changes:
  - `getArenaBackgroundTimeFrame(..., "noon")` now aliases the matching lightweight `dawn.webp` URL and texture key;
  - startup background preload now resolves to the dawn WebP only, while `dusk`, `night`, and `deepNight` still load as deferred time-of-day frames;
  - `Arena` now falls back to dawn art if a requested time-of-day texture is not loaded, instead of depending on the old noon PNG.
- Release packaging changes:
  - `scripts/copy-release-assets.mjs` now writes `output/release-build-round25/release-build-assets.json`;
  - default `dist/assets/backgrounds` contains only `time/` assets for the seven beta backgrounds plus the time manifest;
  - `dist/assets/backgrounds/reserve` and the top-level `wuxia-bamboo-arena-bg.png` are no longer copied to default `dist`;
  - `output/background-noon-optional-pack-round25` contains 27 legacy PNG backgrounds plus the reserve manifest;
  - Round 24 background time optional pack behavior remains intact under `output/background-time-optional-pack-round25`;
  - Round 23 enemy animated-art optional pack behavior remains intact under `output/enemy-animated-art-pack-round25`.
- Verification/smoke changes:
  - `scripts/audit-release-footprint-round12.ts` now writes `output/release-footprint-round25/` and fails if root background PNGs or reserve PNGs leak into default `dist`;
  - dist-preview, demo-package, normal dev public-flow, dev fallback, and built-dist enemy optional-pack smokes all write Round 25 output paths;
  - demo package readiness labels now identify the handoff as the Round 25 lightweight background-noon package.
- Release footprint result:
  - default `dist`: 110.6 MB / 1024 files;
  - copied release files: 1019 / 108.15 MB;
  - background art in default `dist`: 12.83 MB / 29 files;
  - default root background PNG files: 0;
  - default reserve background files: 0;
  - background time optional pack: 20 dirs / 80 files / 28.74 MB;
  - background noon optional pack: 27 PNGs / 28 files / 80.21 MB;
  - enemy animated optional pack: 31.56 MB / 481 files;
  - Round 11 reduction: 704.98 MB.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - focused tests pass: `npm.cmd test -- src\assets\__tests__\backgroundArt.test.ts src\game\__tests__\demoPackageReadiness.test.ts src\assets\__tests__\enemyArt.test.ts src\game\__tests__\runtimeFlags.test.ts` -> 4 files / 17 tests.
  - full `npm.cmd test` passes: 92 files / 731 tests.
  - `npm.cmd run build` passes; final `dist` is 110.6 MB / 1024 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3169 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes with 0 root/reserve PNG files in default `dist`.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round25` passes: menu 1189ms, character select 742ms, loadout select 1790ms, run staging 1694ms, combat 1989ms, run-staging-to-combat delta 0.3535, production debug hooks hidden, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-missing` passes: 0 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-available` passes: 128 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
  - `npm.cmd run smoke:public-flow-dev` passes and writes `output/web-game-public-demo-round25/`.
  - `npm.cmd run smoke:enemy-animated-fallback` passes and writes `output/web-game-enemy-animated-fallback-round25/`.
  - `npm.cmd run audit:demo-package` passes: 110.6 MB / 1024 files / 14 npm package license fields.
- Visual/text artifacts inspected:
  - `output/dist-preview-round25/dist-preview-combat.png`;
  - `output/dist-enemy-animated-missing-round25/dist-enemy-animated-combat.png`;
  - `output/dist-enemy-animated-available-round25/dist-enemy-animated-combat.png`;
  - `output/web-game-public-demo-round25/shot-0.png`;
  - `output/web-game-enemy-animated-fallback-round25/shot-0.png`;
  - `output/web-game-public-demo-round25/state-0.json`;
  - `output/web-game-enemy-animated-fallback-round25/state-0.json`;
  - `output/release-footprint-round25/release-footprint.json`;
  - `output/demo-package-round25/demo-package-manifest.json`.
- Text-state confirmation:
  - normal dev flow reaches `mode: "combat"`, `background: "karstRiverbank"`, `timeOfDay: "noon"`, active route choices count 3, weapon `bell`, `enemyAnimatedArt.profile: "round25-dev-in-public-enemy-animated-art"`, 80 queued loads, and 80 created animations;
  - dev missing-pack fallback flow reaches `mode: "combat"`, `background: "karstRiverbank"`, `timeOfDay: "noon"`, active route choices count 3, weapon `bell`, `enemyAnimatedArt.mode: "missing"`, 80 skipped loads, skipped-by-action `run: 40` / `attack: 40`, 0 queued loads, and 0 created animations;
  - built-dist missing-pack smoke confirms no optional-pack run/attack resources are requested;
  - built-dist available-pack smoke confirms the optional pack restores run/attack resource loading through 128 successful optional-pack PNG responses;
  - screenshot stats: dist-preview combat `nonDarkRatio: 0.5231`, built missing-pack combat `0.5242`, built available-pack combat `0.5230`, dev public-flow `0.3254`, dev fallback `0.3255`; all screenshots are 1280x720 with `maxChannelRange: 253`.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - the next package-size hotspots are now `dist/assets/characters/player` at 40.97 MB and `dist/assets/vfx` at 35.82 MB; player art needs a role-selection availability plan before splitting, while VFX needs a per-skill/boss missing-asset fallback plan;
  - keep `smoke:dist-preview`, `smoke:dist-enemy-animated-missing`, `smoke:dist-enemy-animated-available`, `smoke:public-flow-dev`, and `smoke:enemy-animated-fallback` in the release gate.

2026-05-11 Round 26 player-art footprint planning completion

- Completed the next package-size step from Round 25 as an audit-only planning round. No player art files were moved, deleted, or removed from gameplay loading.
- Release footprint changes:
  - `scripts/audit-release-footprint-round12.ts` now writes `output/release-footprint-round26/`.
  - The report now includes `playerArt` with total player art size, category breakdown, variant/action/direction breakdown, starting weapon pair breakdown, largest files, and a `roleSelectionLazyLoadFeasibility` block.
  - Player art is explicitly marked `planning-only`, because character select needs all previews, selected role startup needs base action/direction sheets, and starting weapon integrated sheets are gameplay-facing before combat.
- Round 26 report/output rollover:
  - `scripts/copy-release-assets.mjs` now writes `output/release-build-round26/release-build-assets.json`.
  - Enemy animated optional pack output writes `output/enemy-animated-art-pack-round26`.
  - Background optional packs write `output/background-time-optional-pack-round26` and `output/background-noon-optional-pack-round26`.
  - Dist preview, demo package, normal dev public-flow, dev fallback, and built-dist enemy optional-pack smokes write Round 26 output directories.
  - Demo package readiness labels now identify the handoff as the Round 26 player-art footprint planning package.
- Release footprint result:
  - default `dist`: 110.6 MB / 1024 files;
  - copied release files: 1019 / 108.15 MB;
  - player art in default `dist`: 40.97 MB / 487 files;
  - player-art planning candidate: 40.1 MB / 474 spritesheet files;
  - player manifests/previews kept in default dist: 0.82 MB / 13 files;
  - background default art: 12.83 MB / 29 files;
  - background time optional pack: 28.74 MB / 80 files;
  - background noon optional pack: 80.21 MB / 28 files;
  - enemy animated optional pack: 31.56 MB / 481 files;
  - Round 11 reduction: 704.98 MB.
- Environment note:
  - `npm.cmd ci` was attempted twice and hung in this Windows environment, including a retry with `--no-audit --progress=false --fund=false`.
  - The hung npm processes were stopped.
  - The partial dependency damage was repaired from npm cache/tarballs for `sharp`, `phaser`, Rollup's Windows native package, and the missing `node_modules/.bin` command shims.
  - After repair, all validation below ran through the normal `npm.cmd run ...` / `npm.cmd test` commands.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - focused tests pass: `npm.cmd test -- src\assets\__tests__\backgroundArt.test.ts src\assets\__tests__\enemyArt.test.ts src\assets\__tests__\playerArt.test.ts src\game\__tests__\demoPackageReadiness.test.ts src\game\__tests__\runtimeFlags.test.ts` -> 5 files / 28 tests.
  - full `npm.cmd test` passes: 92 files / 731 tests.
  - `npm.cmd run build` passes; final `dist` is 110.6 MB / 1024 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3169 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes with player-art `planning-only` status and 0 failures.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round26` passes: menu 1220ms, character select 746ms, loadout select 1771ms, run staging 1714ms, combat 1981ms, run-staging-to-combat delta 0.3538, production debug hooks hidden, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-missing` passes: 0 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-available` passes: 144 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
  - `npm.cmd run smoke:public-flow-dev` passes and writes `output/web-game-public-demo-round26/`.
  - `npm.cmd run smoke:enemy-animated-fallback` passes and writes `output/web-game-enemy-animated-fallback-round26/`.
  - `npm.cmd run audit:demo-package` passes: 110.6 MB / 1024 files / 14 npm package license fields.
- Visual/text artifacts inspected:
  - `output/dist-preview-round26/dist-preview-combat.png`;
  - `output/web-game-public-demo-round26/shot-0.png`;
  - `output/web-game-enemy-animated-fallback-round26/shot-0.png`;
  - `output/web-game-public-demo-round26/state-0.json`;
  - `output/web-game-enemy-animated-fallback-round26/state-0.json`;
  - `output/release-footprint-round26/release-footprint.json`;
  - `output/demo-package-round26/demo-package-manifest.json`.
- Text-state confirmation:
  - normal dev flow reaches `mode: "combat"`, `background: "karstRiverbank"`, `timeOfDay: "noon"`, active route choices count 3, weapon `bell`, `enemyAnimatedArt.profile: "round26-dev-in-public-enemy-animated-art"`, 128 queued loads, and 128 created animations;
  - dev missing-pack fallback flow reaches `mode: "combat"`, `background: "karstRiverbank"`, `timeOfDay: "noon"`, active route choices count 3, weapon `bell`, `enemyAnimatedArt.mode: "missing"`, 144 skipped loads, skipped-by-action `run: 72` / `attack: 72`, 0 queued loads, and 0 created animations;
  - built-dist missing-pack smoke confirms no optional-pack run/attack resources are requested;
  - built-dist available-pack smoke confirms the optional pack restores run/attack resource loading through 144 successful optional-pack PNG responses.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - do not split player art until a selected-role optional-pack manifest/base URL, missing-pack fallback, and selected-role missing/available smokes exist;
  - if continuing size work before player-art infrastructure, evaluate `dist/assets/vfx` at about 35.82 MB with the same fallback-first approach;
  - keep `smoke:dist-preview`, `smoke:dist-enemy-animated-missing`, `smoke:dist-enemy-animated-available`, `smoke:public-flow-dev`, and `smoke:enemy-animated-fallback` in the release gate.

2026-05-12 Round 27 player-art optional pack fallback completion

- Completed the next package-size step from Round 26: selected-role player gameplay spritesheets are now behind a runtime optional-pack manifest with procedural fallback. User IMAGE2/source/staging assets were not deleted or moved.
- Runtime/player art changes:
  - added `public/assets/characters/player/player_art_runtime_manifest.json`;
  - `BootScene` now loads the player runtime manifest, resolves selected-role base sheets and starting weapon integrated sheets through manifest base URLs, and skips them when the pack is unavailable;
  - `GameScene` uses the same runtime state for lazy weapon-variant loads after weapon changes;
  - `render_game_to_text()` now exposes `playerArt` counters for mode, base URL, weapon variant base URL, skipped loads, queued loads, and created animations;
  - dev smoke supports `playerArtPack=missing` / `--player-art-pack-missing`.
- Release packaging changes:
  - `scripts/copy-release-assets.mjs` now writes `output/release-build-round27/release-build-assets.json`;
  - default `dist/assets/characters/player` keeps only role previews, six player manifests, the public starting-weapon manifest subset, and fallback-only `player_art_runtime_manifest.json`;
  - `output/player-art-pack-round27` contains 288 base role spritesheets, 192 public starting-weapon integrated spritesheets, an available runtime manifest overlay, and `player-art-pack-manifest.json`;
  - enemy animated, background time, and background noon optional packs roll to Round 27 output directories.
- Verification/smoke changes:
  - added `npm.cmd run smoke:dist-player-art-missing`;
  - added `npm.cmd run smoke:dist-player-art-available`;
  - hardened the player-art dist smoke after visual inspection caught an early false pass on the loadout screen; it now clicks through loadout/relic into combat, checks staging-to-combat screenshot delta, and verifies optional/default gameplay PNG request counts;
  - `scripts/audit-release-footprint-round12.ts` now fails if player gameplay spritesheets leak into default `dist` or if `output/player-art-pack-round27` is missing/invalid;
  - `scripts/audit-demo-package-round11.ts` and `DemoPackageReadiness` include the new player-art missing/available smoke reports.
- Release footprint result:
  - default `dist`: 70.44 MB / 551 files;
  - copied release files: 546 / 67.98 MB;
  - player art in default `dist`: 0.8 MB / 14 files, all manifests/previews;
  - default-dist player gameplay spritesheet leaks: 0;
  - player-art optional pack: 40.86 MB / 481 asset files;
  - background default art: 12.83 MB / 29 files;
  - background time optional pack: 28.74 MB / 80 files;
  - background noon optional pack: 80.21 MB / 28 files;
  - enemy animated optional pack: 31.56 MB / 481 files;
  - Round 11 reduction: 745.14 MB.
- Final validation:
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - focused tests pass: `npm.cmd test -- src\assets\__tests__\playerArt.test.ts src\game\__tests__\runtimeFlags.test.ts src\game\__tests__\demoPackageReadiness.test.ts src\assets\__tests__\enemyArt.test.ts` -> 4 files / 24 tests.
  - full `npm.cmd test` passes: 92 files / 733 tests.
  - `npm.cmd run build` passes; final `dist` is 70.44 MB / 551 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3171 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes with player-art `optional-pack-split` and 0 default gameplay player spritesheet leaks.
  - `npm.cmd run smoke:dist-preview -- --output-dir output\dist-preview-round27` passes: menu 1284ms, character select 741ms, loadout select 1639ms, run staging 1735ms, combat 2010ms, screenshot delta 0.2521, production debug hooks hidden, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-missing` passes: 0 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-available` passes: 112 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
  - `npm.cmd run smoke:dist-player-art-missing` passes for default+female: 0 optional-pack PNG responses, 0 default gameplay PNG responses, and staging-to-combat screenshot deltas above 0.30.
  - `npm.cmd run smoke:dist-player-art-available` passes for default+female: 128 optional-pack PNG responses, 0 default gameplay PNG responses, and staging-to-combat screenshot deltas above 0.30.
  - `npm.cmd run smoke:public-flow-dev` passes and writes `output/web-game-public-demo-round27/`.
  - `npm.cmd run smoke:enemy-animated-fallback` passes and writes `output/web-game-enemy-animated-fallback-round27/`.
  - `npm.cmd run smoke:player-art-fallback` passes and writes `output/web-game-player-art-fallback-round27/`.
  - `npm.cmd run audit:demo-package` passes: 70.44 MB / 551 files / 14 npm package license fields.
- Visual/text artifacts inspected:
  - `output/dist-preview-round27/dist-preview-combat.png`;
  - `output/dist-player-art-missing-round27/dist-player-art-missing-default.png`;
  - `output/dist-player-art-available-round27/dist-player-art-available-female.png`;
  - `output/web-game-public-demo-round27/shot-0.png`;
  - `output/web-game-player-art-fallback-round27/shot-0.png`;
  - `output/web-game-public-demo-round27/state-0.json`;
  - `output/web-game-enemy-animated-fallback-round27/state-0.json`;
  - `output/web-game-player-art-fallback-round27/state-0.json`;
  - `output/release-footprint-round27/release-footprint.json`;
  - `output/demo-package-round27/demo-package-manifest.json`.
- Text-state confirmation:
  - normal dev flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, weapon `bell`, `playerArt.mode: "default"`, 48 queued/created base player animations, 64 queued/created weapon-variant animations, and 128 queued/created enemy animated loads;
  - dev enemy fallback reaches `enemyAnimatedArt.mode: "missing"`, 112 skipped loads (`run`: 56, `attack`: 56), 0 queued loads, and playable combat;
  - dev player-art fallback reaches `playerArt.mode: "missing"`, 48 skipped base loads, 80 skipped weapon-variant loads, 0 queued player-art loads, 48 procedural base animations, and playable combat;
  - built-dist player-art missing smoke confirms no optional-pack player PNGs and no default gameplay player PNGs are requested;
  - built-dist player-art available smoke confirms optional-pack player gameplay loading through 128 successful optional-pack PNG responses.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - the next package-size hotspot is now `dist/assets/vfx` at about 35.82 MB; treat it like enemy/player art with a manifest, missing fallback, and built-dist missing/available smokes before excluding files;
  - keep `smoke:dist-preview`, enemy missing/available, player-art missing/available, `smoke:public-flow-dev`, `smoke:enemy-animated-fallback`, and `smoke:player-art-fallback` in the release gate.

2026-05-12 Round 28 VFX optional pack readiness completion

- Completed the next package-size step from Round 27 as a VFX audit/readiness round. No VFX files were removed from default `dist`, and no user IMAGE2/source/staging assets were deleted or moved.
- VFX footprint audit changes:
  - `scripts/audit-release-footprint-round12.ts` now writes `output/release-footprint-round28/`.
  - The report now includes `vfxArt` with VFX total size, category breakdown, loading model breakdown, action/source breakdown, largest files, and `optionalPackReadiness`.
  - VFX is explicitly marked `planning-only`, because direct `/assets/vfx` loading still exists in `copy-release-assets.mjs`, `VFXManager.startDeferredCombatArtLoad()`, `DeferredCombatTaskSpritesheets`, and BootScene `AllTaskImages`.
  - The audit records required gates before VFX exclusion: `vfx_runtime_manifest.json`, manifest-based URL resolution, missing-pack skip/fallback counters in `render_game_to_text()`, optional pack output, and built-dist VFX missing/available smokes.
- Round 28 report/output rollover:
  - `scripts/copy-release-assets.mjs` now writes `output/release-build-round28/release-build-assets.json`.
  - Enemy animated optional pack output writes `output/enemy-animated-art-pack-round28`.
  - Player-art optional pack output writes `output/player-art-pack-round28`.
  - Background optional packs write `output/background-time-optional-pack-round28` and `output/background-noon-optional-pack-round28`.
  - Dist preview, demo package, normal dev public-flow, dev fallback, built-dist enemy optional-pack smokes, and built-dist player-art optional-pack smokes write Round 28 output directories.
  - Demo package readiness labels now identify the handoff as the Round 28 VFX optional-pack readiness package.
- Release footprint result:
  - default `dist`: 70.44 MB / 551 files;
  - copied release files: 546 / 67.98 MB;
  - VFX in default `dist`: 35.82 MB / 55 files;
  - VFX optional-pack planning candidate: 35.80 MB / 55 files;
  - deferred VFX spritesheet candidates: 34.49 MB / 39 files;
  - deferred task spritesheet candidates: 0.05 MB / 3 files;
  - startup task image candidates: 1.26 MB / 13 files;
  - estimated future dist if VFX candidates move after runtime fallback work: 34.64 MB;
  - player art in default `dist`: 0.8 MB / 14 files, all manifests/previews;
  - player-art optional pack: 40.86 MB / 481 asset files;
  - enemy animated optional pack: 31.56 MB / 481 files;
  - background time optional pack: 28.74 MB / 80 files;
  - background noon optional pack: 80.21 MB / 28 files;
  - Round 11 reduction: 745.14 MB.
- Final validation:
  - `node --check` passes for modified `.mjs` smoke/copy scripts.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - focused tests pass: `npm.cmd test -- src/game/__tests__/demoPackageReadiness.test.ts src/assets/__tests__/enemyArt.test.ts src/assets/__tests__/playerArt.test.ts src/game/__tests__/runtimeFlags.test.ts` -> 4 files / 24 tests.
  - full `npm.cmd test` passes: 92 files / 733 tests.
  - `npm.cmd run build` passes; final `dist` is 70.44 MB / 551 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3171 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes with VFX `planning-only` status and 0 failures.
  - `npm.cmd run smoke:dist-preview` passes: menu 1213ms, character select 737ms, loadout select 1659ms, run staging 1723ms, combat 2006ms, run-staging-to-combat delta 0.3546, production debug hooks hidden, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-missing` passes: 0 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-available` passes: 112 optional-pack PNG responses, 0 default run/attack responses, 0 failed relevant responses, and 0 console errors.
  - `npm.cmd run smoke:dist-player-art-missing` passes for default+female: 0 optional-pack PNG responses, 0 default gameplay PNG responses, and staging-to-combat screenshot deltas above 0.30.
  - `npm.cmd run smoke:dist-player-art-available` passes for default+female: 128 optional-pack PNG responses, 0 default gameplay PNG responses, and staging-to-combat screenshot deltas above 0.30.
  - `npm.cmd run smoke:public-flow-dev` passes and writes `output/web-game-public-demo-round28/`.
  - `npm.cmd run smoke:enemy-animated-fallback` passes and writes `output/web-game-enemy-animated-fallback-round28/`.
  - `npm.cmd run smoke:player-art-fallback` passes and writes `output/web-game-player-art-fallback-round28/`.
  - `npm.cmd run audit:demo-package` passes: 70.44 MB / 551 files / 14 npm package license fields.
- Visual/text artifacts inspected:
  - `output/dist-preview-round28/dist-preview-combat.png`;
  - `output/dist-player-art-missing-round28/dist-player-art-missing-default.png`;
  - `output/dist-player-art-available-round28/dist-player-art-available-female.png`;
  - `output/web-game-public-demo-round28/shot-0.png`;
  - `output/web-game-enemy-animated-fallback-round28/shot-0.png`;
  - `output/web-game-player-art-fallback-round28/shot-0.png`;
  - `output/web-game-public-demo-round28/state-0.json`;
  - `output/web-game-enemy-animated-fallback-round28/state-0.json`;
  - `output/web-game-player-art-fallback-round28/state-0.json`;
  - `output/release-footprint-round28/release-footprint.json`;
  - `output/demo-package-round28/demo-package-manifest.json`.
- Text-state confirmation:
  - normal dev flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, weapon `bell`, `enemyAnimatedArt.profile: "round28-dev-in-public-enemy-animated-art"`, 128 queued/created enemy animated loads, `playerArt.profile: "round28-dev-in-public-player-art"`, 48 queued/created base player animations, and 64 queued/created weapon-variant animations;
  - dev enemy fallback reaches `enemyAnimatedArt.mode: "missing"`, 96 skipped loads, skipped-by-action `run: 48` / `attack: 48`, 0 queued loads, and playable combat;
  - dev player-art fallback reaches `playerArt.mode: "missing"`, 48 skipped base loads, 80 skipped weapon-variant loads, 0 queued player-art loads, 48 procedural base animations, and playable combat;
  - built-dist player-art missing smoke confirms no optional-pack player PNGs and no default gameplay player PNGs are requested;
  - built-dist player-art available smoke confirms optional-pack player gameplay loading through 128 successful optional-pack PNG responses.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - next size work should implement the VFX manifest/fallback split, not remove `/assets/vfx` directly;
  - keep `smoke:dist-preview`, enemy missing/available, player-art missing/available, `smoke:public-flow-dev`, `smoke:enemy-animated-fallback`, and `smoke:player-art-fallback` in the release gate, then add VFX missing/available smokes before VFX exclusion.

2026-05-12 Round 29 VFX optional pack fallback completion

- Completed the next package-size step from Round 28: VFX PNGs are now behind a runtime optional-pack manifest with primitive fallback. No user IMAGE2/source/staging assets were deleted or moved.
- Runtime/VFX changes:
  - added `public/assets/vfx/vfx_runtime_manifest.json`;
  - added `src/assets/VfxArt.ts` helpers and `getVfxArtPackMode()` runtime flag support;
  - `BootScene` now loads/configures the VFX runtime manifest and skips startup VFX task images when the pack is unavailable;
  - `VFXManager` resolves deferred VFX spritesheet URLs and task spritesheet URLs through the manifest, and skips missing-pack loads instead of hard-failing;
  - hidden weapon, gu, heal, and related image-based VFX paths now tolerate missing images by staying on primitive fallback effects;
  - `render_game_to_text()` now exposes `vfxArt` counters for profile, mode, base URL, queued loads, skipped loads, created animations, and skipped keys.
- Release packaging changes:
  - `scripts/copy-release-assets.mjs` now writes `output/release-build-round29/release-build-assets.json`;
  - default `dist/assets/vfx` keeps only fallback `vfx_runtime_manifest.json`;
  - `output/vfx-art-pack-round29` contains 55 VFX PNGs plus an available runtime manifest overlay and `vfx-art-pack-manifest.json`;
  - enemy animated, player-art, background time, and background noon optional packs roll to Round 29 output directories.
- Verification/smoke changes:
  - added `npm.cmd run smoke:dist-vfx-missing`;
  - added `npm.cmd run smoke:dist-vfx-available`;
  - added `npm.cmd run smoke:vfx-fallback`;
  - `scripts/audit-release-footprint-round12.ts` now fails if default `dist` leaks VFX PNGs or if `output/vfx-art-pack-round29` is missing/invalid;
  - `scripts/audit-demo-package-round11.ts` and `DemoPackageReadiness` include the new VFX missing/available smoke reports.
- Release footprint result:
  - default `dist`: 34.63 MB / 497 files;
  - copied release files: 492 / 32.17 MB;
  - default `dist/assets/vfx`: fallback manifest only, 0 VFX PNG leaks;
  - VFX optional pack: 35.82 MB / 56 files, including 55 PNGs and the available manifest overlay;
  - VFX optional-pack categories: skill spritesheets 30 files / 24.70 MB, enemy attack spritesheets 8 files / 9.22 MB, ultimate images 11 files / 1.21 MB, core slash spritesheet 1 file / 0.57 MB, combat cue spritesheets/images 5 files / 0.10 MB;
  - player art in default `dist`: 0.8 MB / 14 files, all manifests/previews;
  - player-art optional pack: 40.86 MB / 481 asset files;
  - enemy animated optional pack: 31.56 MB / 481 files;
  - background time optional pack: 28.74 MB / 80 files;
  - background noon optional pack: 80.21 MB / 28 files;
  - Round 11 reduction: 780.95 MB.
- Final validation:
  - `node --check` passes for modified `.mjs` smoke/copy scripts.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - focused tests pass: `npm.cmd test -- src/assets/__tests__/vfxArt.test.ts src/game/__tests__/runtimeFlags.test.ts src/game/__tests__/demoPackageReadiness.test.ts src/assets/__tests__/enemyArt.test.ts src/assets/__tests__/playerArt.test.ts` -> 5 files / 29 tests.
  - full `npm.cmd test` passes: 92 files / 735 tests.
  - `npm.cmd run build` passes; final `dist` is 34.63 MB / 497 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3172 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes with VFX `optional-pack-split` and 0 default VFX PNG leaks.
  - `npm.cmd run smoke:dist-preview` passes: menu 1229ms, combat 1983ms, screenshot delta 0.2522, production debug hooks hidden, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-missing` passes: 0 optional-pack PNG responses and playable combat.
  - `npm.cmd run smoke:dist-enemy-animated-available` passes: 96 optional-pack PNG responses and playable combat.
  - `npm.cmd run smoke:dist-player-art-missing` passes for default+female: 0 optional-pack PNG responses and 0 default gameplay PNG responses.
  - `npm.cmd run smoke:dist-player-art-available` passes for default+female: 128 optional-pack PNG responses and 0 default gameplay PNG responses.
  - `npm.cmd run smoke:dist-vfx-missing` passes: 0 optional-pack PNG responses and playable combat.
  - `npm.cmd run smoke:dist-vfx-available` passes: 55 optional-pack PNG responses and playable combat.
  - `npm.cmd run smoke:public-flow-dev`, `npm.cmd run smoke:enemy-animated-fallback`, `npm.cmd run smoke:player-art-fallback`, and `npm.cmd run smoke:vfx-fallback` pass.
  - `npm.cmd run audit:demo-package` passes: 34.63 MB / 497 files / 14 npm package license fields.
- Visual/text artifacts inspected:
  - `output/dist-preview-round29/dist-preview-combat.png`;
  - `output/dist-vfx-missing-round29/dist-vfx-combat.png`;
  - `output/dist-vfx-available-round29/dist-vfx-combat.png`;
  - `output/web-game-public-demo-round29/shot-0.png`;
  - `output/web-game-enemy-animated-fallback-round29/shot-0.png`;
  - `output/web-game-player-art-fallback-round29/shot-0.png`;
  - `output/web-game-vfx-fallback-round29/shot-0.png`;
  - `output/web-game-public-demo-round29/state-0.json`;
  - `output/web-game-enemy-animated-fallback-round29/state-0.json`;
  - `output/web-game-player-art-fallback-round29/state-0.json`;
  - `output/web-game-vfx-fallback-round29/state-0.json`;
  - `output/release-footprint-round29/release-footprint.json`;
  - `output/demo-package-round29/demo-package-manifest.json`.
- Text-state confirmation:
  - normal dev flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"` with 112 queued loads, `playerArt.mode: "default"` with 48 queued base loads, and `vfxArt.mode: "default"` with 39 queued VFX spritesheets plus 13 queued task images;
  - dev enemy fallback reaches `enemyAnimatedArt.mode: "missing"`, 144 skipped enemy animated loads, 0 queued loads, and playable combat;
  - dev player-art fallback reaches `playerArt.mode: "missing"`, 48 skipped base loads, 80 skipped weapon-variant loads, 0 queued player-art loads, and playable combat;
  - dev VFX fallback reaches `vfxArt.mode: "missing"`, 39 skipped VFX spritesheets, 3 skipped task spritesheets, 13 skipped task images, 0 queued VFX loads, and playable combat;
  - built-dist VFX missing smoke confirms no optional-pack VFX PNGs are requested;
  - built-dist VFX available smoke confirms optional-pack VFX loading through 55 successful optional-pack PNG responses.
- Documentation:
  - `NIGHTREIGN_CATCHUP_PLAN.md` now includes the Round 29 section, checked status items, outputs, validation, visual/text inspection, and Evolution Log entry.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - the next package-size hotspot is no longer in default `dist`; further size work should focus on optional-pack delivery UX, CDN/package layout, or whether any default background/player manifest assets can be reduced without weakening smoke coverage;
  - keep `smoke:dist-preview`, enemy missing/available, player-art missing/available, VFX missing/available, `smoke:public-flow-dev`, `smoke:enemy-animated-fallback`, `smoke:player-art-fallback`, and `smoke:vfx-fallback` in the release gate.

2026-05-12 Round 30 optional-pack delivery manifest completion

- Completed the next handoff step after Round 29: the demo package now has a structured optional-pack delivery list instead of only separate pack manifests. Runtime gameplay behavior was not changed, and no user IMAGE2/source/staging assets were deleted or moved.
- Readiness/demo package changes:
  - added `DemoPackageOptionalPackDelivery` and `DemoPackageOptionalPacks` to `src/game/DemoPackageReadiness.ts`;
  - readiness snapshots now include enemy animated, player art, VFX, background time, and background noon optional packs with output directories, mount base URLs, manifest overlays, missing-pack behavior, and smoke commands where applicable;
  - `scripts/audit-demo-package-round11.ts` now writes `optionalPacks` into `output/demo-package-round30/demo-package-manifest.json` and an "Optional Pack Delivery" section into the markdown manifest;
  - `validateDemoPackageReadinessSnapshot()` now requires tester-handoff optional packs to include output path, mount URL, missing-pack behavior, and missing/available smoke commands.
- Round 30 report/output rollover:
  - `scripts/copy-release-assets.mjs` now writes `output/release-build-round30/release-build-assets.json`;
  - release footprint writes `output/release-footprint-round30/`;
  - dist preview writes `output/dist-preview-round30/`;
  - demo package writes `output/demo-package-round30/`;
  - enemy, player, VFX, background time, and background noon optional packs write Round 30 output directories;
  - dev public-flow and fallback smokes write Round 30 output directories.
- Optional-pack delivery manifest result:
  - enemy animated art: `output/enemy-animated-art-pack-round30`, mounted at `/enemy-animated-pack/assets/characters/enemies/`, manifest overlay `output/enemy-animated-art-pack-round30/assets/characters/enemies/enemy_animated_manifest.json`, 31.56 MB / 481 files;
  - player art: `output/player-art-pack-round30`, mounted at `/player-art-pack/assets/characters/player/`, manifest overlay `output/player-art-pack-round30/assets/characters/player/player_art_runtime_manifest.json`, 40.86 MB / 481 files;
  - VFX art: `output/vfx-art-pack-round30`, mounted at `/vfx-pack/assets/vfx/`, manifest overlay `output/vfx-art-pack-round30/assets/vfx/vfx_runtime_manifest.json`, 35.82 MB / 56 files;
  - background time optional pack: `output/background-time-optional-pack-round30`, 28.74 MB / 80 files;
  - background noon optional pack: `output/background-noon-optional-pack-round30`, 80.21 MB / 28 files.
- Release footprint result:
  - default `dist`: 34.63 MB / 497 files;
  - copied release files: 492 / 32.17 MB;
  - Round 11 reduction: 780.95 MB;
  - default `dist` has 0 VFX PNG leaks and 0 player gameplay spritesheet leaks.
- Final validation:
  - `node --check` passes for modified `.mjs` smoke/copy scripts.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - focused tests pass: `npm.cmd test -- src\game\__tests__\demoPackageReadiness.test.ts src\game\__tests__\runtimeFlags.test.ts src\assets\__tests__\vfxArt.test.ts src\assets\__tests__\playerArt.test.ts src\assets\__tests__\enemyArt.test.ts` -> 5 files / 29 tests.
  - full `npm.cmd test` passes: 92 files / 735 tests.
  - `npm.cmd run build` passes; final `dist` is 34.63 MB / 497 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:release-readiness` passes.
  - `npm.cmd run audit:missing-assets` passes: 3172 runtime/manifest assets exist.
  - `npm.cmd run audit:release-footprint` passes with `dist` 34.63 MB and Round 11 reduction 780.95 MB.
  - `npm.cmd run smoke:dist-preview` passes: menu 1231ms, combat 2004ms, screenshot delta 0.2509, production debug hooks hidden, and 0 console errors.
  - `npm.cmd run smoke:dist-enemy-animated-missing` passes: 0 optional-pack PNG responses and playable combat.
  - `npm.cmd run smoke:dist-enemy-animated-available` passes: 160 optional-pack PNG responses and playable combat.
  - `npm.cmd run smoke:dist-player-art-missing` passes: 0 optional-pack PNG responses and 0 default runtime PNG responses.
  - `npm.cmd run smoke:dist-player-art-available` passes: 128 optional-pack PNG responses and 0 default runtime PNG responses.
  - `npm.cmd run smoke:dist-vfx-missing` passes: 0 optional-pack PNG responses and screenshot delta 0.2432.
  - `npm.cmd run smoke:dist-vfx-available` passes: 55 optional-pack PNG responses and screenshot delta 0.2439.
  - `npm.cmd run smoke:public-flow-dev`, `npm.cmd run smoke:enemy-animated-fallback`, `npm.cmd run smoke:player-art-fallback`, and `npm.cmd run smoke:vfx-fallback` pass.
  - `npm.cmd run audit:demo-package` passes: 34.63 MB / 497 files / 14 npm package license fields.
- Visual/text artifacts inspected:
  - `output/dist-preview-round30/dist-preview-combat.png`;
  - `output/dist-vfx-missing-round30/dist-vfx-combat.png`;
  - `output/dist-vfx-available-round30/dist-vfx-combat.png`;
  - `output/web-game-public-demo-round30/shot-0.png`;
  - `output/web-game-player-art-fallback-round30/shot-0.png`;
  - `output/web-game-vfx-fallback-round30/shot-0.png`;
  - `output/web-game-public-demo-round30/state-0.json`;
  - `output/web-game-enemy-animated-fallback-round30/state-0.json`;
  - `output/web-game-player-art-fallback-round30/state-0.json`;
  - `output/web-game-vfx-fallback-round30/state-0.json`;
  - `output/demo-package-round30/demo-package-manifest.json`.
- Text-state confirmation:
  - normal dev flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"` with 96 queued loads, `playerArt.mode: "default"` with 48 queued base loads, and `vfxArt.mode: "default"` with 39 queued VFX spritesheets plus 13 queued task images;
  - dev enemy fallback reaches `enemyAnimatedArt.mode: "missing"`, 144 skipped enemy animated loads, 0 queued loads, and playable combat;
  - dev player-art fallback reaches `playerArt.mode: "missing"`, 48 skipped base loads, 80 skipped weapon-variant loads, 0 queued player-art loads, and playable combat;
  - dev VFX fallback reaches `vfxArt.mode: "missing"`, 39 skipped VFX spritesheets, 3 skipped task spritesheets, 13 skipped task images, 0 queued VFX loads, and playable combat.
- Documentation:
  - `NIGHTREIGN_CATCHUP_PLAN.md` now includes the Round 30 section, checked status items, outputs, validation, visual/text inspection, and Evolution Log entry.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - next practical step is to add a lightweight external handoff README or zip/package assembly script that copies `dist/`, `demo-package-manifest.*`, and the selected optional packs into a single tester drop folder;
  - keep the full release gate with dist-preview, enemy/player/VFX missing/available smokes, dev public-flow, and dev fallback smokes.

2026-05-12 Round 31 tester drop assembly completion

- Completed the external handoff-folder step after Round 30. No runtime gameplay behavior changed, and no user IMAGE2/source/staging assets were deleted or moved.
- Packaging changes:
  - added `scripts/assemble-tester-drop-round31.mjs`;
  - added `npm.cmd run package:tester-drop`;
  - the assembly script reads `output/demo-package-round30/demo-package-manifest.json`, copies the fallback `dist/`, creates `output/tester-drop-round31/public-root`, overlays selected optional-pack manifests, and writes `output/tester-drop-round31/docs/TESTER_DROP_README.md`;
  - selected tester-handoff packs are enemy animated art, player art, and VFX art; background time/noon optional packs stay referenced in the demo manifest but are not copied into the default tester drop.
- Tester drop result:
  - fallback baseline: `output/tester-drop-round31/dist`, 34.63 MB / 497 files;
  - full tester root: `output/tester-drop-round31/public-root`, 142.86 MB / 1518 files;
  - enemy animated art copied from `output/enemy-animated-art-pack-round30`, 31.56 MB / 481 files, mounted at `/enemy-animated-pack/assets/characters/enemies/`;
  - player art copied from `output/player-art-pack-round30`, 40.86 MB / 481 files, mounted at `/player-art-pack/assets/characters/player/`;
  - VFX art copied from `output/vfx-art-pack-round30`, 35.82 MB / 56 files, mounted at `/vfx-pack/assets/vfx/`.
- Smoke/validation changes:
  - added `scripts/smoke-tester-drop-round31.mjs`;
  - added `npm.cmd run smoke:tester-drop`;
  - the smoke serves `output/tester-drop-round31/public-root`, clicks the no-query public menu flow into combat, writes menu/combat screenshots, checks selected optional-pack manifests, and confirms player/VFX optional-pack requests.
- Final validation:
  - `node --check scripts/assemble-tester-drop-round31.mjs` passes.
  - `node --check scripts/smoke-tester-drop-round31.mjs` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - focused tests pass: `npm.cmd test -- src\game\__tests__\demoPackageReadiness.test.ts src\game\__tests__\runtimeFlags.test.ts src\assets\__tests__\vfxArt.test.ts src\assets\__tests__\playerArt.test.ts src\assets\__tests__\enemyArt.test.ts` -> 5 files / 29 tests.
  - full `npm.cmd test` passes: 92 files / 735 tests.
  - `npm.cmd run build` passes; final `dist` remains 34.63 MB / 497 files. The accepted lightweight `cloudMonastery-dawn.webp` Vite warning remains.
  - `npm.cmd run audit:demo-package` passes: 34.63 MB / 497 files / 14 npm package license fields.
  - `npm.cmd run package:tester-drop` passes: fallback dist 34.63 MB, public-root 142.86 MB, 3 packs.
  - `npm.cmd run smoke:tester-drop` passes: enemy 0, player 80, VFX 33, screenshot delta 0.2532, and 0 console errors.
  - `npm.cmd run smoke:public-flow-dev -- --output-dir output\web-game-public-demo-round31` passes: mode combat, background karstRiverbank, route choices 3.
- Visual/text artifacts inspected:
  - `output/tester-drop-smoke-round31/tester-drop-main-menu.png`;
  - `output/tester-drop-smoke-round31/tester-drop-combat.png`;
  - `output/tester-drop-smoke-round31/tester-drop-smoke-round31.json`;
  - `output/web-game-public-demo-round31/shot-0.png`;
  - `output/web-game-public-demo-round31/state-0.json`;
  - `output/tester-drop-round31/tester-drop-manifest.json`;
  - `output/tester-drop-round31/docs/TESTER_DROP_README.md`.
- Text-state and smoke confirmation:
  - tester-drop smoke confirms selected-pack manifests are `available: true` for enemy animated art, player art, and VFX art;
  - tester-drop smoke requests 80 player-art optional-pack PNGs and 33 VFX optional-pack PNGs;
  - enemy optional-pack PNG count is 0 in this early route-choice flow because no enemies spawn yet, so the smoke verifies enemy availability via manifest overlay while the dedicated built-dist enemy available smoke remains the enemy PNG-request gate;
  - dev public-flow `render_game_to_text` reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"`, `playerArt.mode: "default"`, and `vfxArt.mode: "default"` with 0 console errors, 0 blocked Round 14 fragments, and 0 public text encoding issues.
- Documentation:
  - `NIGHTREIGN_CATCHUP_PLAN.md` now includes the Round 31 section, checked status items, outputs, validation, visual/text inspection, and Evolution Log entry.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - next practical step is to add a zip/checksum wrapper for `output/tester-drop-round31` if testers need a single archive instead of a folder;
  - keep `package:tester-drop`, `smoke:tester-drop`, dist-preview, enemy/player/VFX missing/available smokes, dev public-flow, and dev fallback smokes in the release gate.

2026-05-12 Round 32 tester drop archive/checksum completion

- Completed the single-archive handoff step after Round 31. No runtime gameplay behavior changed, and no user IMAGE2/source/staging assets were deleted or moved.
- Packaging changes:
  - added `scripts/archive-tester-drop-round32.mjs`;
  - added `npm.cmd run package:tester-drop-archive`;
  - the archive script wraps `output/tester-drop-round31` into one zip via Windows PowerShell `Compress-Archive`, computes SHA-256 in Node, writes a `.sha256` file, writes an archive manifest/README, and verifies the archive by extracting it to a temporary directory;
  - the script validates required extracted paths: fallback `dist/index.html`, full `public-root/index.html`, enemy/player/VFX manifest overlays, and `docs/TESTER_DROP_README.md`;
  - the temporary extraction directory is removed after verification.
- Archive result:
  - source drop: `output/tester-drop-round31`, 177.52 MB / 2019 files;
  - zip: `output/tester-drop-archive-round32/nightreign-tester-drop-round31.zip`, 166.5 MB;
  - checksum: `output/tester-drop-archive-round32/nightreign-tester-drop-round31.zip.sha256`;
  - SHA-256: `5decdbbad3cfdb6c3090f604b99a352b9bf67ad17da0503254af49c28e5072c3`;
  - manifest: `output/tester-drop-archive-round32/tester-drop-archive-manifest.json`;
  - README: `output/tester-drop-archive-round32/TESTER_DROP_ARCHIVE_README.md`;
  - extraction verification passes with 2019 extracted files and no failures.
- Final validation:
  - `node --check scripts/archive-tester-drop-round32.mjs` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 92 files / 735 tests.
  - `npm.cmd run audit:demo-package` passes: 34.63 MB / 497 files / 14 npm package license fields.
  - `npm.cmd run package:tester-drop` passes: fallback dist 34.63 MB, public-root 142.86 MB, 3 packs.
  - `npm.cmd run package:tester-drop-archive` passes: zip 166.5 MB, extraction verification pass, checksum written.
  - independent `Get-FileHash -Algorithm SHA256 output\tester-drop-archive-round32\nightreign-tester-drop-round31.zip` matches the manifest/checksum SHA-256.
  - `npm.cmd run smoke:tester-drop` passes: enemy 0, player 80, VFX 34, screenshot delta 0.2568, and 0 console errors.
  - `npm.cmd run smoke:public-flow-dev -- --output-dir output\web-game-public-demo-round32` passes: mode combat, background karstRiverbank, route choices 3.
  - `npm.cmd run build` was not rerun in Round 32 because this round only adds archive/checksum tooling and does not change runtime or release-copy code; the archive source was regenerated from the current 34.63 MB tester drop.
- Visual/text artifacts inspected:
  - `output/tester-drop-smoke-round31/tester-drop-main-menu.png`;
  - `output/tester-drop-smoke-round31/tester-drop-combat.png`;
  - `output/tester-drop-smoke-round31/tester-drop-smoke-round31.json`;
  - `output/web-game-public-demo-round32/shot-0.png`;
  - `output/web-game-public-demo-round32/state-0.json`;
  - `output/tester-drop-archive-round32/tester-drop-archive-manifest.json`;
  - `output/tester-drop-archive-round32/TESTER_DROP_ARCHIVE_README.md`.
- Text-state and smoke confirmation:
  - tester-drop smoke confirms selected-pack manifests are `available: true` for enemy animated art, player art, and VFX art;
  - tester-drop smoke requests 80 player-art optional-pack PNGs and 34 VFX optional-pack PNGs;
  - enemy optional-pack PNG count is still 0 in this early route-choice flow because no enemies spawn yet, so the smoke verifies enemy availability via manifest overlay while the dedicated built-dist enemy available smoke remains the enemy PNG-request gate;
  - dev public-flow `render_game_to_text` reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"`, `playerArt.mode: "default"`, and `vfxArt.mode: "default"` with 0 console errors, 0 blocked Round 14 fragments, and 0 public text encoding issues.
- Documentation:
  - `NIGHTREIGN_CATCHUP_PLAN.md` now includes the Round 32 section, checked status items, outputs, validation, visual/text inspection, and Evolution Log entry.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - if the next step stays in release operations, add a small `audit:tester-drop-archive` or release-gate aggregate command that runs package, archive, checksum, smoke, and demo-package audit together;
  - if the next step moves back to product polish, prioritize tester-facing text mojibake cleanup without changing combat/resource loading.

2026-05-12 Round 33 tester drop release-gate command completion

- Completed the release-gate aggregation step after Round 32. No runtime gameplay behavior changed, and no user IMAGE2/source/staging assets were deleted or moved.
- Release-gate changes:
  - added `scripts/release-gate-tester-drop-round33.mjs`;
  - added `npm.cmd run release:tester-drop`;
  - the gate runs script syntax checks, `package:tester-drop`, `package:tester-drop-archive`, `audit:demo-package`, `smoke:tester-drop`, and dev public-flow text-state smoke in one command;
  - the gate writes `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.json` and `.md`;
  - the gate records per-step durations, stdout/stderr tails, checksum verification, tester-drop summary, archive summary, tester-drop smoke summary, and dev `render_game_to_text` summary;
  - `.cmd` subprocesses are launched through the Windows-compatible shell path so `npm.cmd` works from the Node gate script.
- Gate result:
  - command: `npm.cmd run release:tester-drop`;
  - status: pass;
  - duration: 340.3s;
  - tester drop: fallback `dist` 34.63 MB / 497 files, `public-root` 142.86 MB / 1518 files, optional packs `enemyAnimated`, `playerArt`, and `vfxArt`;
  - archive: `output/tester-drop-archive-round32/nightreign-tester-drop-round31.zip`, 166.5 MB;
  - current gate-generated SHA-256: `5decdbbad3cfdb6c3090f604b99a352b9bf67ad17da0503254af49c28e5072c3`;
  - archive extraction verification: pass, 2019 extracted files;
  - checksum verification: archive manifest hash, computed archive hash, and `.sha256` file hash all match.
- Final validation:
  - `node --check scripts/release-gate-tester-drop-round33.mjs` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 92 files / 735 tests.
  - `npm.cmd run release:tester-drop` passes end-to-end.
  - independent `Get-FileHash -Algorithm SHA256 output\tester-drop-archive-round32\nightreign-tester-drop-round31.zip` matches the gate manifest/checksum SHA-256.
  - `npm.cmd run build` was not rerun in Round 33 because this round only adds release-gate orchestration and does not change runtime or release-copy code; the gate regenerated the tester drop from the current 34.63 MB `dist`.
- Visual/text artifacts inspected:
  - `output/tester-drop-smoke-round31/tester-drop-main-menu.png`;
  - `output/tester-drop-smoke-round31/tester-drop-combat.png`;
  - `output/web-game-public-demo-round33/shot-0.png`;
  - `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.json`;
  - `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.md`.
- Text-state and smoke confirmation:
  - tester-drop smoke reaches combat through the no-query public menu flow with screenshot delta 0.2573, 0 console errors, selected-pack manifests available, 80 player-art optional-pack PNGs, and 33 VFX optional-pack PNGs;
  - enemy optional-pack PNG count remains 0 in this early route-choice flow because no enemies spawn yet, so enemy availability is checked via manifest overlay while the dedicated built-dist enemy available smoke remains the enemy PNG-request gate;
  - dev public-flow `render_game_to_text` reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"`, `playerArt.mode: "default"`, and `vfxArt.mode: "default"` with 0 console errors, 0 blocked Round 14 fragments, and 0 public text encoding issues.
- Documentation:
  - `NIGHTREIGN_CATCHUP_PLAN.md` now includes the Round 33 section, checked status items, outputs, validation, visual/text inspection, and Evolution Log entry.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - next product-polish step should address tester-facing text mojibake in `render_game_to_text`/handoff surfaces without changing combat or resource loading;
  - keep `release:tester-drop` as the external handoff gate before sending the zip to testers.

2026-05-12 Round 34 Windows PowerShell text-state readability completion

- Completed the tester-facing text readability step after Round 33. Runtime gameplay, combat, and resource loading were not changed, and no user IMAGE2/source/staging assets were deleted or moved.
- Problem reproduced:
  - browser `render_game_to_text` and Node UTF-8 reads were already correct;
  - default Windows PowerShell `Get-Content output\web-game-public-demo-round33\state-0.json -Raw | ConvertFrom-Json` can misdecode no-BOM UTF-8 Chinese as local-code-page text, producing mojibake and parse failures;
  - `Get-Content -Encoding UTF8` works, confirming the canonical JSON content is correct.
- Smoke/reporting changes:
  - `scripts/smoke-public-flow-dev-round18.mjs` still writes canonical automation files `state-0.json` and `actions.json` unchanged;
  - it now also writes UTF-8 BOM sidecars `state-0.powershell.json` and `actions.powershell.json`;
  - it now writes `state-0.summary.txt`, a concise UTF-8 BOM summary of status, mode, background, stage, night tide, Nightlord, sect, weapon, art-pack modes, route choices, console errors, blocked fragments, and public text encoding issues;
  - `actions.json` records `windowsPowerShellStateFile`, `windowsPowerShellActionsFile`, and `readableSummaryFile`;
  - `scripts/release-gate-tester-drop-round33.mjs` now includes those sidecar paths in its `devTextState` summary.
- Round 34 direct smoke outputs:
  - `output/web-game-public-demo-round34/state-0.json`;
  - `output/web-game-public-demo-round34/state-0.powershell.json`;
  - `output/web-game-public-demo-round34/actions.json`;
  - `output/web-game-public-demo-round34/actions.powershell.json`;
  - `output/web-game-public-demo-round34/state-0.summary.txt`;
  - `output/web-game-public-demo-round34/shot-0.png`.
- Final validation:
  - `node --check scripts/smoke-public-flow-dev-round18.mjs` passes.
  - `node --check scripts/release-gate-tester-drop-round33.mjs` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 92 files / 735 tests.
  - `npm.cmd run smoke:public-flow-dev -- --output-dir output\web-game-public-demo-round34` passes: mode combat, background karstRiverbank, route choices 3.
  - default Windows PowerShell reads `output\web-game-public-demo-round34\state-0.powershell.json` correctly through `Get-Content -Raw | ConvertFrom-Json`, including stage `初更`, tide `薄暮`, sect `五毒蛊术`, instruction `走到路线灯标，选择下一场遭遇。`, and first route label.
  - default Windows PowerShell reads `output\web-game-public-demo-round34\state-0.summary.txt` with readable Chinese route choices.
  - `npm.cmd run release:tester-drop` passes end-to-end and records the new sidecar paths in `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.json`.
  - current gate-generated SHA-256: `5decdbbad3cfdb6c3090f604b99a352b9bf67ad17da0503254af49c28e5072c3`.
  - `npm.cmd run build` was not rerun in Round 34 because this round only changes smoke/reporting scripts and tester-facing text artifacts, not runtime gameplay or release-copy code.
- Visual/text artifacts inspected:
  - `output/web-game-public-demo-round34/shot-0.png`;
  - `output/web-game-public-demo-round34/state-0.summary.txt`;
  - `output/web-game-public-demo-round34/state-0.powershell.json`;
  - `output/web-game-public-demo-round34/actions.powershell.json`;
  - `output/tester-drop-smoke-round31/tester-drop-combat.png`;
  - `output/web-game-public-demo-round33/shot-0.png`;
  - `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.json`.
- Text-state and smoke confirmation:
  - canonical JSON remains no-BOM UTF-8 for automation;
  - PowerShell sidecars are BOM encoded for tester/human inspection;
  - Round 34 dev public-flow reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"`, `playerArt.mode: "default"`, and `vfxArt.mode: "default"` with 0 console errors, 0 blocked Round 14 fragments, and 0 public text encoding issues;
  - release gate tester-drop smoke still reaches combat with screenshot delta 0.2521, selected-pack manifests available, 80 player-art optional-pack PNGs, 33 VFX optional-pack PNGs, and 0 console errors.
- Documentation:
  - `NIGHTREIGN_CATCHUP_PLAN.md` now includes the Round 34 section, checked status items, outputs, validation, visual/text inspection, and Evolution Log entry.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - add the PowerShell-readable sidecar paths to tester handoff README/archive docs if the next step stays focused on external testing operations;
  - otherwise move to a focused gameplay/UI polish issue from tester feedback.

2026-05-12 Round 35 double-click Windows tester launcher completion

- Completed the external tester convenience-launcher step. Runtime gameplay, combat, and resource loading were not changed, and no user IMAGE2/source/staging assets were deleted or moved.
- Tester drop packaging changes:
  - `scripts/assemble-tester-drop-round31.mjs` now writes `output/tester-drop-round31/launch-game.cmd`;
  - it also writes `output/tester-drop-round31/launch-game.ps1`;
  - `launch-game.cmd` changes to the extracted tester-drop folder and invokes `launch-game.ps1` with `ExecutionPolicy Bypass`;
  - `launch-game.ps1` serves `public-root/` over local HTTP on `127.0.0.1`, chooses the first free port at or above 8080, opens the default browser automatically, and stops when the command window is closed;
  - `launch-game.ps1 -NoBrowser -Port <port>` exists for automated verification without opening a browser;
  - `tester-drop-manifest.json` now includes `layout.launcher`, `layout.launcherScript`, and `launcherPolicy`;
  - `docs/TESTER_DROP_README.md` now tells external testers to extract the zip, open `tester-drop-round31`, and double-click `launch-game.cmd`;
  - `scripts/archive-tester-drop-round32.mjs` now requires `launch-game.cmd` and `launch-game.ps1` during archive extraction verification;
  - `TESTER_DROP_ARCHIVE_README.md` now includes the same quick-start instructions.
- External tester quick start:
  - send `output/tester-drop-archive-round32/nightreign-tester-drop-round31.zip`;
  - tester extracts it;
  - tester opens the extracted `tester-drop-round31` folder;
  - tester double-clicks `launch-game.cmd`;
  - the browser opens automatically;
  - tester keeps the command window open while playing and closes it to stop the local server.
- Final validation:
  - `node --check scripts/assemble-tester-drop-round31.mjs` passes.
  - `node --check scripts/archive-tester-drop-round32.mjs` passes.
  - `node --check scripts/release-gate-tester-drop-round33.mjs` passes.
  - `npm.cmd run format:check` passes.
  - `npm.cmd run lint` passes.
  - `npm.cmd run typecheck` passes.
  - full `npm.cmd test` passes: 92 files / 735 tests.
  - `npm.cmd run release:tester-drop` passes end-to-end.
  - PowerShell `[scriptblock]::Create()` parses generated `output\tester-drop-round31\launch-game.ps1`.
  - headless launcher verification passes: `launch-game.ps1 -NoBrowser -Port 5401` serves `public-root/` and returns HTTP 200 for `/`.
  - archive verification requires and finds `launch-game.cmd`, `launch-game.ps1`, `dist/index.html`, `public-root/index.html`, enemy/player/VFX manifest overlays, and `docs/TESTER_DROP_README.md`.
  - current gate-generated zip: `output/tester-drop-archive-round32/nightreign-tester-drop-round31.zip`, 166.51 MB.
  - current gate-generated SHA-256: `5decdbbad3cfdb6c3090f604b99a352b9bf67ad17da0503254af49c28e5072c3`.
  - `npm.cmd run build` was not rerun in Round 35 because this round only changes tester-drop packaging/launcher scripts and docs, not runtime gameplay or release-copy code.
- Visual/text artifacts inspected:
  - `output/tester-drop-smoke-round31/tester-drop-combat.png`;
  - `output/web-game-public-demo-round33/shot-0.png`;
  - `output/tester-drop-round31/docs/TESTER_DROP_README.md`;
  - `output/tester-drop-archive-round32/TESTER_DROP_ARCHIVE_README.md`;
  - `output/release-gate-tester-drop-round33/release-gate-tester-drop-round33.json`.
- Text-state and smoke confirmation:
  - `smoke:tester-drop` still reaches combat through the no-query public menu flow with screenshot delta 0.2518, selected-pack manifests available, 80 player-art optional-pack PNGs, 34 VFX optional-pack PNGs, and 0 console errors;
  - dev public-flow text state still reaches `mode: "combat"`, `background: "karstRiverbank"`, active route choices count 3, `enemyAnimatedArt.mode: "default"`, `playerArt.mode: "default"`, and `vfxArt.mode: "default"` with 0 console errors, 0 blocked Round 14 fragments, and 0 public text encoding issues.
- Documentation:
  - `NIGHTREIGN_CATCHUP_PLAN.md` now includes the Round 35 section, checked status items, outputs, validation, visual/text inspection, tester quick-start instructions, and Evolution Log entry.
- Remaining suggestions:
  - replace `REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK` with the real intake link before wider public handoff;
  - send the zip plus SHA-256 to one or two trusted testers first and confirm Windows SmartScreen/PowerShell policy behavior on their machines;
  - after tester access is confirmed, move to focused gameplay/UI polish from tester feedback.
