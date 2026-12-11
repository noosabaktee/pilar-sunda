# Technical architecture

The implementation places deterministic input, actors, CPU, match stepping and replay in `src/core/`. The validated catalog is in `src/content/`. `src/game/arena.ts` owns the Phaser instance, controls the fixed-step accumulator and delivers one terminal result. `src/game/presentation.ts` consumes events and selects cels using `src/game/animation.ts`. Menus and settings are in `src/app/`. Mode availability lives in `src/modes.ts`. Transactional operations and migrations are in `src/repositories/profile.ts`. The proposed layout below is preserved from the original design.

## Layout (create app files; retain starter paths)
```
content/ fighters.json stages.json skins.json combos.json
public/assets/ ...
src/
  app/ routes/ components/ stores/ styles/
  core/ combat/ input/ ai/ match/ types/ rng/
  content/ schemas.ts registry.ts
  game/ scenes/ render/ audio/ fx/ bridge/
  modes/ fight/ training/ adventure/ contracts.ts
  repositories/ contracts.ts localStorage.ts migrations.ts
  services/ economy.ts matchSettlement.ts
  tests/ (or tests/ at root)
```
Core dependency direction: core <- game adapter <- React host. Content registry imports validated JSON and constructs immutable domain definitions. Repository/service accessed by app, not by tick simulation. Use pure `step(state, inputs, config): {state, events}` or equivalent with encapsulated mutation; snapshots readonly. Export serializable seed/input log, integer/fixed-point coordinates or explicitly deterministic quantization; deterministic simulation for identical local engine version, not a promise of network rollback compatibility.

## Integration contract
- `MatchConfig { matchId, mode, p1, p2, stageId, seed, difficulty, roundSeconds, bestOf }`, fighter selections include skin IDs. Core initializes only after registry validation.
- `InputFrame { tick, player, heldMask, pressedMask, releasedMask, facing }`; input collector stores edge transitions even between render updates. One tick consumer per player. Bind on key down/up, pointer down/up/cancel/lostcapture, gamepad poll. Clear on blur, pause, route change, visibility loss; prevent browser scrolling only in game focus. Do not call setState every tick.
- `CombatEvent` discriminated union: roundStart, moveStart, hit, block, perfectBlock, projectileSpawn, comboEnd, superConfirmed, ko, roundEnd, matchEnd. Each event carries tick and event ID, actors and deterministic data. Render/audio side effects dedupe by ID. Match result emitted exactly once, persisted by app service.
- `CombatCore` fixed 60 Hz accumulator using monotonic delta, clamp long deltas, maximum 5 steps/frame; pause/resync on hidden tab rather than simulate minutes. Preserve deterministic tick order. Renderer may interpolate visuals but pixel rounding. No Date.now or random inside core.
- `PhaserGameHost`: create/destroy one Phaser instance; clean event bus and sounds on unmount/StrictMode. Scenes Boot/Preload/Fight; UI overlay (React or Phaser HUD with consistent ownership); no duplicate input handlers. Render animation time is derived from move ticks, not vice versa. Use preloaded PNG strips and correct frame metadata.
- `ContentRegistry`: list/select unlocked only, validate duplicate IDs, skin ownership, required assets, moves and combo references, no dangling keys. Addition of a fighter or stage through data/assets, plus new move type handler only when genuinely necessary. `GameMode` contracts for fight/training and locked future adventure entry.
- `PlayerRepository` async `load`, `save`, `purchaseSkin`, `equipSkin`, `settleMatch`, `reset`; `EconomyService` validates catalog and idempotent operations. Future `ApiPlayerRepository` implements same public contract via server; no actual backend today.

## Toolchain
Use Phaser 3.90.0, Vite React TypeScript template or manual equivalent, Tailwind version-compatible setup, Zustand, Zod. Pin tested dependency versions in lockfile. Node supported LTS matching Vite engines. Scripts dev/build/preview/typecheck/lint/test/test:e2e/validate:assets. Configure Vite base paths for subfolder deployment; use import.meta.env.BASE_URL for public assets. Lazy-load gameplay bundle when possible. PWA optional after successful MVP, version cache strategy and avoid stale content; do not make offline promise until tested.

## Performance and security
Preload selected fighters/skins/stage, defer others where safe. Use pooled VFX/projectiles, bound history/logs, no heavy DOM tick updates. Aim 60 FPS on capable hardware; measure browser device, not assume. Low-effect setting for mobile. Avoid giant texture strips beyond device max texture sizes (starter maximum 1536x128), fallback gracefully if WebGL fails. Sanitize profile import if implemented; no eval, external scripts, or secrets in bundle. Store settings and virtual inventory only. LocalStorage not secure or cross-device. Deployment static Vercel/Cloudflare Pages; ensure SPA fallback if routing uses paths. No service worker until tested.
