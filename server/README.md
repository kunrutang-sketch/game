# Authoritative Server Skeleton

This package is the Phase 5 home for the server-owned match model.

The core stays transport-light:

- `src/server/AuthoritativeMatch.ts` owns match clock, spawn assignment, player movement, safe-zone damage, POI ownership, and telemetry.
- `src/server/Protocol.ts` defines discriminated client/server messages, shared client/server protocol version
  constants, plus JSON encode/decode helpers for local transport adapters. WebSocket snapshots are encoded with a
  compact short-key wire format and decoded back into the normal object snapshot before client game code sees them.
- `src/server/RoomServer.ts` wraps one authoritative match in a testable room that accepts joins, inputs, pings, and broadcasts snapshots/events.
  It keeps the full authoritative snapshot server-side while optionally sending per-client interest-filtered combat
  entities.
- `src/server/WebSocketRoomAdapter.ts` exposes fixed-room and dynamic room-registry adapters through a local `ws`
  WebSocket server.
- `src/server/__tests__/authoritativeMatch.test.ts` and `src/server/__tests__/roomServer.test.ts` verify the core rules and two-client snapshot sharing.

Run the local room:

```sh
npm.cmd run server:dev
```

Default endpoint:

```text
ws://127.0.0.1:8787/rooms/local
```

The local dev server now treats `/rooms/:roomId` as a dynamic room registry path. Connecting to the same `roomId` joins
the same room; connecting to a new `roomId` creates an isolated room with its own seed, players, snapshots, metrics, and
session state. Empty rooms are pruned after `ROOM_IDLE_TTL_MS`.

Lobby HTTP API:

```text
GET  http://127.0.0.1:8787/api/health
GET  http://127.0.0.1:8787/api/rooms
POST http://127.0.0.1:8787/api/rooms          { "roomId": "duel-room" }
GET  http://127.0.0.1:8787/api/rooms/duel-room
```

`/api/health` returns a lightweight monitoring payload with `ok`, `uptimeMs`, room counts, client/player counts, and
waiting/running/ended/idle room counts. It is intentionally unauthenticated so a cloud load balancer or reverse proxy can
probe it while the lobby API and WebSocket room path stay protected by `ROOM_ACCESS_TOKEN`.

Responses include `roomId`, WebSocket `url`, `clientCount`, `playerCount`, `aliveCount`, `maxPlayers`,
`reservedPlayerCount`, `offlinePlayerCount`, `hostPlayerId`, `offlinePlayerReleaseInMs`, `readyCount`, `canStart`,
`joinable`, `tick`, `seed`, occupancy `status`, lifecycle `matchStatus`, `matchState`, `createdAtMs`, and
`lastActiveAtMs`. `matchState` is the
server-owned per-room map/play state summary: deterministic seed, spawn pool, POI anchors, selected route node ids,
safe-zone snapshot, Nightlord, calamity, mutation, boss summary, entity counts, and an ended-room `rewardSummary` when
the match has reached a server-validated clear or defeat. The browser client has lobby helpers
to derive this API URL from the current room URL and to list/create rooms. In `?netplay=1`, the Phaser HUD shows a thin
lobby debug panel that lists rooms, creates a generated room, click-joins the selected room, and sends ready/start
intents without hand-editing `room` or `roomUrl`; the ready control toggles ready/unready from the latest authoritative
snapshot, the start control waits for the latest snapshot or lobby summary to report `canStart`, requires the local
player to be the current `hostPlayerId`, and duplicate ready/unready intents are treated as idempotent no-ops. Disabled
ready/start controls do not emit room intents, and the lobby panel mirrors server-side rejection errors from the
WebSocket HUD. Joining a room keeps its lifecycle
`waiting`; before the server accepts
start, the room only advances lobby/session time and rejects gameplay actions such as movement, attacks, loot claims,
item use, revives, and POI interactions. Once all current players are ready, `canStart` becomes true and a validated
host start intent moves the room to `running`. If a ready player disconnects while the room is still `waiting`, the
server clears that ready bit so disconnected reserved sessions cannot create a ghost-ready start, transfers host to an
online player when needed, and releases waiting-only offline seats after `WAITING_SESSION_RELEASE_MS`. Lobby summaries
expose the reserved/offline counts and nearest release countdown so the room browser can show held reconnect slots. New
sessions can only join while `joinable` is true; after a room starts, the server rejects fresh joins while still allowing
reserved same-session reconnects to recover.

Each browser client should connect to that URL and send:

```json
{
  "type": "join",
  "requestId": "join-1",
  "payload": {
    "protocolVersion": 1,
    "clientVersion": "0.1.0",
    "clientId": "client-a",
    "playerId": "player-a",
    "teamId": "blue"
  }
}
```

The room rejects joins before player/session creation when `payload.protocolVersion` is missing or does not match
`AuthoritativeProtocolVersion` in `src/server/Protocol.ts`. Clients receive a `protocol-version-mismatch` error that
includes expected protocol, received protocol, client version, and server version, so old clients do not silently enter
new rooms.

Release compatibility checklist:

- Bump `AuthoritativeProtocolVersion` for wire-breaking client/server message changes.
- Update `AuthoritativeClientVersion` and `AuthoritativeServerVersion` when cutting a packaged release.
- Keep a join rejection test for missing/old protocol versions before shipping a room build.

The Phaser client can opt into the local room debug view with:

```text
http://127.0.0.1:5173/?player=monk&multiplayer=1&client=browser-a&team=blue
```

Open a second browser with a different `client` and `team` to verify both clients render the same server-owned player and
circle state. The local server enables interest-managed combat snapshots by default, so faraway enemies, loot drops, and
active skill effects may differ per client.

To join a non-default local room without typing the WebSocket URL, pass `room` or `roomId`:

```text
http://127.0.0.1:5173/?player=monk&netplay=1&room=duel-room&client=browser-a&team=blue
http://127.0.0.1:5173/?player=monk&netplay=1&room=duel-room&client=browser-b&team=red
```

For the thin network playtest mode, use `netplay=1`. In this mode the local Phaser player submits movement to the room,
renders the server-owned player snapshot, follows the predicted local server player, and exposes input/correction
telemetry in the HUD.

```text
http://127.0.0.1:5173/?player=monk&netplay=1&client=browser-a&team=blue
http://127.0.0.1:5173/?player=monk&netplay=1&client=browser-b&team=red
```

Useful tuning params:

```text
jitterPreset=wifi&predictionSpeed=205&predictionStepMs=50&correctionThreshold=18&correctionHardSnapThreshold=96&correctionSmoothingAlpha=0.45&correctionJitterGraceDistance=14&remoteInterpolationDelayMs=120&remoteInterpolationAdaptiveDelay=1
```

`jitterPreset` accepts `lan`, `wifi`, or `rough`. Presets tune both local movement correction and remote-player
interpolation defaults, including adaptive delay min/max bounds; explicit query params still override individual values.
Clients also send a stable `sessionId` with join messages. `reconnect=0` disables browser auto-reconnect; the local
server keeps disconnected sessions for `SESSION_GRACE_MS` milliseconds before releasing the player slot.
Waiting rooms release offline reserved seats sooner through `WAITING_SESSION_RELEASE_MS`, defaulting to the smaller of
`SESSION_GRACE_MS` and 5000 ms, so a pre-match lobby is not blocked indefinitely by a vanished player.
`DEFAULT_ROOM_ID=local` controls the room id used by the printed default endpoint. `ROOM_PATH_PREFIX=/rooms` controls the
dynamic WebSocket room prefix, and `ROOM_IDLE_TTL_MS=60000` controls empty-room cleanup. The local dev registry now uses
the room id plus a server boot seed to generate each room's deterministic match seed, selected POIs, Nightlord, and
calamity tier; clients should treat the resulting snapshot/lobby summary as authoritative.
`INTEREST_MANAGEMENT=0` disables per-client snapshot/event filtering for local debugging. `INTEREST_RADIUS=1400` tunes
the combat-entity visibility radius, `INTEREST_NEAR_RADIUS=760` keeps nearby entities on the full-rate lane, and
`DISTANT_SNAPSHOT_EVERY_TICKS=3` controls how often farther visible entities receive full state updates.
`ROOM_METRICS_INTERVAL_MS=5000` prints periodic JSON `roomMetrics` samples for every active room, including tick timing,
outbound/broadcast bytes, snapshot bytes, event bytes, dropped-message counts, anti-cheat reject counts by reason, and
player death-source counts for soak runs.

Cloud room server settings:

```sh
HOST=0.0.0.0
PORT=8787
ROOM_PATH_PREFIX=/rooms
DEFAULT_ROOM_ID=local
ROOM_ACCESS_TOKEN=replace-with-a-long-random-token
ROOM_RATE_LIMIT_WINDOW_MS=10000
ROOM_RATE_LIMIT_MAX_REQUESTS=120
ROOM_IDLE_TTL_MS=60000
SESSION_GRACE_MS=15000
WAITING_SESSION_RELEASE_MS=5000
npm.cmd run server:dev
```

When `ROOM_ACCESS_TOKEN` is set, clients must pass the token either as `?token=...` / `?roomToken=...` on the WebSocket
URL and lobby API, or as `Authorization: Bearer ...` for HTTP lobby requests. Browser examples:

```text
http://127.0.0.1:5173/?player=monk&netplay=1&room=duel-room&roomToken=replace-with-a-long-random-token
http://127.0.0.1:5173/?player=monk&netplay=1&roomUrl=wss%3A%2F%2Fgame.example.com%2Frooms%2Fduel-room%3Ftoken%3Dreplace-with-a-long-random-token
```

For an HTTPS site, put the room server behind a TLS reverse proxy and expose WSS to browsers. A minimal Nginx location
shape is:

```nginx
location /rooms/ {
  proxy_pass http://127.0.0.1:8787;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_set_header Host $host;
}

location /api/ {
  proxy_pass http://127.0.0.1:8787;
  proxy_set_header Host $host;
}
```

Repeatable local validation for this cloud/netplay path:

```sh
npm.cmd run smoke:netplay-room
```

The smoke starts a temporary token-protected room server, a temporary Vite server, opens Chrome through DevTools
Protocol, joins `?netplay=1`, clicks ready/start, verifies the authoritative match reaches `running`, and saves a
screenshot/state artifact under `output/netplay-room-smoke/`.

Combat authority skeleton:

- Snapshots now include server-owned `enemies` and `lootDrops`.
- The room accepts `attack` messages with `attackKind`, `weaponKind`, `skillId`, and `skillSlot`; damage is resolved
  from server config, not client-sent damage numbers.
- Server attacks now validate weapon, qi, and skill cooldowns. Qi and skill requests consume server-owned qi, write
  server-owned cooldowns, emit `qiUsed`/`skillUsed`, and reject stale, mismatched, unavailable, or underfunded casts.
- Server skills now own the first special-effect pass: mobility displacement, wind-step speed/cooldown relief,
  heal-over-time ticks, multi-hit active skill effects, enemy slow/interrupt control, and blood-blade lifesteal.
- Snapshots include `activeSkillEffects` so debug clients can inspect ongoing server-owned skill ticks.
- PvP damage now runs through the same authoritative attack/effect path. Enemy-team players can be damaged or downed by
  weapon, qi, skill, and active skill ticks; same-team friendly fire is disabled by default through server team rules.
- PvP control effects are also server-owned. Skills such as `silkBind`, `shockPalm`, and `meridianSeal` can slow,
  immobilize, or temporarily disable attacks on enemy players, and snapshots expose the target player's control timers.
- Downed players now have server-owned revive and spectator timers. Same-team players can send `revive` requests; the
  server validates status, team, sequence, revive delay, and distance before restoring health/poise. Unrevived downed
  players transition to `spectating`.
- The authoritative tick runs simple enemy targeting, chase, attack damage, player downing by enemies, enemy death, and deterministic loot drop events.
- The room accepts `claimLoot` messages and validates player status, sequence order, team ownership, drop availability, and claim distance before marking a drop claimed.
- Successful `claimLoot` requests also update the claiming player's server-owned `inventory` in the next snapshot.
- The room accepts `useItem` messages and validates player status, sequence order, item ownership, available effect, and
  active buff conflicts before consuming inventory.
- Successful `useItem` requests are server-applied: health, qi, poise, attack damage bonus, move speed bonus, shield
  reduction, item-use stats, and reward counters all come from the authoritative snapshot.
- In `?netplay=1`, Phaser sends local light/heavy clicks, qi bursts, and skill hotkeys as server `attack` messages,
  renders authoritative enemy/loot snapshots, auto-claims nearby available loot, maps server `qiUsed`, `skillUsed`,
  `skillTick`, `playerMoved`, `playerHealed`, `enemyControlled`, `attackRejected`, `enemyHit`, `lootDropped`, and
  `lootClaimed` events to world-space feedback, and displays the local server inventory.
- In `?netplay=1`, nearby same-team downed players are auto-submitted as server `revive` requests once their revive
  delay expires. Phaser maps `playerControlled`, `playerDowned`, `playerRevived`, `playerSpectating`, and
  `reviveRejected` events to world-space feedback.
- In `?netplay=1`, item hotkeys send server `useItem` requests. The client does not locally consume items; it displays
  the returned `itemUsed` or `itemUseRejected` event and the next player snapshot.
- The netplay HUD reports movement, attack, loot, item sequence progress, local resources, active buffs, server cooldown
  timings, and local bag contents. Phaser reconciles local light/heavy/qi input cooldowns from the latest server
  snapshot instead of trusting purely local timers.
- Rejected attack events now carry authoritative `cooldownUntilMs` when a cooldown or control lock caused the rejection.
  The netplay client tracks pending attack requests, clears them from server events/snapshots, and shows the latest
  rejected sequence/reason/cooldown in the HUD.
- `src/server/LatencySimulationHarness.ts` provides an in-memory latency harness for deterministic delayed and
  out-of-order client/server messages. It wraps an authoritative room, queues inbound input/attack messages by simulated
  delivery time, can delay server responses, and records delivery logs for reconciliation tests.
- The Phaser room client now uses the harness-backed movement tuning path: small errors settle softly, medium prediction
  errors smooth toward the replayed authoritative target, pending input jitter increases the correction threshold within a
  capped grace distance, and only large errors trigger a hard snap. The netplay HUD reports correction mode and effective
  threshold for feel tuning.
- Non-local player, enemy, and active skill effect rendering now use client-side interpolation buffers instead of drawing
  raw latest snapshot positions. The client buffers samples by server time, renders behind latest server time by the
  preset delay, ignores stale snapshots as authoritative latest state while still using them as interpolation samples,
  extrapolates briefly when a snapshot is late, and snaps across teleport-scale gaps. The HUD reports preset, delay,
  player/enemy/effect buffer counts, interpolation modes, snapshot cadence, jitter, buffer hit/miss rate, and
  `GOOD`/`WARN`/`POOR` net quality. Adaptive interpolation delay uses cadence, jitter, and buffer misses to ease the
  effective render delay toward a bounded target.
- The room now has a reconnect/session-resilience skeleton. On socket close, the server pauses that player's movement
  and reserves the session for a grace window instead of immediately removing the player. A later join with the same
  `sessionId`, `clientId`, and `playerId` receives a recovered welcome snapshot; expired sessions are removed with a
  `session-timeout` leave reason. The Phaser client auto-reconnects with exponential backoff and reports attempts,
  recovered joins, and session id in the HUD.
- The local WebSocket adapter now has a room registry path. `/rooms/:roomId` creates or reuses isolated authoritative
  rooms, each with its own match seed/state, connection counters, idle cleanup, and metrics. The Phaser client accepts
  `room`/`roomId` query params and builds the matching local WebSocket URL automatically.
- The registry also exposes a first-pass lobby HTTP API: list rooms, create a room, and fetch one room summary with
  counts/status. Phaser-side lobby helpers can call those endpoints before a visible room browser UI exists.
- Lobby summaries expose `readyCount`, `canStart`, `joinable`, `reservedPlayerCount`, `offlinePlayerCount`,
  `hostPlayerId`, and `offlinePlayerReleaseInMs`; WebSocket clients can send `ready` and `start` intents, and the server
  owns the final host-only transition from `waiting` to `running`. Fresh sessions are rejected once the room is running,
  but same-session reconnect recovery still works inside the grace window.
- Ended snapshots expose `rewardSummary` with match id, seed, server reward seed, route depth, calamity tier,
  clear/defeat reason, selected route nodes, and per-player reward stats. In `?netplay=1`, the client records local relic
  progress only after that summary names the local player, and remembers the rewarded match id to avoid duplicate grants
  on reconnect.
- The room can now send interest-managed snapshots per client. Players, circle, POI, opportunity, telemetry, and match
  metadata remain shared, while enemies, loot drops, and active skill effects are filtered to the receiving player's
  radius so large-room playtests do not broadcast the whole combat map to every socket.
- The same interest gate now applies to combat event delivery. Directly involved players still receive their own
  confirmations, rejects, hits, drops, and skill ticks, but unrelated clients only receive combat events whose entity or
  event position is inside their interest radius.
- Interest-managed combat snapshots now have near and distant lanes. Near entities are included every snapshot; farther
  visible enemies, loot drops, and active skill effects are included on a lower-frequency cadence with visible ID metadata
  so clients can hold the last known state without treating a skipped update as despawn.
- Snapshot wire compression is now on the WebSocket path. `snapshot` and `welcome` messages keep the readable
  `AuthoritativeServerSnapshot` shape inside server/client code, but `encodeServerMessage` minifies snapshot field names
  for the wire and `decodeServerMessage` expands them on receipt. Non-snapshot events, pongs, errors, and reconciles stay
  in the plain protocol shape.
- Room soak metrics now live on `RoomServer`. `getMetrics()` reports tick count/time, direct and broadcast outbound
  message/byte totals, snapshot-bearing message bytes, event bytes, and per-message-type counters using the same wire
  encoder as the WebSocket adapter. It also reports dropped messages by reason (`invalidClientMessage`,
  `unknownConnection`, `sendFailed`), anti-cheat rejects by reason, and downed/spectator counts by source (`circle`,
  `enemy`, `player`, `unknown`).
- `src/server/__tests__/roomSoak.test.ts` runs a deterministic 8-client interest-managed soak with repeated movement,
  attack requests, snapshot broadcasts, and metrics thresholds for tick time, snapshot bytes, event bytes, total outbound
  bytes, dropped messages, death-source counts, and event-log growth.
- Join messages now carry `protocolVersion` and `clientVersion`. The room rejects missing or mismatched protocol
  versions with a clear `protocol-version-mismatch` error before creating players or resuming sessions, and the Phaser
  room client surfaces that error in the multiplayer HUD.

Example attack message:

```json
{
  "type": "attack",
  "requestId": "attack-1",
  "payload": {
    "playerId": "browser-a",
    "sequence": 1,
    "attackKind": "heavy",
    "weaponKind": "sword",
    "facing": 0
  }
}
```

Example loot claim message:

```json
{
  "type": "claimLoot",
  "requestId": "loot-1",
  "payload": {
    "playerId": "browser-a",
    "lootDropId": "loot-enemy-a-1-1",
    "sequence": 1
  }
}
```

Example item use message:

```json
{
  "type": "useItem",
  "requestId": "item-1",
  "payload": {
    "playerId": "browser-a",
    "itemId": "healthPotion",
    "sequence": 1
  }
}
```

Example revive message:

```json
{
  "type": "revive",
  "requestId": "revive-1",
  "payload": {
    "playerId": "browser-a",
    "targetPlayerId": "browser-b",
    "sequence": 1
  }
}
```

Next server slice: turn the compatibility guard into a release checklist/CI gate when packaging real builds.
