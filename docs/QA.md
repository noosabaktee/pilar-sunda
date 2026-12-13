# PILAR SUNDA v0.1 — verification record

Testing took place on Windows on 9–11 December 2026. The browser cases run against the statically built game served by Vite preview. Chromium headless reported version 159.0.8154.6. Desktop captures use a 1280×720 viewport. Landscape touch captures use 844×390 or 740×360 CSS pixels with a device scale factor of one.

## KDM Linmas uniform | 12 December 2026

The release replaces one shared selection portrait and 24 animation strips. Each of the 36 source poses sits inside its packing cell with a transparent gap around adjacent poses. The packer checked the frame baseline, binary transparency and portrait margins. Manifest comparison against the previous Linmas build found exactly 25 changed asset hashes, all in the same costume folder.

Chromium displayed the selected uniform in Training at 1280 by 720 and 844 by 390. The confirmed super uses the same green-shirt portrait as character selection and the HUD. [Selection](qa/linmas-selection.png) | [Desktop arena](qa/linmas-fight-desktop.png) | [Landscape arena](qa/linmas-fight-mobile.png) | [Super](qa/supers/kdm-wengi-pajajaran.png)

## Adventure Phase 1 · 12 December

Typecheck, lint, 116 unit tests (4 files), production build, 262-asset validation and 20 Playwright scenarios (5.6 min) passed. `tests/e2e/adventure.spec.ts` dismisses the fiction notice, opens the map, plays the Prolog market walk (dialogue reveal, walking with D, talking with J, leaving through the exit, +30 coins), starts the tutorial fight after skipping its scene, checks the story status line and the quit warning, and confirms the map tick. It also checks the music on each screen: `daily.mp3` on the walk, `menegangkan.mp3` on the tutorial, no HTML music during the fight, `menu.mp3` back on the map.

A one-off visual tour (not kept) captured the sky crack, the wangsit fade, the five pillars, the forest grading, the Senapati close-up and the karaton walk. The talking distance was widened afterwards and recaptured. No automated test wins a story fight, so the outro scenes, possession effect and relic award are covered by unit tests and that tour only.

Revision after the user's review: the map is now a painted pixel map with markers, and the run goes from the lembur summary straight into the tutorial node through **Lanjut**. The 20 Playwright scenarios passed again in 5.8 minutes with 263 validated assets. A temporary capture checked the map at 1280×720 and 844×390 (names hidden, signs shortened) and the RONDE 1 · 3‑2‑1 banner in Quick Fight; it was deleted afterwards. [Map](qa/adventure-map.png) | [Scene](qa/adventure-scene.png) | [Walk](qa/adventure-lembur.png) | [Dialogue](qa/adventure-dialogue.png) | [Fight](qa/adventure-fight.png)

KO call and playtest mode: typecheck, lint, 119 unit tests, 264-asset validation and the production build passed. A separate build with `VITE_TEST_TOOLS=true`, `VITE_TEST_NODE=babak1-5`, `VITE_TEST_UNLOCK_ALL=true` and `VITE_TEST_ENEMY_HP=1` was driven by a temporary Playwright spec: the MODE UJI badge listed the three shortcuts, the game opened the Senapati node directly, one hit won the round, the outro and chapter end played, and the summary showed the "not saved" note and "Babak I · Pilar Ditanam selesai." The spec and build were deleted. Afterwards the normal suite passed 20 of 20 Playwright scenarios in 5.2 minutes.

## Adventure Babak II · 13 December

Typecheck and lint clean; 126 unit tests passed; 718-asset validation (24 costumes) and the packer check passed; production build passed (PowerShell). The full Playwright run passed **20 of 20 in 7.3 minutes** (map: two chapters still *Segera hadir*; arcade scenarios skip the story-only fighter Nyi Sekar).

In-game check with temporary playtest builds (`VITE_TEST_NODE` = babak2-1, babak2-2, babak2-5, babak2-6, port 4180, deleted capture spec): the Babak II card, narration and the lembur with Pejuang and Pengungsi; Nyi Sekar against Serdadu Kompeni with the rifle round mirrored towards her; the escort ending on **BERTAHAN!** and a cleared node (escort temporarily shortened to 10 s for the capture; the screenshot's title says so); the boss fight's possession banner, Vos's outro, the Bandung Lautan Api fact card, the explosion and the chapter end (Vos temporarily easy, enemy HP 1). All temporary edits were reverted and the normal bundle rebuilt. A core simulation put Sekar's survival time against the CPU level with Prabu and KDM; the escort was then set to the serdadu's easy level and the unit gates rerun. [Lembur](qa/adventure-babak2-lembur.png) · [Rifle round](qa/adventure-bullet.png) · [Escort survived](qa/adventure-escort-survived.png) · [Vos possessed](qa/adventure-vos-possessed.png). The user has not yet reviewed Babak II.

## Adventure cast, projectiles and painted arenas · 13 December

Typecheck and lint clean; 123 unit tests passed; 572-asset validation and the packer check (19 costumes, distinct silhouettes) passed; production build passed (PowerShell). The full Playwright run passed **20 of 20 in 5.2 minutes**; the stage-select scenario now expects Pasar Malam after Olympus.

In-game check with temporary playtest builds (`VITE_TEST_NODE` = babak1-3, prolog-2, babak1-4, babak1-1, scenes skipped, served on port 4180) and a deleted capture spec: Leuweung Sagara, Pasar Malam, Gerbang Perbatasan and the Karaton Pakuan lembur render with their layers; Pemanah Kala's arrow and Admin Judol's notification card fly mirrored towards the left-hand fighter; the lembur NPCs wear their drawn costumes. The production bundle was rebuilt without test settings afterwards. [Arenas in game](qa/adventure-painted-arenas.png) · [Arrow in flight](qa/adventure-arrow.png). The user has not yet reviewed the look.

## Gameplay and maintainability revision · 12 December

Typecheck, lint, 87 unit tests (core, profile, systems), production build, 254-asset validation and 19 Playwright scenarios (4.6 min) passed. New unit coverage: move-contract rejections, frame advantage vs. actual recovery, kombo meter cost, training record/playback with facing mirror, CPU dummy, CPU hard-vs-easy and determinism, MoveBook classification and HUD downsampling. New browser coverage: offline launch through the service worker.

## Independent roster navigation

A desktop keyboard check selected Zeus with the Player 1 arrow while the CPU already had Zeus. Both picks survived a visit to arena selection and back. The browser regression also previews a locked CPU costume, cycles Player 1 to the same fighter and checks that the CPU preview keeps its selection. The opposite arrow is covered by moving the CPU to Prabu while Player 1 stays on Zeus. [Quick Fight with two Zeus picks](qa/quick-fight-mirror.png)

## Technique shop and selection

The initial HTML shows a centered arcade loader with the maung icon, title and progress bar. Chromium intercepted the JavaScript requests and verified the styled screen before allowing React to start. The shop category buttons expose their names and selection state while displaying only the garment and sword icons. [Initial loading screen](qa/first-paint.png) · [Shop](qa/shop-desktop.png)

Each fighter panel opens a native modal showing the three technique cards. Escape restores focus to the opener. Selecting an owned card equips it and closes the modal. In a mirror match the browser selects a purchased combo on the first side and verifies that the second side still has its starter selected. The three-card row fits both the 390-pixel portrait and 844-pixel landscape viewport.

The shop shows the attack poses, price and total damage. The fighter picker keeps the equipped outfit for every pose. Both wide and portrait layouts were checked in Chromium. [Shop](qa/technique-shop.png) · [Fighter picker](qa/technique-selection.png) · [Landscape shop](qa/technique-shop-mobile.png) · [Portrait picker](qa/technique-picker-mobile.png)

Prabu completed a first-to-two Quick Fight and rematch. Training confirmed Auman Pajajaran in both costumes. A separate 844 by 390 Chromium check purchased Senapati Pakuan, Hentak Pakuan and Tri Lodaya for 850 coins in total, then reloaded the game and selected the saved costume and combo. [Fighter selection](qa/prabu-selection.png) | [Arena](qa/prabu-fight.png) | [Quick Fight result](qa/result-prabu.png) | [Mobile shop](qa/technique-shop-mobile.png)

## Reproduce the checks

The HUD capture shows the in-game crop of KDM's shared selection portrait. The costume comparison uses the shipped selection images and idle and heavy frames for all six outfits. The packer checks the transparency masks for the portrait, idle, heavy and super of each outfit against the other outfits for the same fighter. [HUD at desktop display size](qa/kdm-hud.png) · [Costume comparison](../references/review/costumes.png)

Run from the project root with the included lockfile. Node.js 24.13.0, npm 11.6.2, Python 3.9.5 and Pillow 11.3.0 were used for this record.

| Command | Result |
| --- | --- |
| `npm run typecheck` | Strict TypeScript passed. |
| `npm run lint` | ESLint passed for application and tests. |
| `npm test` | 66 passed across two files, including all nine equipped techniques and all eight named combo routes. |
| `npm run build` | Vite emitted the static client in `dist/`. It reports a size advisory for the lazily requested Phaser engine, about 332 kB compressed. |
| `npm run validate:assets` | 253 manifest entries matched the inventory, SHA-256 hashes, dimensions and registered references. The three fighters share one 208×154 pixel portrait per costume across screens. |
| `python tools/pack_fighters.py --check` | All 1,296 cels in 192 strips are visible, have binary alpha and meet the y=112 baseline. Each of the eight costumes passed the portrait margin and silhouette checks. |
| `npm run test:e2e` | All 18 production-browser scenarios passed in 5.3 minutes. The technique test buys two attacks, equips a combo on one side of a mirror match, reloads, executes the command and verifies the 216 HP change. Coverage includes touch swiping, keyboard and button wraparound, menu MP3 playback and costume-specific VS art. Install the test browser with `npx playwright install chromium`. |

The content generator was also executed in a temporary project. Parsed output matched all four checked-in JSON catalogs, including hitboxes and measured combo damage. A separate static-server check mounted `dist/` under `/jabar/arcade/`. Chromium loaded 175 HTTP responses and entered a playable training arena with zero HTTP or page errors. The local development server was also opened through fighter selection.

## Acceptance evidence

| ID | What was exercised |
| --- | --- |
| T01 | Fresh profile, starting 150 coins, three unlocked fighters, their preview art and two playable stages. The browser checks for failed menu resources. An intentionally aborted fighter image exercises the recoverable arena loader. |
| T02 | Complete Quick Fights with KDM, Zeus and Prabu Siliwangi use real movement and attack keys through the results screen. The pure simulator tests elapsed time, health fractions, five drawn rounds and seeded CPU matches at each difficulty. |
| T03 | A local Zeus mirror uses two independent keyboard layouts. Losing focus pauses the game. Returning clears held inputs. Separate browser input tests exercise both standard gamepad slots. |
| T04 | Each fighter's five specials and super are started through the registered command parser. Tests cover meter cost, projectile travel, dodging a telegraphed strike, counter whiff/recovery, expiring buffs and super confirmation after a partially blocked attack. |
| T05 | All eight named routes are played with relative directions and button edges. Tests assert both an uninterrupted hit count and total damage. [Results by combo](BALANCE.md) |
| T06 | Light-to-heavy phase boundaries, trades, single hits per index, guard heights, perfect guard and cooldown, throw tech and immunity, chip floor, hitstop, juggle limit, wakeup and hit-only cancels. |
| T07 | Browser Quick Fights settle once and retain the receipt across remount/reload. Repository tests exercise win, loss, draw, zero-reward modes, concurrent/repeated submissions, early-result rejection and bounds. Training exit bypasses settlement. |
| T08 | A funded shop fixture isolates the purchase case. The UI debits 300, equips Dinas Gubernur and reloads with 50 coins and the correct preview. Separate tests exercise earning currency, duplicate ownership and insufficient funds. |
| T09 | Invalid JSON is backed up when possible. Tests exercise older and future versions, failed writes, blocked storage, a visible session-only notice, save retry and cross-tab conflict protection. |
| T10 | Chromium dispatches concurrent touch contacts to the direction pad and attack key. The opponent loses HP at both landscape sizes. Rotation, pause, cancellation and position reset are exercised. |
| T11 | Training menu and commands, idle/guard/jump behavior, refill controls, debug boxes, position reset, infinite clock and no rewards. |
| T12 | Adventure is disabled and labeled *Segera hadir*. Playwright visits menu, collection, settings, shop, both selections, skippable VS, pause, quit confirmation, results and rematch. |
| T13 | Audio instrumentation tracks playing menu elements and Web Audio sources in combat. The suite checks user-gesture activation, a single track on returning to the menu and mute persistence. A separate case exercises music volume persistence and a reduced-motion super in a loaded offline match. |
| T14 | Typecheck, lint, unit tests, asset validation and production build run from package scripts. Browser cases load production assets under HTTP. |
| T15 | Two simulated standard gamepads and repeated local rematches exercise the browser adapter. The stress case starts eleven matches, including ten rematches, and checks for one arena during play, no arena after results, distinct receipts and zero currency gain. It also exercises rendering on a device without WebGL. Real controllers and physical Safari/iOS or Android devices remain unverified. |

The Zeus Quick Fight case selects Olympus. The wardrobe test covers insufficient funds, confirmed purchase, equip and persistence. [Olympus in play](qa/olympus-fight.png) · [Collection](qa/collection-desktop.png) · [Arena and difficulty](qa/stage-desktop.png)

## Captures

Three targeted browser cases passed again in 1.6 minutes. Both Quick Fights verified active MP3 playback and the shared costume portrait on the results page. Navigation from Collection through VS reused one music player.

| Screen | Desktop | Landscape mobile |
| --- | --- | --- |
| Menu | [1280×720](qa/menu-desktop.png) | [844×390](qa/menu-mobile.png) |
| Fighter selection | [1280×720](qa/select-desktop.png) | [844×390](qa/select-mobile.png) |
| Versus | [1280×720](qa/vs-desktop.png) | [844×390](qa/vs-mobile.png) |
| Fight | [Quick Fight](qa/fight-desktop.png) | [Opening stance](qa/fight-mobile.png) · [844×390](qa/fight-mobile-844.png) · [740×360](qa/fight-mobile-740.png) |
| Results | [1280×720](qa/result-desktop.png) | [844×390](qa/result-mobile.png) |
| Shop | [1280×720](qa/shop-desktop.png) | [844×390](qa/shop-mobile.png) |

The training captures show the confirmed KDM super, collision boxes, and the same feature with reduced motion for Zeus. [KDM cut-in](qa/super-desktop.png) · [Debug view](qa/training-debug-desktop.png) · [Zeus reduced-motion subtitle](qa/super-reduced-desktop.png)

A separate capture uses an actual 640×360 canvas displayed at 1:1. The heavy kick is held in hitstop with the forward hitbox, both hurtboxes and the characters' planted feet visible. The enlargement repeats each source pixel into a 3×3 block. [Native arena frame](qa/hit-native.png) · [Nearest-neighbor 3×](qa/hit-native-3x.png)

The user reviewed the KDM model and recognized the unlabeled portrait and small sprite. The canonical sheets and costume/pose contact sheets are filed separately from browser results. [Art review and source credits](../references/ART_LOG.md)

Each of the eight costumes was independently selected, verified in the VS screen and carried into a real confirmed super in training. The capture checks the caption and the painted banner on the same Chromium frame. The reference sheet below shows the original six KDM and Zeus costumes. Prabu has separate captures for [Mahkota Pakuan](qa/supers/prabu-default.png) and [Senapati Pakuan](qa/supers/prabu-senapati.png). [All six in-game cut-ins](qa/super-costumes.png)

The fighter selection regression decodes the two default matchup portraits and checks their containment, alignment to the bottom of the card, clearance from text and opponent mirroring at 1280×720, 740×360, 390×844 and 320×568. The asset check verifies transparent headroom and at least eight transparent pixels to either side of the shoulders in all eight costumes. [Portrait selection at 390×844](qa/select-portrait.png)

The input regression sends physical D, L and J edges and checks the training history reads **D · L · J**. It also checks that the move list renders J for jab and L for heavy. Unit cases cover remaps and left-facing commands. The stage preview and active fight now use the detailed five-layer courtyard. [Arena preview](qa/stage-desktop.png)

Live development-server captures also document the reported keyboard sequence and the corresponding KDM move list. [D · L · J on the HUD](qa/input-desktop.png) · [Registered keyboard commands](qa/commands-desktop.png)

## Verification limits

These are local browser and simulation results. Physical keyboard rollover, gamepad hardware, real mobile frame timing and Safari playback require device testing. The 60 Hz clock describes the simulation. This run did not measure physical-device FPS. The project supports local matches with assets already loaded. Since 12 December a production service worker caches the shell and bundles; `tests/e2e/offline.spec.ts` reopens the menu and a Training arena with the network disabled after one online visit (Chromium only). The other specs block service workers so they always load from the network.
