# Roadmap

Milestone results for this implementation are in [HANDOFF.md](../HANDOFF.md). Acceptance evidence and outstanding device checks are in [QA.md](QA.md).

M0 (delivered): starter specs, content, original starter sprites/layers/effects/UI/audio, generator and validation.
M1: scaffold, package lock, TS schema/content registry, app shell, asset validator. Exit: compile and content tests.
M2: pure combat fixed step, input, rounds, AI commands, combat unit tests. Exit: deterministic same-seed tests, verified cancel chains.
M3: Phaser boot/fight, sprite renderer, stage, input, CPU, VFX/audio, HUD. Exit: actual full match in browser.
M4: React menus, selection, training, shop/persistence, result settlement, settings. Exit: P0 flows playable and save reload.
M5: mobile and accessibility, visual polish, tests/build, deploy docs, update handoff. Exit: P0 tests/evidence, known limitations.

Future (not implemented in v0.1): additional user-directed fighters/stages, hand-drawn production artwork, original recordings, Adventure side-scrolling exploration with tilemaps/quests/NPC/bosses and same fighter/content contracts, REST/PostgreSQL with authenticated cloud saves, then online multiplayer architecture investigation. Avoid building speculative services now. Every milestone update HANDOFF and MCP index when available.

## Parallel mandatory art track — revision 1.1
Reference intake → canonical KDM/Zeus visual bible → portrait and idle review → animation and skin production → asset validation + in-game visual review. Start early; engineering is not blocked by missing art tooling. Final visual milestone remains open until CHARACTER_LIKENESS.md acceptance is satisfied and any missing approval is disclosed.
