# Product requirements — v0.1

## Product promise
A fast, satisfying 2D arcade fighting game that runs from a web link, for players who like retro fighting and Sundanese fantasy. Indonesian primary UI, optional English strings organized for future translation. Single browser session, no sign-in. KDM is fictionalized as a fantasy guardian; story premise of protecting fictional people from fictional villains belongs to future Adventure mode. No claim about real actions or statements.

## P0 feature set
| Feature | Requirements |
|---|---|
| Boot | Show progress; asset failure retry; no white screen |
| Main menu | Quick Fight, Local Versus, Training, Collection, Skin Shop, Settings, Adventure locked |
| Fighter select | KDM & Zeus unlocked; portraits, move style, skin preview; mirror match allowed |
| Stage select | Tatar Pasundan unlocked; future stages via registry; no fake inaccessible roster names |
| Versus | Short skippable intro, two portraits and names; fight starts only once |
| Fight | Best of three, 99 seconds, HP/meter, round dots, timer, hit counter, pause, rematch |
| Quick fight | CPU selectable Easy/Normal/Hard; difficulty affects decisions, not hidden stat buffs |
| Local versus | 2 keyboard layouts or supported gamepads; mobile single-player/training touch; mobile local versus may require external controllers and must be clearly labeled |
| Training | Infinite timer, health/meter refill toggles, idle/guard/jump dummy, reset positions, input history, hitbox debug, command list; no rewards |
| Shop | Starting 150 coins; four purchasable skins; confirmation, insufficient funds state, equip owned item, no real money |
| Result | Winner, rounds, KO/timeout reason, coin award, rematch/change fighter/main menu |
| Settings | Master/music/SFX, mute, touch layout/scale, key bindings, reduced motion, CRT toggle, reset save confirmation |
| Persistence | Versioned profile, owned/equipped skins, settings, wins/losses/draws and bounded history; graceful storage failure |

## UX principles
Fast menu navigation by keyboard/touch/gamepad where implemented, always visible back button, clear selected/focus states, no dead ends. On first tap unlock audio and show basic controls. Match command list must display actual registered moves. Portrait mode show rotate suggestion only during fight; preserve state and offer return to menu. Never obstruct timer or fighters with touch controls; use safe zones, test narrow landscape. No hover-only interactions. 44 CSS px minimum targets where practical. Provide high contrast, reduced motion, readable labels, mute, independent sliders.

## Economy
Initial 150 coins. Quick Fight CPU match completion: win +100, loss +25, draw +40, no reward on quit; local versus and training zero (avoid farming). All prices in content/skins.json; only cosmetics. Award exactly once using unique match ID with idempotent settlement. Result uses persisted receipt; save failure shows warning and retry, no false successful purchase. No account/leaderboard. Reset confirmed with clear loss warning.

## Non-goals / later
Adventure, quests, online multiplayer, anti-cheat, ranked leaderboard, server storage, cloud saves, real payments, more roster and arenas, voice acting. Provide typed Mode interface and feature flag; no unnecessary placeholder systems. Preserve extension boundaries without speculative complex infrastructure.

## Mandatory art acceptance
Final character art must meet docs/CHARACTER_LIKENESS.md, including recognizable KDM likeness, consistent original Zeus design and continuity across all skins, animations and UI portraits. Playable P0 engineering can pass with provisional art, but the final visual gate must be separately reported as incomplete until reviewed. Do not claim an art approval that has not occurred.
