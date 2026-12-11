# PILAR SUNDA v0.1 — verification record

Testing took place on Windows on 9–11 December 2026. The browser cases run against the statically built game served by Vite preview. Chromium headless reported version 159.0.8154.6. Desktop captures use a 1280×720 viewport. Landscape touch captures use 844×390 or 740×360 CSS pixels with a device scale factor of one.

## Technique shop and selection

Each fighter panel opens a native modal showing the three technique cards. Escape restores focus to the opener. Selecting an owned card equips it and closes the modal. In a mirror match the browser selects a purchased combo on the first side and verifies that the second side still has its starter selected. The three-card row fits both the 390-pixel portrait and 844-pixel landscape viewport.

The shop shows the attack poses, price and total damage. The fighter picker keeps the equipped outfit for every pose. Both wide and portrait layouts were checked in Chromium. [Shop](qa/technique-shop.png) · [Fighter picker](qa/technique-selection.png) · [Landscape shop](qa/technique-shop-mobile.png) · [Portrait picker](qa/technique-picker-mobile.png)

## Reproduce the checks

The HUD capture shows the in-game crop of KDM's shared selection portrait. The costume comparison uses the shipped selection images and idle and heavy frames for all six outfits. The packer checks the transparency masks for the portrait, idle, heavy and super of each outfit against the other outfits for the same fighter. [HUD at desktop display size](qa/kdm-hud.png) · [Costume comparison](../references/review/costumes.png)

Run from the project root with the included lockfile. Node.js 24.13.0, npm 11.6.2, Python 3.9.5 and Pillow 11.3.0 were used for this record.

| Command | Result |
| --- | --- |
| `npm run typecheck` | Strict TypeScript passed. |
| `npm run lint` | ESLint passed for application and tests. |
| `npm test` | 56 passed across two files, including six command-driven checks of technique damage and a legacy-save purchase and equip check. |
| `npm run build` | Vite emitted the static client in `dist/`. It reports a size advisory for the lazily requested Phaser engine, about 332 kB compressed. |
| `npm run validate:assets` | 201 manifest entries matched the inventory, SHA-256 hashes, dimensions and registered references. Both fighters use 208×154 pixel portraits. |
| `python tools/pack_fighters.py --check` | All 972 cels in the 144 animation strips are visible, have binary alpha and meet the y=112 baseline. |
| `npm run test:e2e` | All 16 production-browser scenarios passed in 4.4 minutes. The technique test buys two attacks, equips a combo on one side of a mirror match, reloads, executes the command and verifies the 216 HP change. Coverage includes touch swiping, keyboard and button wraparound, menu MP3 playback and costume-specific VS art. Install the test browser with `npx playwright install chromium`. |

The content generator was also executed in a temporary project. Parsed output matched all four checked-in JSON catalogs, including hitboxes and measured combo damage. A separate static-server check mounted `dist/` under `/jabar/arcade/`. Chromium loaded 175 HTTP responses and entered a playable training arena with zero HTTP or page errors. The local development server was also opened through fighter selection.

## Acceptance evidence

| ID | What was exercised |
| --- | --- |
| T01 | Fresh profile, starting 150 coins, both unlocked fighters, their preview art and two playable stages. The browser checks for failed menu resources. An intentionally aborted fighter image exercises the recoverable arena loader. |
| T02 | Complete Quick Fights with KDM and Zeus use real movement and attack keys through the results screen. The pure simulator tests elapsed time, health fractions, five drawn rounds and seeded CPU matches at each difficulty. |
| T03 | A local Zeus mirror uses two independent keyboard layouts. Losing focus pauses the game. Returning clears held inputs. Separate browser input tests exercise both standard gamepad slots. |
| T04 | Each fighter's five specials and super are started through the registered command parser. Tests cover meter cost, projectile travel, dodging a telegraphed strike, counter whiff/recovery, expiring buffs and super confirmation after a partially blocked attack. |
| T05 | All seven named routes are played with relative directions and button edges. Tests assert both an uninterrupted hit count and total damage. [Results by combo](BALANCE.md) |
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

Each of the six costumes was independently selected, verified in the VS screen and carried into a real confirmed super in training. The capture checks the caption and the painted banner on the same Chromium frame. The reference sheet below extracts a strip from each original screenshot. [All six in-game cut-ins](qa/super-costumes.png)

The fighter selection regression decodes each chest-up portrait and checks its containment, alignment to the bottom of the card, clearance from text and opponent mirroring at 1280×720, 740×360, 390×844 and 320×568. The asset check verifies transparent headroom and at least eight transparent pixels to either side of the shoulders in all six costumes. [Portrait selection at 390×844](qa/select-portrait.png)

The input regression sends physical D, L and J edges and checks the training history reads **D · L · J**. It also checks that the move list renders J for jab and L for heavy. Unit cases cover remaps and left-facing commands. The stage preview and active fight now use the detailed five-layer courtyard. [Arena preview](qa/stage-desktop.png)

Live development-server captures also document the reported keyboard sequence and the corresponding KDM move list. [D · L · J on the HUD](qa/input-desktop.png) · [Registered keyboard commands](qa/commands-desktop.png)

## Verification limits

These are local browser and simulation results. Physical keyboard rollover, gamepad hardware, real mobile frame timing and Safari playback require device testing. The 60 Hz clock describes the simulation. This run did not measure physical-device FPS. The project supports local matches with assets already loaded. It does not install an offline shell or service worker.
