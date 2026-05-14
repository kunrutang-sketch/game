# Night Reign Survival Roadmap

This roadmap turns the current single-player arena brawler into a large-map survival run that can later support
authoritative multiplayer, separated spawns, closing circles, shared bosses, and extraction-style pressure.

## Target Experience

- One match runs on a large shared map, not a screen-sized arena image.
- Each player starts from a different spawn region.
- The night circle shrinks over time and damages players outside the safe zone.
- Players route through points of interest, enemies, rewards, and bosses while being pushed together.
- Multiplayer is server-authoritative: the server owns positions, combat results, drops, AI, circle timing, and match end.

## Architecture Choice

Use a hybrid of:

- Tilemap large world for terrain, roads, collision, landmarks, and spawn regions.
- Regional streaming for future performance once the map grows beyond a single loaded scene.
- Authoritative Node/WebSocket or Colyseus server for multiplayer state.

Do not build the final game on a single stretched background image. Background art can remain as mood or landmark art,
but movement and collision must come from world data.

## Phase 1: Single-Player Large Map Survival Prototype

Goal: prove the game can leave the fixed arena model.

- [x] Write this roadmap.
- [x] Expand world and camera bounds beyond one screen.
- [x] Add procedural large-map ground/landmark visuals.
- [x] Add a pure safe-zone timeline module.
- [x] Render the shrinking safe-zone ring in world space.
- [x] Damage the player outside the safe zone during combat.
- [x] Show safe-zone state in HUD and debug text output.
- [x] Add tests for safe-zone math.

Definition of done:

- The player can roam a much larger world.
- The camera follows across the larger map.
- The safe zone shrinks over time.
- Circle damage can end a run.
- `npm test`, `npm run typecheck`, and `npm run build` pass.

## Phase 2: Tilemap Production Map

Goal: replace procedural ground with editable production map data.

- [x] Choose tile size, currently 64 px.
- [x] Add Tiled `.tmj` or JSON tilemap loader.
- [x] Define layers: ground, decals, obstacle collision, POI triggers, spawn regions.
- [x] Add collision from tilemap obstacle layer.
- [x] Add map metadata for named POIs and spawn regions.
- [x] Keep generated background art out of collision authority.

Definition of done:

- Designers can edit map layout without changing TypeScript.
- Collision matches the visible terrain.
- Player and enemies cannot pass through blocked regions.

## Phase 3: Survival Match Loop

Goal: move from wave arena fights to routeable survival pressure.

- [x] Spawn player from one of several map spawn regions.
- [x] Spawn route choices as world POI beacons instead of modal-only cards.
- [x] Spawn enemies dynamically around selected POIs and player route choices.
- [x] Show route beacon distance/direction in HUD.
- [x] Add map pings for safe zone, POIs, bosses, and reward nodes.
- [x] Add rewards and rest interactions as map encounters instead of modal-only flow.
- [x] Add final Nightlord objective triggered by circle stage or boss POI.
- [x] Add match summary based on survival time, bosses defeated, rewards, and extraction/clear.

Definition of done:

- A full run happens by moving through the map, not only by clearing fixed waves.
- The circle and POIs create routing decisions.

## Phase 4: Local Multiplayer Simulation

Goal: validate the gameplay shape before networking.

- [x] Add simulated allied/hostile player actors.
- [x] Spawn simulated players at separate spawn points.
- [x] Make AI players route toward POIs and safe zone.
- [x] Add POI ownership, rival-looted, ally-support, and contested local events.
- [x] Test encounter density, circle timing, and late-game convergence.
- [x] Add telemetry for average distance to next fight and circle pressure deaths.

Definition of done:

- A solo developer can test match pacing without a network server.

## Phase 5: Authoritative Multiplayer Server

Goal: establish the server-owned match model.

- [x] Add a server package or workspace app.
- [x] Define protocol messages: input, snapshots, player state, circle state, POI state, events, and reconciliation.
- [x] Add authoritative match clock, safe-zone timeline, spawn assignment, movement, circle damage, POI ownership, and telemetry.
- [x] Keep the first server slice transport-light so the client can later become prediction/rendering plus input submission.
- [x] Add server-side tick loop and reconciliation hooks.
- [x] Add a local WebSocket or Colyseus room adapter around the authoritative match core.
- [x] Add a Phaser debug multiplayer client that joins the local room and renders authoritative snapshots.
- [x] Add a thin `?netplay=1` mode that sends local input to the room, follows the predicted server player, and reports
      correction telemetry.
- [x] Add the first server-owned combat skeleton: enemy snapshots, enemy AI tick, attack requests, enemy/player damage,
      enemy death, and loot drop events.
- [x] Connect Phaser light/heavy combat input to server `attack` requests and render authoritative enemy/loot snapshots in
      `?netplay=1`.
- [x] Add authoritative loot pickup/claim messages with server validation for sequence, distance, availability, and team
      ownership.
- [x] Add richer client hit/drop/claim event presentation from authoritative server events.
- [x] Add server-owned inventory rewards to player snapshots after validated loot claims.
- [x] Add server-authoritative item use/reward application for healing, qi, buffs, and match summary inputs.
- [x] Move qi/skill attack costs, cooldowns, equipped-slot checks, and cast result events into the authoritative server.
- [x] Add the first server-owned skill special effects: mobility, active multi-hit ticks, control/interrupts, healing,
      speed buffs, and lifesteal.
- [x] Add authoritative PvP damage and team rules for weapon, qi, skill, and active skill tick damage.
- [x] Reconcile local netplay attack cooldown input from server-owned cooldown timings.
- [x] Add authoritative PvP control effects for player targets, including slow, immobilize, and temporary attack disable.
- [x] Add server-owned downed, revive, and spectator rules with validated same-team revive requests.
- [x] Add latency-facing attack request reconciliation: pending attack telemetry plus authoritative reject cooldowns.
- [x] Add a deterministic latency simulation harness for delayed/out-of-order input and attack messages.
- [x] Tune movement smoothing and dynamic correction thresholds under jitter using the latency harness.
- [x] Add remote-player interpolation buffers and jitter presets for stable non-local player rendering.
- [x] Extend remote interpolation to enemies and active skill effects, with snapshot cadence and jitter telemetry.
- [x] Add net quality indicator and adaptive interpolation delay from cadence, jitter, and buffer hit/miss stats.
- [x] Add reconnect/session resilience skeleton with reserved sessions, recovered welcome snapshots, and client backoff.

Definition of done:

- Two local clients can join one room and see the same player/circle state.
- The server can reject impossible movement and invalid damage.

## Phase 6: Networked Combat and AI

Goal: make combat trustworthy and playable online.

- [ ] Add input buffering and sequence numbers.
- [x] Add movement prediction and correction.
- [ ] Make attack requests server-resolved.
- [ ] Sync enemy AI targets and combat states from server.
- [ ] Add hit confirmation events for VFX/audio on clients.
- [x] Add latency testing harness.

Definition of done:

- Two clients can fight enemies together without divergent health or position state.

## Phase 7: Matchmaking, Rooms, and Persistence

Goal: turn the prototype into playable sessions.

- [x] Add room registry and dynamic room creation.
- [x] Add lobby room list/create/status API skeleton.
- [x] Add a thin `?netplay=1` lobby debug UI for room list, room creation, and click-to-join.
- [x] Add server-generated per-room match state summaries for seed, spawn pool, POIs, safe zone, Nightlord, calamity,
      and room lifecycle status.
- [x] Add a thin lobby ready/start flow so joined rooms stay `waiting` until ready players explicitly start the match.
- [x] Add a late-join policy so fresh sessions cannot enter running rooms, while reserved reconnect sessions can resume.
- [x] Add reconnect support.
- [x] Add per-match seed and server-generated map state.
- [x] Persist run rewards only after server validation.
- [x] Add anti-cheat checks around movement, cooldowns, damage, and reward grants.

Definition of done:

- A match can be started, completed, recorded, and recovered from brief disconnects.

## Phase 8: Performance and Shipping Hardening

Goal: make the large map and multiplayer stable.

- [ ] Region-load map art and actors around the camera.
- [x] Add interest management on the server.
- [x] Add lower-frequency distant actor lanes.
- [x] Add snapshot compression.
- [x] Add room metrics for tick time, snapshot/event bandwidth, and per-room broadcast volume.
- [x] Add automated soak tests for match rooms.
- [x] Add dropped-message and player-death-source metrics.
- [x] Add release/client-server protocol compatibility checks.

Definition of done:

- The game can run repeated multiplayer matches without memory leaks, severe desync, or unbounded bandwidth growth.

## Current Execution Focus

The immediate milestone is Phase 5 netplay combat iteration. The authoritative match core now owns spawn assignment,
match clock, player movement from input, safe-zone damage, POI ownership/contested state, enemy spawn snapshots, simple
enemy AI, server-resolved weapon/qi/skill attack requests, server-owned active skill effect ticks, player/enemy/PvP
damage, enemy/player death or down events, deterministic loot drop events, authoritative loot claim validation,
server-owned inventory rewards, server-applied item use, resources, timed buffs, skill cooldowns, snapshots, events,
telemetry, and reconciliation messages. A local WebSocket room registry lets browsers connect to `/rooms/:roomId` so
same-id clients share one authoritative room while different ids create isolated matches with separate seed/state. The
Phaser client has two hooks: `?multiplayer=1` for passive snapshot debug rendering, and `?netplay=1` for a thin playtest
mode where input, light/heavy attacks, qi bursts, skill hotkeys, nearby loot claims, item hotkeys, and nearby teammate
revive requests go to the room. The camera follows a predicted local server player that now smooths medium corrections,
uses dynamic jitter grace for pending inputs, and hard-snaps only on
large divergence. Non-local players, enemies, and active skill effects now render through server-time interpolation
buffers with `lan`, `wifi`, and `rough` jitter presets, short extrapolation, teleport snapping, and stale snapshot
buffering without rolling back latest state. The client now classifies network quality as `GOOD`, `WARN`, or `POOR`
from snapshot cadence, jitter, and interpolation buffer hit/miss modes, then eases the effective interpolation delay
toward preset-bounded adaptive targets. The room now reserves disconnected sessions for a grace window, pauses movement
while a player is offline, accepts same-session reconnect joins as recovered snapshots, and expires stale sessions with a
`session-timeout` leave reason; the Phaser client reconnects with exponential backoff and surfaces session/recovery
telemetry in the HUD. Authoritative enemies/loot are rendered in the scene, server
qi/skill/tick/control/hit/drop/claim/item/downed/revive/spectator events produce world-space feedback, and the HUD
reports movement, correction mode, effective threshold, net quality/reason, remote interpolation base/current/target
delay, buffer hit/miss rate, reconnect attempts/recovered joins, snapshot cadence/jitter, pending attacks, rejected
attack cooldowns, loot, item, revive sequence progress, server inventory contents, resources, active buffs, player
control timers, and server-owned cooldowns. A deterministic latency harness delays and reorders client/server messages
in tests, covering stale input reconciliation, out-of-order attack rejection, jittered movement smoothing,
out-of-order remote snapshot interpolation, poor cadence classification, buffer-miss adaptive delay growth, and
client/server reconnect recovery. The room now supports per-client interest-managed snapshots and combat event delivery:
the server keeps the full authoritative state and event log, but each connected client only receives relevant combat
events and visible combat entities within its configured interest radius. Interest snapshots now split combat entities
into a full-rate near lane and a lower-frequency distant lane; clients keep visible-but-skipped distant entities alive
from snapshot metadata instead of flickering them out. WebSocket snapshots now use a compact short-key wire format that
decodes back into the normal authoritative snapshot object before gameplay code consumes it. RoomServer now exposes
soak metrics for tick time, snapshot/event wire bytes, direct sends, broadcast sends, and per-message-type totals, with
an optional local server JSON metrics interval for longer runs. The automated room soak now drives an 8-client
interest-managed match through repeated movement, attack requests, snapshot broadcasts, and threshold checks for tick
time, snapshot bytes, event bytes, total outbound bytes, and event-log growth. Room metrics now also track dropped
messages by invalid-client-message, unknown-connection, and send-failed reasons, plus downed/spectator counts by circle,
enemy, player, or unknown source. Room metrics also count anti-cheat rejects by guard reason for unauthorized control,
gameplay before start/end, impossible movement claims, cooldown/resource/control attack rejects, and rejected reward
grants such as distant loot or POI claims. Join requests now include client/server protocol metadata; the room rejects missing or
mismatched protocol versions before creating players or resuming sessions, and the Phaser client surfaces the
compatibility error clearly in the HUD. The local room server now supports dynamic room creation and cleanup through the
WebSocket registry, and client query params `room`/`roomId` select a local room without manually writing `roomUrl`. The
registry also exposes a first-pass lobby HTTP API for listing rooms, creating rooms, and reading room summaries with
player/client counts and status. In `?netplay=1`, a small Phaser lobby debug panel lists rooms, creates a generated
room, and click-joins without manually editing `room` or `roomUrl`. Each room now also owns a deterministic
server-generated match/map summary keyed by room id and server boot seed: spawn pool, selected POIs/route node ids,
safe-zone snapshot, Nightlord, calamity, map mutation, boss summary, entity counts, and lifecycle status
(`waiting`/`running`/`ended`) are exposed through the lobby API before clients join.
The lobby flow now has a server-owned ready/start model: room summaries expose `readyCount` and `canStart`, clients can
send ready/start intents over the WebSocket room, the room lifecycle stays `waiting` after join until the server accepts
a start, and gameplay actions are server-rejected until the match is `running`. Running rooms now become non-joinable for
fresh sessions in the lobby/API path, while reserved same-session reconnects can still recover into the authoritative
match. Lobby summaries now also expose host/offline-seat metadata; only the current host can start, host transfers to an
online player while waiting, and waiting rooms release offline reserved seats on a shorter countdown so a vanished player
does not block pre-match start forever.
Ended authoritative snapshots now include a server-validated `rewardSummary` with match id, seed, reward seed, route
depth, calamity tier, clear/defeat reason, selected route nodes, and per-player reward stats. The netplay client records
local relic progress only once that summary appears for its player, then stores the rewarded match id locally so reconnect
snapshots cannot double-grant.
