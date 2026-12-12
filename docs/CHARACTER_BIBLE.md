# Character bible — initial roster

The starter character files mentioned below are preserved outside the runtime. The current release includes reference-reviewed art for all poses and skins. KDM's canonical face and native-size recognition have recorded user approval. [Art review and approval scope](../references/ART_LOG.md)

All combat powers and dialogue are fictional. KDM is a stylized fantasy interpretation of a real public figure, not a real quote, depiction of actual violence, endorsement or political claim. Avoid any political messaging. Use appropriate rights/permission review before public or commercial release. Zeus derives from ancient mythology, not a modern entertainment franchise.

## KDM — The Guardian of Sunda
Silat-inspired stance, white iket and pangsi, gold/earth energy, grounded quick rushdown and counter. Faster movement and normals than Zeus, short/medium range, counter and launch tools; vulnerable during whiffed heavy attacks. Never imitate the real person's voice. His ultimate is stylized fantasy action with no gore.

| Command | Move | Function / presentation |
|---|---|---|
| 236+L | Maung Siliwangi | Short lunge, gold tiger energy, single hit |
| 236+M | Leuweung Murka | Ground pulse, launcher, dust and kendang strike |
| 236+H | Pamungkas Pajajaran | Four-hit silat barrage, alternating trails |
| 214+L | Amarah Pasundan | 25 meter; gold aura, 12% damage bonus for 5 s |
| 214+M | Tapak Siliwangi | Counter stance, strike retaliation only on valid trigger |
| S | MODARR SIA!!! | 100 meter, six-hit confirmed cinematic, maung silhouette, subtitle, gong |

Skins: Pangsi Putih (default), Dinas Gubernur (300, white formal jacket, peaked cap, black tie and gold epaulettes), Seragam Linmas (500, sage-green service shirt with epaulettes, paired flap pockets, yellow LINMAS chest tab and navy undershirt, matching trousers, plain beret, orange sleeve patch and black boots; replaced the earlier Loreng TNI outfit on 12 December 2026). Each alternate has its own movement and attack drawings. The simulation uses the same frame data and hitboxes for every outfit. Intro text: “HAYU ATUH!” / “SING WANI!”; victory text: “JAGA TANAH SUNDA!” Fictional flavor only. Supplied art is provisional, not a finished likeness. Mandatory: KDM must be recognizably modeled on his actual appearance in a consistent detailed pixel-art style. Reference-informed face, hairstyle/iket, body silhouette and attire must remain consistent across all skins and frames. Follow docs/CHARACTER_LIKENESS.md.

## Zeus — The King of Olympus
Original Greek-mythology-inspired design, white beard, gold garment/armor, cyan lightning. Zoner/power, slower attacks and walk, higher starting HP (1050 vs 1000), longer reach and ranged pressure; recovery punishes bad reads.

| Command | Move | Function / presentation |
|---|---|---|
| 236+L | Thunderbolt | Horizontal projectile, can be blocked/jumped |
| 236+M | Wrath of Olympus | Ground electrical burst, medium-range punish |
| 623+H | Divine Ascension | Anti-air / launcher; visible vertical arc |
| 214+L | Heaven's Judgment | Locks location at cast, 25-tick telegraph, dodgeable |
| 214+M | God King's Fury | 25 meter; 15% damage boost for 5 s |
| S | Olympus Shall Prevail | 100 meter, five-hit confirmed lightning cinematic |

Skins: Olympian Gold (default), Hoplites Perunggu (300, crested helmet, bronze cuirass and greaves), Jubah Badai (500, silver-trimmed mantle and layered dark robes). Intro: “FACE THE STORM!”; victory: “OLYMPUS STANDS!”. No assets copied from God of War or other properties.

## Combo targets
Read content/combos.json as starting targets, not verified hit counts. The command list should resolve move IDs to actual motion strings and show actual tested damage/hits. Add practice recording/replay if feasible, not a requirement. All normal chains and supers must be real command-driven actions, not pre-scripted opponent stun.

## Future content
Create new stable fighter ID, define stats/boxes, all required states/animations, normals/specials/super, compatible skins and dialogue, then validate and test. Register via catalog rather than switch-case by name. Additional real persons or characters require user direction and rights review. No invented locked roster identities.

## Canonical design gate
Both fighters require a consistent canonical sheet, portraits, idle sprite and animation/skin continuity checks per CHARACTER_LIKENESS.md. For Zeus, use original mythology iconography rather than a modern franchise. Final art is not optional; engineering may proceed while art review is pending.


## Prabu Siliwangi

Prabu is an original legend-inspired interpretation of the Raja Pajajaran for this game. The royal costume has an emerald-set diadem, a jade drape and a maroon hip cloth. The Senapati costume has a folded burgundy headwrap, bronze shoulder scales and crossed ivory straps. Both keep his long black hair, narrow moustache and pointed goatee. A single portrait per costume feeds selection, VS, HUD, results and super cut-ins.

His five specials are Langkah Lodaya (advancing palm), Gelombang Pakuan (long-reach palm), Cakar Sang Raja (three strikes), Wibawa Karaton (temporary damage buff) and Gema Mandala (telegraphed ground strike). Auman Pajajaran spends a full meter for a four-hit super.
