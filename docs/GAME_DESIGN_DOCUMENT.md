# Game design overview

Title PILAR SUNDA — The Legend of Pasundan. Retro 2D 1v1 fighting in a fictional mythological universe; KDM as fictionalized guardian, Zeus as mythological opponent. Player chooses combatant, optional skin, arena, mode/difficulty; fights best-of-three, earns offline coins, buys cosmetics, learns combos in training, returns for rematches. No real-world political endorsement or violent claims. Adventure story (future): fictional hero protects fictional communities from fictional villains; currently inaccessible.

## Design pillars
1. Responsive arcade feel: 60-tick authoritative simulation, fast normals, meaningful recovery, readable anticipation, tight input buffering and real combos. Distinct fighter archetypes without pay-to-win. See COMBAT_SYSTEM and JSON.
2. Cultural fantasy identity: original Sundanese-inspired stage and sound, white iket, silat-inspired fictional moves, maung energy, contrasting Olympian lightning. Do not copy commercial game assets or claim authentic cultural reproduction without expert review.
3. Browser-first: instantly playable after load, landscape touch controls, keyboard, no install required. No network services needed for matches; static deploy.
4. Extensibility: declarative content registry, repository adapter, engine-independent core, mode interfaces, stable IDs, clear agent handoff.

## Match rhythm
VS intro -> Round N / Fight -> exchange/punish/combos/meter -> KO or timeout -> round end and reset positions/HP/meter (carry no meter between rounds for MVP) -> match end -> results. A round draw adds no wins; cap 5 total rounds to avoid endless ties, then highest wins or match draw. If first to 2 wins reached, end immediately. Countdown approx 90 presentation ticks (changed on 12 Dec 2026 to 180 ticks to fit the spoken round call, see AUDIO_DESIGN.md), between rounds 120; allow skip where appropriate without double event. Training is separate infinite practice mode. Pause preserves timers and state. Quit confirmed, no reward. Match stats based on actual terminal outcome, not UI labels.

## Design sources and files
PRD = scope and economy; CHARACTER_BIBLE = roster; COMBAT_SYSTEM = mechanics; content/*.json = editable starting balance; ART_DIRECTION = rendering; AUDIO_DESIGN = audio; TECHNICAL_ARCHITECTURE = boundaries; DATABASE_SCHEMA = save; TESTING = acceptance; ROADMAP = order. On ambiguity prefer playable behavior and testable core, document changes. Frame data and combo counts are untested starting values; adjust through testing, not arbitrary fake hit counters.
