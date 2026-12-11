# Combat measurements

At 60 fixed ticks per second, each sequence below starts at close range against an idle opponent. The tests enter facing-relative directions and physical attack edges, wait for each final hit confirm and then submit the next move. The hit counter must advance continuously. Supers start with 100 meter in training.

| Fighter | Route | Hits | Damage |
| --- | --- | ---: | ---: |
| KDM | Maung Rush | 3 | 185 |
| KDM | Pajajaran Barrage | 6 | 189 |
| KDM | Pasundan Pamungkas | 12 | 294 |
| KDM | Leuweung Punish | 8 | 349 |
| Zeus | Thunder Rush | 3 | 228 |
| Zeus | Olympian Ascension | 7 | 382 |
| Zeus | God King Judgment | 8 | 389 |
| Prabu Siliwangi | Terjangan Lodaya | 3 | 198 |

The starter hit counts and move values were retained. `content/combos.json` adds measured damage. A twelve-hit route scales each hit separately and therefore does less damage than a shorter launcher-to-super. Damage is split deterministically across multi-hit moves and rounded down per scaled hit.

The parser records direction transitions relative to facing at capture, drops neutral for motion matching and matches a suffix inside 24 ticks. It accepts 26 for 236, 24 for 214 and 63 for 623. A six-tick button buffer stays available through hitstop. Releasing the direction and pressing forward twice within twelve ticks dashes. The touch selector sends the same special request to the core. The simulator enforces startup, resource costs and hit-only cancels on all sources.

Combat uses feet-relative boxes in arena pixels. The cinematic hit region reaches 165 pixels upward to cover a legitimately launched target. Successful hits open a ten-tick cancel window on the last index. Meter, damage, hit regions, timing, and CPU reaction windows are independent of costume and playback speed. Re-run `npm test -- tests/core.test.ts` after revising balance.


## Equipped techniques

Each fighter can bring one extra technique using the facing-relative command `214+H`. Original moves and combo routes remain available. The per-side selection is part of the match configuration and replay. The single strikes use the base pose and frame data identified in `content/techniques.json`. The three-hit combos use three existing attack strips and hit on active offsets 0, 6 and 12. The bonus slot cannot cancel into itself.

| Koin Pasundan | KDM | Zeus | Prabu Siliwangi | Hits | Damage from neutral |
| ---: | --- | --- | --- | ---: | ---: |
| 0 | Tapak Pamuka | Tinju Awan | Tapak Raja | 1 | 85 |
| 150 | Sapu Leuweung | Hantam Guntur | Hentak Pakuan | 1 | 155 |
| 400 | Tiga Cakar Maung | Trilogi Olympus | Tri Lodaya | 3 | 216 |

The three-hit technique deals 80 + 72 + 64 after normal combo scaling. The catalog and combat use the same damage calculation. Buffs, counter hits, guard, misses and earlier hits in a combo affect the observed HP change.
