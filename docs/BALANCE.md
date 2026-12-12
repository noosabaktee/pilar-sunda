# Combat measurements

At 60 fixed ticks per second, each sequence below starts at close range against an idle opponent. The tests enter facing-relative directions and physical attack edges, wait for each final hit confirm and then submit the next move. The hit counter must advance continuously. Supers start with 100 meter in training.

| Fighter | Route | Hits | Damage |
| --- | --- | ---: | ---: |
| KDM | Maung Rush | 3 | 185 |
| KDM | Pajajaran Barrage | 6 | 223 |
| KDM | Pasundan Pamungkas | 12 | 328 |
| KDM | Leuweung Punish | 8 | 349 |
| Zeus | Thunder Rush | 3 | 228 |
| Zeus | Olympian Ascension | 7 | 382 |
| Zeus | God King Judgment | 8 | 389 |
| Prabu Siliwangi | Terjangan Lodaya | 3 | 198 |
| Prabu Siliwangi | Cakar Karaton | 5 | 230 |
| Prabu Siliwangi | Gelombang Raja | 6 | 389 |
| Prabu Siliwangi | Pamungkas Pakuan | 9 | 352 |

Every fighter now has at least three routes: a short meterless confirm, a longer meterless ender and a super finish.

`tools/generate_content.py` is the single authoring source for `content/*.json`; edit it, run `python tools/generate_content.py`, then refresh the manifest and tests. `content/combos.json` stores the measured damage, and the unit tests fail if a route drifts. A twelve-hit route scales each hit separately and therefore does less damage than a shorter launcher-to-super. Damage is split deterministically across multi-hit moves and rounded down per scaled hit.

The parser records direction transitions relative to facing at capture, drops neutral for motion matching and matches a suffix inside 24 ticks. It accepts 26 for 236, 24 for 214 and 63 for 623. A six-tick button buffer stays available through hitstop. Releasing the direction and pressing forward twice within twelve ticks dashes. The touch selector sends the same special request to the core. The simulator enforces startup, resource costs and hit-only cancels on all sources.

Combat uses feet-relative boxes in arena pixels. The cinematic hit region reaches 165 pixels upward to cover a legitimately launched target. Successful hits open a ten-tick cancel window on the last index. Meter, damage, hit regions, timing, and CPU reaction windows are independent of costume and playback speed. Re-run `npm test` after revising balance.


## Equipped techniques

Each fighter can bring one extra technique using the facing-relative command `214+H`. Original moves and combo routes remain available. The per-side selection is part of the match configuration and replay. The single strikes use the base pose and frame data identified in `content/techniques.json`. The three-hit combos use three existing attack strips and hit on active offsets 0, 6 and 12. The bonus slot cannot cancel into itself.

| Koin Pasundan | KDM | Zeus | Prabu Siliwangi | Hits | Damage from neutral |
| ---: | --- | --- | --- | ---: | ---: |
| 0 | Tapak Pamuka | Tinju Awan | Tapak Raja | 1 | 85 |
| 150 | Sapu Leuweung | Hantam Guntur | Hentak Pakuan | 1 | 155 |
| 400 | Tiga Cakar Maung | Trilogi Olympus | Tri Lodaya | 3 | 216 |

The three-hit technique deals 80 + 72 + 64 after normal combo scaling. It now costs **30 meter** (shown on its shop, picker and move-list cards) and cannot start with less, so the 400-coin tier is a resource trade rather than a free upgrade over the starter. The single strikes stay free. Every technique uses 10 ticks of hitstop. The catalog and combat use the same damage calculation. Buffs, counter hits, guard, misses and earlier hits in a combo affect the observed HP change.


## December 12 balance revision

| Change | Before | After | Reason |
| --- | --- | --- | --- |
| KDM Pamungkas Pajajaran (special3) | 150 damage, 10 chip | 200 damage, 12 chip | Pajajaran Barrage (6 hits) did about the same damage as the 3-hit Maung Rush. It is now the stronger, slower ender at 223. |
| Prabu Cakar Sang Raja (special3) | 155 damage, 9 chip | 190 damage, 11 chip | Supports the new Cakar Karaton route (230) above Terjangan Lodaya (198). |
| Kombo technique tier | 0 meter | 30 meter | The 216-damage tier had no cost compared with the 85-damage starter. |
| Hitstop | One value per move class in code | `hitstop` per move in content | Light 4, medium 6, heavy/low/throw 9, special 10, super 12 ticks; tunable per move. |

Each fighter's normals now have their own names and frame data. KDM keeps the original numbers. Zeus is slower and heavier. Prabu is between the two, with long reach on the kujang heavy.

| Slot | KDM | Zeus | Prabu Siliwangi |
| --- | --- | --- | --- |
| L | Peupeuh Gancang 4/3/9 · 35 | Sentak Petir 6/3/11 · 45 | Patuk Elang 5/3/9 · 40 |
| M | Tonjok Lempeng 7/4/12 · 65 | Hantaman Titan 9/4/14 · 75 | Telapak Karaton 7/4/12 · 65 |
| H | Gebug Maung 12/4/21 · 100 | Palu Olympus 14/4/23 · 110 | Sabet Kujang 13/4/22 · 105 |
| 2+H | Sapuan Handap 9/4/20 · 75 | Sapuan Badai 11/4/23 · 85 | Sapuan Pakuan 10/4/21 · 80 |
| air+H | Tajong Luhur 7/5/12 · 75 | Terkam Rajawali 9/6/13 · 85 | Lompatan Lodaya 8/5/12 · 80 |
| L+M | Banting Pasundan 5/2/23 · 105 | Cengkeram Dewa 6/2/26 · 120 | Bantingan Raja 5/2/24 · 110 |

Values are startup/active/recovery ticks · damage. The move list in Training and Pause shows each move's startup/active/recovery and its frame advantage on hit and block (`src/core/frameData.ts`). Hit and block events report the same advantage, and a unit test checks it against when each side can act again.
