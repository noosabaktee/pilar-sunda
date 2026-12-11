# Audio design

The bundled 5 BGM and 19 SFX WAV files are original programmatically synthesized starter tracks. They approximate plucked strings, flute, gong/metallophone and drum plus chiptune; they are pentatonic-inspired, not authentic Sundanese recordings or an exact degung tuning. No third-party recordings or cloned voices. Use these files immediately, improve sound with licensed/original recordings if desired.

| BGM | Use |
|---|---|
| menu.mp3 | Calm menu, 88 BPM |
| select.wav | Select/shop, 112 BPM |
| fight.wav | Fast percussive battle, 144 BPM |
| victory.wav | Victory/result, 132 BPM |
| defeat.wav | Defeat/result, 72 BPM |

Use Phaser Sound/Web Audio, unlock on first user gesture; handle autoplay denial and context resume. One BGM instance, stop previous when scene changes, 200–400 ms fade if available. Loop menu/select/fight; victory/defeat may play once. Independent master/music/SFX gain; defaults .75/.5/.75; mute accessible. SFX use corresponding IDs in assets: UI move/confirm/back, light/medium/heavy hit, block/perfect_block, jump/land, whoosh, maung/lightning, super_kdm/super_zeus, ko, countdown/fight_start, coin. Play on event, not per active tick; cap concurrent sounds and dedupe by event ID. Pause/visibility stops or ducks BGM, no repeated resume copies. Decode errors degrade gracefully.

Dialogue is text callout (KDM “MODARR SIA!!!” etc.) with gong/super effect. No recorded speech included. Optional original non-identifying arcade actor or appropriately licensed voice later; never clone or pretend to be the real KDM. Add subtitles and audio cue alternatives. Avoid sudden loud peaks; test volume at 0 and mute.
