# Audio design

The bundled 5 BGM and 19 SFX WAV files are original programmatically synthesized starter tracks. They approximate plucked strings, flute, gong/metallophone and drum plus chiptune; they are pentatonic-inspired, not authentic Sundanese recordings or an exact degung tuning. No third-party recordings or cloned voices. Use these files immediately, improve sound with licensed/original recordings if desired.

| BGM | Use |
|---|---|
| menu.mp3 | Calm menu, 88 BPM |
| select.wav | Select/shop, 112 BPM |
| fight.wav | Fast percussive battle, 144 BPM |
| victory.wav | Victory/result, 132 BPM |
| defeat.wav | Defeat/result, 72 BPM |

Adventure music (user-supplied MP3s, December 2026; licence to be confirmed before release). Tracks are declared in the `music` catalog of `content/adventure.json` and chosen by scene `music` steps, the lembur walk and the story screens.

| File | Catalog ID | Use |
|---|---|---|
| daily.mp3 | daily | Pasar malam, karaton, lembur walks (loop) |
| menegangkan.mp3 | tense | Before story fights, tutorial (loop) |
| kesedihan.mp3 | sad | Wangsit, Senapati's regret, a lost fight (loop) |
| keceriaan.mp3 | joy | Wins, the five pillars, node summary (loop) |
| mendapatkan-kartu-fakta-dan-membaca.mp3 | fact | Fact card (loop) |
| mendengar-kabar-buruk.mp3 | bad-news | One-shot cue: bad news, the sky cracking |
| kedatangan-boss.mp3 | boss | One-shot cue: a boss arrives |
| hitungan-fight.mp3 | (arena) | Round call in every fight, see below |
| KO.mp3 | (arena) | KO call in every fight, see below |

One-shot cues duck the loop to 30% until they end.

Round call: `hitungan-fight.mp3` (user-supplied, ~5.7 s file, calls at ~0.1, 1.15, 2.05 and 2.95 s) replaces the synthesised `countdown` tick at every round start. It plays at the SFX gain. The round intro lasts 180 ticks so the fight begins on the final call, and the banner counts 3, 2, 1 with it. If the player skips the intro the call stops and `fight_start` plays; if the file cannot load, the old `countdown` tick is used. Story fights play the stage music in the arena; the HTML player is silent then.

KO call: `KO.mp3` (user-supplied) plays on every KO at the SFX gain instead of the synthesised `ko` effect. If the file is missing or not decoded yet, the synthesised `ko` effect plays.

Use Phaser Sound/Web Audio, unlock on first user gesture; handle autoplay denial and context resume. One BGM instance, stop previous when scene changes, 200–400 ms fade if available. Loop menu/select/fight; victory/defeat may play once. Independent master/music/SFX gain; defaults .75/.5/.75; mute accessible. SFX use corresponding IDs in assets: UI move/confirm/back, light/medium/heavy hit, block/perfect_block, jump/land, whoosh, maung/lightning, super_kdm/super_zeus, ko, countdown/fight_start, coin. Play on event, not per active tick; cap concurrent sounds and dedupe by event ID. Pause/visibility stops or ducks BGM, no repeated resume copies. Decode errors degrade gracefully.

Dialogue is text callout (KDM “MODARR SIA!!!” etc.) with gong/super effect. No recorded speech included. Optional original non-identifying arcade actor or appropriately licensed voice later; never clone or pretend to be the real KDM. Add subtitles and audio cue alternatives. Avoid sudden loud peaks; test volume at 0 and mute.
