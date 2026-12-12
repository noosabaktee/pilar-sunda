# PILAR SUNDA v0.1 — handoff

Updated 12 December 2026, Asia/Jakarta. The game runs in the extracted repository root. No Git history was supplied. The starter specification, original README instructions, initial preview and original character files have been preserved.

## KO call, playtest mode and enemy art spec · 12 December

- **KO call.** The user supplied `public/assets/audio/bgm/KO.mp3`. It is loaded with the sound effects (`KO_CALL` in `src/game/loading.ts`) and plays on every `ko` event in place of the synthesised `ko` effect, which is still used when the MP3 is missing or not yet decoded (`call()` in `src/game/presentation.ts`). The user has not yet listened to it in game.
- **Playtest mode.** `src/app/testTools.ts` reads `VITE_TEST_*` variables at build time; `.env.example` documents them and `*.local` is git-ignored. `VITE_TEST_TOOLS=true` is the master switch. `VITE_TEST_NODE` opens an Adventure node straight after boot (an unknown id only warns in the console), `VITE_TEST_UNLOCK_ALL` makes every built node selectable, `VITE_TEST_ENEMY_HP` sets the story enemy's starting HP and makes story fights one round, and `VITE_TEST_SKIP_SCENES` skips story cutscenes (lembur walks still play). A red "MODE UJI" badge (`src/app/TestBadge.tsx`) lists the active shortcuts. A node played through the unlock shortcut but not yet open in the save does not settle: no progress or rewards are stored and the summary says so. Playwright sets `VITE_TEST_TOOLS=false` for its server so a local `.env.local` cannot affect the suite. A public build must be made with the switch off.
- **Enemy art spec.** [docs/ENEMY_ART_SPEC.md](docs/ENEMY_ART_SPEC.md) is the order for own art (Indonesian, with English prompt templates): Admin Judol, Senapati Kalamerta, Prajurit Kala and Pemanah Kala as story-only costumes of the fighter whose moves they borrow (same 3 × 12-pose sheets and chest portrait), and a lighter 12-pose sheet for the four lembur NPCs. No art has been produced yet; the code work it lists (story-only skin flag, NPC packer, arrow and phone effects) is not done.

Verification: typecheck and lint clean; `npm test` **119 passed** (adds three playtest-shortcut tests); `npm run validate:assets` **264 assets PASS**; `npm run build` passed (PowerShell). A one-off build with the shortcuts on (`VITE_TEST_NODE=babak1-5`, unlock all, enemy HP 1, served on port 4180) and a temporary Playwright spec, both deleted afterwards, confirmed the badge text, the direct start in the Senapati node, a one-hit win, the outro and the chapter-end summary with the test note. The full `npm run test:e2e` run afterwards passed **20 of 20 in 5.2 minutes** with no `.env.local` present.

## Seragam Linmas costume | 12 December 2026

KDM now wears a sage-green buttoned shirt with flap pockets, epaulettes, navy undershirt and yellow LINMAS tab. The bust and three original pose sheets were edited using the user's uniform photograph as a clothing reference. Broad folds replace the traced camouflage lines of the previous recolour. The existing costume ID, 500-coin price and single shared portrait still serve existing saves and every screen.

Verification passed the production build, strict typecheck, lint, 87 unit tests, 19 Chromium scenarios (7.3 minutes) and all 254 asset validations. The desktop and emulated landscape phone captures show the updated outfit in Training. [Browser captures](docs/QA.md)

Rebuild the current source sheets with `python tools/pack_fighters.py --fighter kdm --pack --check`, then `python tools/build_manifest.py`. The old recolour utility now writes only into the art archive. The comparison shows the actual shipped portrait and idle at game scale. [Before and after](references/review/kdm-linmas-comparison.png) | [All states](references/review/kdm-all-states.png) | [Provenance](references/ART_LOG.md)

Claude review, same day: the medium punch impact cel showed a green face and hands, and some movement cels lost part of the skin tone. The masters were correct; median-cut quantisation to 58 colours merged the small skin areas into the broad sage gradients. `tools/pack_fighters.py` now uses max-coverage quantisation for `kdm:wengi-pajajaran` only (`QUANTIZER`), which measured 0–1% skin-pixel loss against 13–76% before. The other KDM costumes were repacked byte-identical. Pack check, manifest and asset validation passed afterwards.

**User approval, 12 December 2026:** after the quantisation fix the user confirmed the Seragam Linmas costume ("linmas sudah sesuai"). This is the user's visual approval of the costume; no separate likeness test was run because the face is unchanged.



## Adventure mode, Phase 1 (Prolog and Babak I) · 12 December

The Adventure card on the home screen is enabled. It opens the **Lima Pilar** map, preceded once by the fiction disclaimer. Phase 1 ships the Prolog (KDM, night, two nodes) and Babak I (Prabu Siliwangi, five nodes: lembur, tarung, ujian, rentetan, bos; relic Kujang Pilar). Babak II, Babak III and the final chapter appear as "Segera hadir". The story follows [docs/ADVENTURE_STORY.md](docs/ADVENTURE_STORY.md); its approved Sundanese lines are used verbatim.

| Part | Where |
| --- | --- |
| Story data (enemies, scenes, chapters, fact card, music), validated against fighters, costumes, animations, sounds and the manifest at boot | `content/adventure.json`, `src/content/adventureSchema.ts`, `src/content/adventure.ts` |
| Pure rules: stars, unlocks, verdict and rewards; cutscene timing; lembur walking | `src/adventure/progress.ts`, `scene.ts`, `lembur.ts` |
| Core additions | mode `adventure` (CPU plays P2), `MatchConfig.startHp` for gauntlets, `MatchResult.stats` (hits, projectile hits, perfect blocks, ticks, HP) |
| Cutscene and walk stage (one Phaser game, shared disposal gate with the arena) | `src/game/story/*`, `src/game/phaserGate.ts`, `src/game/loading.ts` |
| Story fights re-use the arena with presentation-only dressing (enemy name, tint, possession on Senapati) | `MatchDecor` in `src/game/contracts.ts`, `src/game/presentation.ts` |
| Screens: map, node runner (scenes, tutorial, fights, retry, fact card, summary) | `src/app/adventure/*` |
| Save | additive `profile.adventure` (no schema bump); `settleAdventure` is idempotent per run and pays the first-clear reward and the 50-coin bonus once each |

**Revision after the user's review (same day).**
- The map is now a painted world map instead of a list of chapter cards. `tools/generate_adventure_map.py` paints an original, seeded 640×360 map (`public/assets/ui/adventure-map.png`) in the arena's style — a lit height field, painted peaks with sunset-pink west faces and violet shadows, a per-pixel grain, and the final image reduced to the Tatar Pasundan arena layers' own colours (110 colours used). The first 320×180 version looked flatter and brighter than the rest of the game; the user asked for consistency and it was redone the same day. It shows coasts, the mountain ring around the city basin, Gunung Batu Rengat, Leuweung Sagara, rice terraces, rivers, Karaton Pakuan Pasir with its alun-alun, the split gate, the border watchtower and Kota Kembang Anyar with Gedong Jangkung. Node markers, route lines and chapter signs are HTML/SVG over it, positioned by the new `map` field (percent) on every node and chapter in the content. The next node carries the chapter hero's portrait. Below 900 px of map width the node names hide.
- A chapter is played through without returning to the map: the summary after a cleared node offers **Lanjut: <next node>** (and "Kembali ke peta" as the secondary choice). After the chapter's last node the summary says the chapter is finished and leads back to the map.
- `hitungan-fight.mp3` now replaces the countdown in **every** fight. Decoding it showed four calls at about 0.1, 1.15, 2.05 and 2.95 s (read as three, two, one, fight). `Rules.introTicks` went from 90 to 180 ticks so the fight starts on the last call; the banner shows "RONDE n" and then 3, 2, 1 at `Rules.countdownTicks`. A skipped intro cuts the call and plays the short `fight_start` cue; when the MP3 is missing the old synthesised `countdown` tick is used. The user has not yet listened to the timing in game.
- The user approved the three new Sundanese lines and asked that the music follow the file names, which matches the current mapping.

Music: the user added eight MP3s to `public/assets/audio/bgm/` during this session. Seven are wired into Adventure through the content's music catalog: `daily` (pasar malam, karaton, walks), `menegangkan` (before fights, tutorial), `kesedihan` (wangsit, Senapati's regret, lost fight), `keceriaan` (wins, pillars, summary), `mendapatkan-kartu-fakta-dan-membaca` (fact card), and the one-shot cues `mendengar-kabar-buruk` and `kedatangan-boss`, which duck the background track. A skipped scene still applies its final mood. `hitungan-fight.mp3` is the round call in every fight (see the revision above). The menu player became one track-based player (`setMusic`, `playSting` in `src/game/audio.ts`).

Verification: typecheck and lint clean; `npm test` **116 passed** (4 files; `tests/adventure.test.ts` covers catalog validation including music, the scene runner, walking, verdicts, rewards, story fight setup, core `startHp` and stats, save migration and idempotent settlement); `npm run build` passed (PowerShell); `npm run validate:assets` **263 assets PASS**; `npx playwright test` **20 of 20 passed in 5.8 minutes** after the revision, including `tests/e2e/adventure.spec.ts` (disclaimer, painted map, lembur walk and talk, +30 coins, **Lanjut** straight into the tutorial node, scene skip, tutorial, story fight, quit warning, music per screen). A temporary capture (deleted) checked the map at 1280×720 and 844×390 and the 3‑2‑1 banner in Quick Fight. A temporary visual tour (deleted afterwards) checked the crack, wangsit, pillars, forest, Senapati close-up and the karaton walk; it led to darker night grading, mid-tone citizens, a wider talking distance, "!" markers over people and a "LANJUT ▶" exit sign. [Map](docs/qa/adventure-map.png) · [Walk](docs/qa/adventure-lembur.png) · [Fight](docs/qa/adventure-fight.png)

Open items, not done:
- **Enemy art is placeholder.** Admin Judol is a tinted Zeus, the Kala soldiers and Senapati Kalamerta are tinted Prabu "Senapati", the Pemanah is a tinted Zeus "Storm King" (`"art": "placeholder"` in the content). Citizens and NPCs also borrow tinted roster sprites. Own sprites and portraits are needed; the order is [docs/ENEMY_ART_SPEC.md](docs/ENEMY_ART_SPEC.md).
- The fact card figure (41.000 anak, PPATK 2024) is marked `verified: false` and says so on screen. Check the official source before release.
- The winning path (outro scenes, possession effect, fact card, relic award) is covered by unit tests and the visual tour, but no e2e test wins a story fight against the CPU.
- Licence of the user-supplied MP3s (Adventure music, the round call and the KO call) is not recorded; confirm before public release. A listening check of the round-call timing and the cue placement is pending.
- Babak II, Babak III and the final chapter are designed but not built.


## Gameplay and maintainability revision · 12 December

The user asked to fix every gameplay/design and technical weakness found in the analysis and to keep the code maintainable. Nothing has been committed.

| Weakness | Change | Status |
| --- | --- | --- |
| Shallow CPU | `src/core/cpu/`: delayed perception ring, data-driven `MoveBook`, plan runner with hit-confirm, difficulty profiles. Guards by height, techs throws, anti-airs, punishes recovery within the opening, breaks guard, zones, jumps in and dashes. The old `src/core/ai.ts` was removed. | Done; unit-tested (hard beats easy, determinism, tactic variety, classification). Human play-feel not measured. |
| Prabu had one route | Cakar Karaton (230), Gelombang Raja (389), Pamungkas Pakuan (352) added with measured damage. | Done; tested. |
| Shared English normals | Per-fighter Indonesian/Sundanese names and frame data for Zeus and Prabu; KDM numbers kept. | Done. |
| Barrage ≈ Maung Rush | KDM special3 150→200 (Barrage 189→223); Prabu special3 155→190. | Done. |
| 400-coin technique dominant | Kombo tier costs 30 meter; cost shown on cards. | Done; tested. |
| Shared fight.wav | Original stdlib-synthesised `audio/bgm/olympus.wav` (`tools/generate_olympus_bgm.py`, seed 1907, ~34 s loop). | Done; listening test by the user still pending. |
| No record/playback or frame data | Training dummy record (10 s, facing-relative) / playback / CPU; frame data in the move list and a live readout; `advantage` on hit/block events. | Done; tested. |
| Core coupled to registry | `new CombatCore(config, content)`; constants in `src/core/rules.ts`. | Done. |
| Hardcoded move IDs | Move contract in `src/core/moves.ts`, enforced by the registry. | Done; tested. |
| HUD face crop | `skin.hudFace` in content plus box-filter downsample (`src/game/pixels.ts`). | Done; unit-tested. Visual check only in automated browser captures. |
| Bundle/offline | Service worker plugin and arena prefetch from fighter selection. Phaser stays ~332 kB gzip (engine size, not reducible without replacing Phaser). | Done; offline e2e below. |
| Dense React | `App.tsx` split into `shell/*`, `useBoot`, `useMenuKeyboard`, `matchSetup`; `Selection`, `Inventory`, `Settings` split into small components. Labels unchanged. `arcade.tsx` was left as is. | Done. |
| Mobile Local Versus | Two compact touch clusters (P1 left, P2 right). | Done in emulation; **physical devices still untested**. |

Content workflow: edit `tools/generate_content.py`, run it, then `python tools/build_manifest.py`, `npm run validate:assets` and `npm test`. [Balance](docs/BALANCE.md) · [Combat notes](docs/COMBAT_SYSTEM.md) · [Module map](docs/TECHNICAL_ARCHITECTURE.md)

Verification on this revision: `npm run typecheck` and `npm run lint` passed; `npm test` **87 passed** (3 files, including the new `tests/systems.test.ts`); `npm run build` passed (run from PowerShell — under Git Bash the lowercase `c:` working directory makes Vite's HTML proxy fail, unrelated to the code); `npm run validate:assets` **254 assets PASS**. `npx playwright test` **19 of 19 browser scenarios passed in 4.6 minutes**, including the new offline launch (`tests/e2e/offline.spec.ts`) and the move-list check using the new names Peupeuh Gancang / Gebug Maung. Codebase Memory re-indexed after the work (fast mode, 1,509 nodes, 4,381 edges).

Open items not fixable in code: the user still needs to review the KDM costume "Dinas Gubernur" and the super name "MODARR SIA!!!" against AGENTS.md (a real sitting official, no political or endorsement content) and to verify rights before any public release. Physical iOS/Android, controller hardware and real-device FPS remain unverified.

## Implemented milestones

| Milestone | Implementation and evidence |
| --- | --- |
| M1 · Scaffold | Vite, React, Tailwind, Zustand, Zod, Phaser, Vitest and Playwright are pinned with a lockfile. The content registry validates stable IDs, costumes, assets, hit intervals, cancels and combo references at boot. |
| M2 · Simulation | One 60 Hz, seeded, engine-independent core drives two fighters. Startup, active frames, recovery, hitstop, defense, throws, buffs, projectiles, targeted strikes, juggle cap, rounds and CPU difficulty have command-driven tests. All eight named routes have verified damage and hit counts. [Balance evidence](docs/BALANCE.md) |
| M3 · Arena | One Phaser host renders the 640×360 five-layer arena, registered sprite strips, HUD, pooled effects, confirmed super cut-ins and reduced-motion subtitles. Keyboard, touch and two standard controller slots feed the same simulation. Blur, rotation and scene teardown clear input. |
| M4 · Screens and economy | Indonesian menus connect fighter/stage selection, VS, single-player and local two-player fights, training, results, rematch, settings, collection and shop. Purchases and match rewards use the versioned local repository with recovery and bounded receipts. Adventure was locked at this milestone; Phase 1 opened on 12 December (see above). |
| M5 · Presentation and QA | All eight costumes use production sprites and matching portraits. Desktop and landscape browser evidence covers the menu, fighters, VS, active arena, super, results and shop. The mobile result fits the score, currency award and rematch controls on the same screen. [QA record and captures](docs/QA.md) |

## Independent fighter selection

The player and opponent arrows each update a single side. Selecting Zeus as Player 1 from the default Quick Fight lineup leaves Zeus selected for the CPU, including its costume preview and technique. Both players can use the same fighter from their first selection.

Typecheck, lint, the production build, all 66 unit tests and 253 asset validations passed. All 18 Playwright scenarios passed in 5.3 minutes, including a complete Zeus versus Zeus Quick Fight with both fighter IDs verified in the match receipt. [Selection capture](docs/qa/quick-fight-mirror.png)

## Prabu Siliwangi, shop icons and first paint

Prabu is the third playable fighter, unlocked on existing and new profiles. Mahkota Pakuan is the starter costume. Senapati Pakuan costs 300 coins and has its own headwrap, jacket, shoulder armour and animations. Each costume shares its selection portrait with the HUD, VS, super and result screens. Prabu has five specials, a four-hit super and three selectable techniques. [Balance](docs/BALANCE.md) | [Costume artwork](references/review/prabu-all-states.png)

The shop now uses a garment and a sword for its two category buttons. Both have accessible names, tooltips and pressed states. Static HTML paints the centered title, maung icon and loading indicator before scripts arrive. React uses the same layout and reports asset progress as it loads the menu. [First paint](docs/qa/first-paint.png)

Verification passed strict TypeScript, ESLint, 66 unit tests, production build, 253 asset validations and 18 browser scenarios in 5.2 minutes. The packer checked 1,296 cels on eight costumes. Chromium played a full Quick Fight as Prabu, confirmed his super in both outfits and verified the shared portrait. A separate mobile shop check purchased and equipped Prabu's paid costume and techniques after reload. [QA evidence](docs/QA.md)

## Shop techniques and fighter loadouts · 11 December

The selected fighter's name is plain text between the previous and next buttons for each side. The name announces roster changes to assistive technology. Browser tests now navigate with the arrows for CPU, training and local mirror matches.

Each side now shows its equipped technique and opens a native modal containing the three visual cards. Closing the modal with Escape or Tutup keeps that player's selection. A single press equips an owned technique. Locked cards show their shop price. A fresh-profile browser check verified visible cards, locked purchases and matching card rows at 390×844, 844×390 and 1280×720. [Phone capture](docs/qa/technique-picker-mobile.png)

For the direct card selection revision, strict typecheck, lint, production build, 201-asset validation, 56 unit tests and all 16 browser scenarios passed. The browser suite completed in 5.1 minutes.

The subsequent modal revision passed the same checks, with 16 browser scenarios in 5.5 minutes. The purchase-to-combat case also checks Escape, restored keyboard focus and independent picks in a mirror match.

The shop has separate costume and technique categories. KDM and Zeus each have one free technique, one 150-coin strike and one 400-coin three-hit combo. The selection cards show the equipped costume performing the attack. Both sides choose independently, including mirror matches. Purchased techniques and the last preferred technique per fighter are saved locally. The match config records each side's choice through rounds and rematches.

Combat, CPU, touch shortcuts, move lists and the arena renderer resolve the same equipped move. The physical command is facing-relative `214+H`. Training tests measure 85, 155 and 216 HP of damage against a stationary opponent. Existing v1 profiles gain both free starters when read. [Balance and technique names](docs/BALANCE.md) · [Shop](docs/qa/technique-shop.png) · [Mobile picker](docs/qa/technique-picker-mobile.png)

The technique revision passed strict TypeScript, lint, 56 unit tests, Vite production build and the 201-entry asset validation. All 16 end-to-end scenarios passed in 4.4 minutes. The new browser case purchases both KDM techniques, equips one side of a mirror match and lands the paid combo in Training after reloading. Landscape shop and portrait picker captures were reviewed. [QA record](docs/QA.md)

## Visual acceptance

- **KDM · USER_APPROVED within the reviewed scope.** The user approved the face and iket on the original canonical sheet with “Setujui sebagai acuan”. On the unlabeled portrait and native-size idle, the user answered “Keduanya saya kenali”. Codex reviewed the full costume and pose sets against that model. [KDM evidence](references/ART_LOG.md)
- **Zeus · REFERENCE_REVIEWED.** An original bearded Olympian model is consistent across the three costumes. The initial image-tool rate limit was resolved. Dedicated original normal and special atlases now join the movement atlas for both fighters. [Zeus contact sheet](references/review/zeus-all-states.png)
- The final assets contain **192 animation strips, 1,296 transparent cels and eight shared chest-up costume portraits**. Each 128×128 frame registers at (64,112). Runtime move timing and hitboxes are independent of artwork. The 156 starter character files are archived in [the original backup](references/starter-characters-v1.zip). Research photographs stay outside the shipping game.
- `tools/pack_fighters.py --pack --check` reconstructs the strips with Pillow 11.3.0. Run `python tools/build_manifest.py` afterward. The historical `tools/generate_assets.py` recreates starter art and should be run only in a separate project copy. [Source credits, approvals and briefs](references/ART_LOG.md)

## Costume and HUD revision

KDM now wears Dinas Gubernur or Seragam Linmas (formerly Loreng TNI, see the 12 December costume note) alongside Pangsi Putih. Zeus now has Hoplites Perunggu and Jubah Badai alongside Olympian Gold. Both paid slots retain their original IDs and prices for existing saves. The packer reads a chest portrait and three edited pose sheets per alternate outfit from the corresponding reference folder. Combat uses the registered animation timing and simulation geometry. The HUD samples a face crop of the selection texture once per skin. The selected KDM master remains the source for Pangsi Putih. [Packed costume comparison](references/review/costumes.png) · [Live HUD capture](docs/qa/kdm-hud.png)

## December 10 revision

Collection now equips owned costumes from fighter wardrobes. The shop shows four animated costume cards with filters, prices and coin shortfalls. The fighter screen previews the six costumes, continues via **Lanjut** to a single-arena carousel with arrows, keyboard navigation and horizontal swiping. Quick Fight difficulty is selected on the venue screen. The supplied KDM portrait is sampled onto the arcade pixel grid. Fighter selection, VS, collection, results, HUD and cut-ins share one 208×154 PNG per costume. Every menu and result screen uses one looping menu.mp3 player. Entering combat releases it. Fighter-specific selection cues have been removed. The new playable Olympus stage uses a 640×360 indexed sanctuary painting and a separate marble floor.

Rebuild the stage with `python tools/pack_olympus.py` and selection art with `python tools/pack_fighters.py --selection`. Refresh the manifest after packing. [Olympus fight](docs/qa/olympus-fight.png) · [Shop](docs/qa/shop-desktop.png) · [Collection](docs/qa/collection-desktop.png)

The shared menu design uses stepped arcade borders and locally bundled Press Start 2P headings. Its SIL Open Font License is included in `public/licenses/PressStart2P-OFL.txt`.

## Verification

For the four replacement outfits and the HUD crop, typecheck, lint, all 48 unit tests, the production build and the 201-asset manifest validation passed. The packer verified 972 cels, six portraits and distinct per-costume silhouettes. One browser capture initially missed its scheduled Playwright clock pause. After increasing the lead time before training input, all 15 browser tests passed in 4.1 minutes, including confirmed supers in every costume and ten consecutive rematches.

Three targeted browser cases passed again in 1.6 minutes. Both Quick Fights verified active MP3 playback and the shared costume portrait on the results page. Navigation from Collection through VS reused one music player.

The selection cards use dedicated chest-up portraits with both shoulders fully drawn. All six costume images have at least eight transparent columns at each side and meet the card baseline at the chest. The packer can recreate them independently with `python tools/pack_fighters.py --selection`. [Desktop selection](docs/qa/select-desktop.png) · [Portrait selection](docs/qa/select-portrait.png)

The arena uses five layers and a 112-color scene. Training records physical key presses at the input adapter. The command list uses current bindings and facing, with a separate touch guide. A browser regression exercises D/L/J, jab/heavy labels, both fighter slots and a mirror choice. [Arena](docs/qa/hit-native.png)

- Windows 11 Pro x64, Node.js 24.13.0, npm 11.6.2, Python 3.9.5, Chromium headless 159.0.8154.6. Runtime and tooling pins include Phaser 3.90.0, TypeScript 5.9.3, React 19.2.7, Vite 7.3.7, Tailwind 4.3.5, Zustand 5.0.14, Zod 3.25.76, Vitest 3.2.7 and Playwright 1.65.1.
- `npm run typecheck`, `npm run lint`, `npm test` (**48 passed**), `npm run build`, `npm run validate:assets` (**201 verified assets**) and `python tools/pack_fighters.py --check` (**972 cels and six selection portraits**) passed. The Phaser chunk is approximately 332 kB gzipped and triggers Vite's size advisory.
- The fifteen production-browser cases passed in 4.5 minutes, including menu MP3 playback after leaving a fight and touchscreen arena navigation. The shipped KDM portrait derives from the user-selected chest-up source. The suite covers chest-up selection previews at four viewport sizes, real CPU matches with both fighters, all six costume-specific super portraits, D/L/J keyboard feedback, simultaneous touch at 844×390 and 740×360, two simulated gamepads and ten consecutive rematches using the Canvas fallback. Eleven separate receipts survived without a duplicate arena or currency gain in Local Versus. A loaded training session completed a confirmed Zeus super while offline.
- Two earlier interaction tests depended on elapsed wall time and could attack before the fighters met on a busy renderer. They now wait for the actual simulated phase and distance. A frozen browser clock captures the confirmed super while its portrait is visible. The accessible combat summary reports phase, distance and the cut-in caption alongside HP and meter.
- Codebase Memory MCP indexed the starter before implementation (498 nodes, 716 edges). When its transport closed mid-project the installed MCP CLI refreshed the graph. Native MCP access was restored. The graph identifies `openArena` as the inbound production caller of `CombatCore`. Exact source, read-only state and generated-asset metadata were checked directly.
- After the chest-up selection revision, the full Codebase Memory index contained 1,006 nodes and 2,567 edges. It reported zero partially parsed or skipped source files.

## Run, distribute and resume

1. For local play use `npm ci` and `npm run dev`. Open the localhost address printed by Vite. The [README](README.md) includes both players' commands and a starter combo.
2. For static distribution serve the contents of `dist/` produced by `npm run build`. Check public/commercial rights for the name and likeness before publishing. The project has local virtual currency and single-browser storage.
3. For future changes read `AGENTS.md`, `MASTER_PROMPT.md`, the relevant reference documents and the current QA matrix first. Update the JSON, source, assets, tests and handoff together when a registered move, costume or stage changes.
4. Physical Safari/iOS, physical Android devices, controller hardware and device-specific frame rates remain unverified. Chromium emulation covers the tested landscape layouts and browser adapter behavior. A production service worker now caches the shell and bundles and caches other assets on first use; see the 12 December section.
