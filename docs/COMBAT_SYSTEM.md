# Combat system — reference contract (60 ticks/s)

## Input

The numeric directions and L/M/H below are the internal arcade notation. The keyboard move list expands them into physical bindings for the selected fighter's current facing. Training displays the keys pressed at the input adapter, including remapped keys, in chronological order. Touch and gamepad input use their control labels. The command parser and replay record retain the original notation and button masks.
Numpad notation relative to facing: 6 forward, 4 back, 2 down, 8 up, 236 quarter-circle forward, 214 back, 623 dragon motion; 1/3/7/9 diagonals. Facing follows opponent when neutral, lock facing during attack startup/active/recovery and airborne action where appropriate. Normalize direction history at capture, not after cross-up. Input window 24 ticks, button buffer 6 ticks; accept ordered directional transitions including reasonable diagonal shortcut (document exact parser), prioritize S, throw, special, then normal. Consume command once; no repeat on held button except movement. Mobile quick special controls can dispatch equivalent command events, obeying same rules and meter; do not simulate fake keyboard events. Provide actual motion and shortcut choice.

| Control | P1 | P2 |
|---|---|---|
| Move / crouch / jump | A D S W | arrows |
| Light / medium / heavy | J K L | Numpad 1/2/3 (fallback F G H) |
| Guard | I | Numpad 0 (fallback R) |
| Super | U | Numpad 5 (fallback T) |
| Throw | L+M attacks together | same |
| Pause | Escape | Escape |

P2 fallback F/G/H (for L/M/H), R for guard, T for super with arrows avoids P1 conflicts. **Do not enable conflicting bindings.** `L` notation means Light, not physical keyboard L. Support remapping and show actual labels. Touch D-pad with diagonals + L/M/H/G/S buttons and compact special selector or two shortcut slots; independent pointer IDs. Local versus keyboard rollover may limit simultaneous inputs; note hardware limitation. Controller standard mapping and optional second gamepad.

## Simulation
Core state: idle, walk, dash, crouch, jump, attack, block, hitstun, knockdown, getup, KO, round freeze. Tick order: collect inputs, resolve commands and facing, advance phases, integrate positions, solve pushboxes/world boundaries, spawn active hitboxes/projectiles, collect hits from immutable same-tick snapshot, resolve trades simultaneously, apply damage/stun/knockback/meter, evaluate KO/timer, emit events. Phase semantics: ticks [0,startup) no hit; [startup,startup+active) active; recovery afterward. A move instance hits each target once per hit index; multi-hit uses hitOffsets (0-index within active). Freeze hitstop 4 light / 6 medium / 9 heavy / 10 special / 12 super, freeze gameplay clock and combat motion during hitstop, collect buffer inputs; cinematic presentation freeze is bounded and skippable per settings without changing damage. Never tie phase to sprite fps.

## Geometry
Coordinates: arena x 36..604, feet at y=282, x increases right; airborne y decreases. Box arrays [offsetX,offsetY,width,height] relative to feet; mirror x offset correctly. Ground hurtbox and pushbox in content; derive posture-specific boxes and explicit per-active hitboxes for normals/specials. Reach is initial horizontal distance from fighter feet to far edge, not final box width; define near offset ~12 and height by level: mid y=-75..-22, low y=-22..0, overhead/air y=-100..-40; tune against art. Projectiles have own dimensions and lifetime, no ghost hits. Targeted Zeus strike locks target x at telegraph start within distance, visible telegraph, punishable and avoidable. Pushbox stops overlap except permitted cross-up; clamp and resolve wall collisions without teleport.

## Damage & defense
HP initial 1000 KDM, 1050 Zeus. Meter 0..100 per fighter; gain on normal hit +8, special hit +10 once/move, blocked +3 attacker/+4 defender, receiving damage +5 once/move; cap. Super cost 100 at accepted start (whiff consumes); buff cost 25. Damage scale per combo hit max(0.35,1-0.10*(hitIndex-1)), round down; buff multiplier from content; split total damage over multi-hits with deterministic remainder. No chip KO for MVP (floor 1 HP on block). Normal moves no chip. Guard button held blocks mid, stand guard blocks overhead, crouch guard blocks low, not both. Throws bypass guard, require close grounded range and throw immunity for 15 ticks after wakeup/hitstun; throw tech on L+M within 6 ticks if eligible. Perfect guard when guard edge within previous 3 ticks; zero chip, reduce blockstun by 4, cooldown 20 ticks. Counter stance only triggers against eligible incoming strike during active frames, not throw/projectile unless designed; otherwise recover punishable; prevent recursive counters. Counter-hit bonus 10% only if struck during startup; avoid double damage in trades. Juggle: max 3 airborne follow-up move instances, then knockdown and wakeup invulnerability; gravity/launch limits; no infinite loops. Knockdown 35 ticks, getup 15, no free hit. On double KO both lose round (replay if needed), no infinite rematches: after 5 total rounds tied declare draw. Timeout compares HP fraction (cross multiplication), ties draw round. Best of 3 first to 2 wins; match ID unique. Pause freezes all gameplay and timer.

## Cancels and combos
Normal chain L -> M -> H; cancel lists in content are allowlists on confirmed hit only. Cancel window opens at final successful hit and remains through min(10 ticks, remaining recovery + active); special into super on final hit if listed. Cancel bypasses remainder recovery, not startup of next move. Buffer can queue during hitstop. Combo valid when next hit occurs while previous hitstun/launch is still active, otherwise reset. Multi-hit applies sufficient hitstun to bridge internal gaps. For super confirm after launch, implement vertical hit region and verify legitimate timing; do not teleport enemy. Content combo expectedHits are targets, not observed results. Test using exact input sequences (not direct forcing state), adjust reach/stun/cancel or expected counts if necessary and document. Guard/whiff do not allow free hit-confirm cancels. Combo damage target typical 15–35% HP without super, 35–55% with super after scaling; no guaranteed touch-of-death.

## CPU
Seeded FSM states: approach, retreat, guard, poke, punish, special, recover. Easy reaction 18–30 ticks with mistakes; Normal 10–18; Hard 6–12, still obeying buffer/commands, range and cooldowns. No reading future input, no bonus damage/HP, no frame-perfect universal blocking. Use delayed observed snapshots and same input interface. Zeus zones, KDM closes distance and punishes. Training dummy scripted via same input, no rewards.

## Cinematic
Only on confirmed super hit: 24–36 ticks bounded presentation freeze (or shorter reduced-motion option); portrait, callout, darkened background, special FX, sound. Core determines result independent of effects. On whiff/block show standard attack, no guaranteed damage. No rapid strobe or violent gore. Test pause/KO during super and cleanup.

## Implementation notes · December 12

### Move contract and content
`src/core/moves.ts` fixes the core slots and commands: `light` L, `medium` M, `heavy` H, `low` 2+H, `air` air+H, `throw` L+M, `super` S. `special1`..`special5` take motion commands (236/214/623 + button). `special6` on `214+H` is reserved for the equipped shop technique. The registry (`src/content/registry.ts`) rejects reused commands, a core move on another command, unknown slots, specials on 214+H and missing core moves. The core receives the validated catalog via `new CombatCore(config, content)` and never imports the registry. Gameplay constants (round, meter, throw, guard, knockdown and push values) live in `src/core/rules.ts`. Hitstop is the per-move `hitstop` field.

### CPU (`src/core/cpu/`)
- `perception.ts` keeps a 32-tick ring of snapshots. Each decision reads the opponent as seen `reaction` ticks ago, never the current or future input.
- `moveBook.ts` classifies moves from data only: anti-air (fastest launcher no slower than heavy, else heavy), combo ender (strongest special the medium cancels into), punish list, pokes, projectile, targeted strike, buff and counter. A new fighter that follows the move contract needs no CPU code.
- `plan.ts` turns a decision into steps (hold, press, motion shortcut, hit-confirm, wait-until). The steps go through the same input buffer, command parser, costs and cancel rules as a player. Passive holds are aborted when the delayed view shows a new threat.
- `cpu.ts` decides in priority order: defend (projectile dodge or guard, telegraph sidestep, throw tech, counter, guard at the right height), anti-air, punish recovery within the opening, approach a knocked-down opponent, buff, then close-range (guard break, pre-emptive guard, super, hit-confirmed combo, sweep, poke followed by an optional short guard) or neutral (zone, targeted strike, special, jump-in, dash, walk).
- `profiles.ts` sets each difficulty's reaction delay (easy 18–30, normal 10–18, hard 6–12 ticks) and decision weights. Every level gets the same damage, HP and frame data.
- Unit tests in `tests/systems.test.ts` show that hard beats easy over four fighter pairs, and that a seeded match is deterministic and uses at least five different moves. A local 12-seed sweep during tuning gave hard 12–0 against easy, normal 12–0 against easy and hard 8–4 against normal (CPU against CPU, not human play).

### Training
The dummy can stand still, guard, jump, play as the CPU, record or play back. In record mode Player 1's controls drive the dummy for up to 600 ticks (10 s) while Player 1 stands still. Recording stores input relative to the dummy's facing, so playback mirrors correctly after a side switch. Playback loops. The arena shows "● REKAM x/10 dtk" while recording. Changing the dummy clears only the dummy's buffer and the CPU, so Player 1's input history stays.

### Frame data
`frameSummary(move)` (`src/core/frameData.ts`) returns startup/active/recovery and, for mid/low/overhead strikes, the advantage on block and on hit (omitted for launchers) for a hit on the first active frame. Hit and block events carry the actual `advantage`: defender stun (blockstun, hitstun, or knockdown + getup) minus the attacker's remaining move ticks. Training shows the last move's frame data and the result, e.g. `Peupeuh Gancang 4/3/9 · Tangkis -1`.
