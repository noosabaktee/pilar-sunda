# Test and acceptance plan

The execution record for the implemented game, including screenshots and remaining physical-device checks, is in [QA.md](QA.md).

No app tests executed by starter kit; these are required of implementation. Provide npm scripts and CI-friendly no-watch test commands. Use Vitest pure core tests and Playwright browser tests. Do not skip real interactions in favor of injecting winner state except focused unit fixtures. Test seeded matches and deterministic hashes.

| ID | Priority | Acceptance scenario |
|---|---|---|
| T01 | P0 | Fresh profile loads menu, no failed required asset requests; both fighters and one stage selectable |
| T02 | P0 | Quick Fight with each fighter, valid CPU AI; real inputs change position/HP; best-of-three and timeout produce terminal result |
| T03 | P0 | Local two-player controls independent; mirror match; no stuck keys on release/blur |
| T04 | P0 | Every special and super available by actual registered input, meter gating, correct projectile/counter/buff/targeted behavior |
| T05 | P0 | At least one command-driven true combo each fighter; hits not falsely counted; listed combos verified or amended |
| T06 | P0 | Block, low/overhead distinction, perfect block, throw, hitstop, trade, knockdown, juggle cap; no double hits |
| T07 | P0 | Win reward exactly once across results mount/rematch; loss/draw correct; training and versus award zero |
| T08 | P0 | Buy valid skin, reject insufficient/duplicate, equip owned, see sprite change; reload persists coins/skin/settings |
| T09 | P0 | Corrupt save, unavailable storage and quota failure graceful; no fake success |
| T10 | P0 | Landscape mobile 844x390 and 740x360, simulated touch movement+attack simultaneously, pause/rotate/return, no stuck pointers or clipped controls |
| T11 | P0 | Training reset, dummy behaviors, meter/HP controls, command list, debug boxes; no timer/reward |
| T12 | P0 | Adventure locked and labeled, no dead-end; all navigation back actions work |
| T13 | P0 | Audio starts after gesture; mute/volume persist; scene teardown no duplicate playback; reduced motion respected |
| T14 | P0 | npm run typecheck, lint, test, build, validate:assets succeed; production preview no fatal errors |
| T15 | P1 | Standard gamepad controls, PWA/offline (if implemented), Safari/iOS real device checks, stress test 10 rematches |

Unit matrix: input facing/diagonal/order/expiry, press-release within one render, move timing inclusive/exclusive boundaries, single hit per index, trades, meter clamp, chip floor, cancel hit-only, damage scaling, projectile lifetime, throw immunity/tech, guard edge/cooldown, launch limits, KO/draw/timeout, pause/hitstop, deterministic identical inputs, schema failures, migrations, idempotency. Use fake repository and real LocalStorage E2E. Test targeted strike dodge, counter whiff recovery, buff expiration. Test CPU difficulty obeys same rules.

Visual review: capture 1280x720 and 844x390 screenshots at menu, selection, active fight, results, shop. Check crisp pixel scaling, readable HUD, feet anchor, attack pose/box alignment, no stretching/letterbox input offset, no oversized cut-in. Capture at least one super if possible. Check keyboard focus, mobile touch targets, audio autoplay. Real mobile performance and Safari cannot be certified using Chromium emulation only; record device/browser and measurements or mark untested. Include measured FPS/frame timing and device if claimed; aim 60 FPS. No claim of zero bugs or production ready without actual evidence.

## Visual acceptance (separate from automated engineering tests)
Execute docs/CHARACTER_LIKENESS.md checklist. Capture contact sheets and actual gameplay/UI screenshots at native and nearest-neighbor scale; compare with canonical design and permitted references; document human review and outstanding issues. Asset validation does not establish likeness. Verify every skin and attack including super cut-ins. Report provisional/approved statuses separately from gameplay tests.
