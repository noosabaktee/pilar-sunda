# Art provenance and review

## Kang Dedi Mulyadi

The supplied intake folder contained instructions. The following photos were downloaded to temporary storage and visually inspected on 8 December 2026. The file pages attribute them to Indonesian government bodies and display the PD Indonesian Government notice. The references were used for drawing the fictional character. No photograph is packaged in the game. Public or commercial distribution still needs the project's name and likeness rights review.

| Source | Credited creator and date | Observations used |
| --- | --- | --- |
| [White iket portrait](https://commons.wikimedia.org/wiki/File:Dedi_mulyadi_as_Candidate_for_Governor_of_West_Java,_2024.jpg) | General Elections Commission, 2024 | Folded white headcloth crosses the forehead below visible dark hair. The smiling eyes narrow and the cheeks lift. |
| [Purwakarta portrait](https://commons.wikimedia.org/wiki/File:Dedi_Mulyadi_Bupati_Purwakarta.jpg) | Purwakarta Regency Government, 2015 | Frontal eye spacing, rounded nose tip, quiet mouth, moustache and the taper from cheeks to chin. |
| [Three-quarter speaking portrait](https://commons.wikimedia.org/wiki/File:Anggota_DPR_Dedi_Mulyadi.jpg) | General Elections Commission, 2019 | Mouth and cheek shapes in speech, ear projection and brow in three-quarter view. |

The main design uses the 2024 face and iket with a white fantasy pangsi, dark sash and bare feet. Government uniforms and insignia were omitted. The full-body silat stance, side study and expressions are original artistic interpretations. On 9 December 2026 the user answered **“Setujui sebagai acuan”** when asked whether the displayed face and iket were suitable as the basis for all animations. The approved reference is [the KDM sheet](kdm/canonical-v1.png).

On the same day the user viewed the unlabeled native portrait and small idle sprite and answered **“Keduanya saya kenali.”** The top row shows the game-sized artwork and the lower row displays the same pixels at 3×. KDM is recorded as **USER_APPROVED** for the canonical likeness and this recognition check. The production review of the remaining poses and costumes was performed by Codex. [Unlabeled KDM review](review/kdm-portrait-idle.png)

## Zeus

The original design uses a mature face, swept-back silver hair and a forked beard. A teal chiton, diagonal ivory sash, square-spiral brooch, gold bracers and greaves identify the fighter across poses. The ancient bearded sky god and thunderbolt are the iconographic basis. [The Metropolitan Museum of Art, object 21.88.52](https://www.metmuseum.org/art/collection/search/251078)

The [Zeus model sheet](zeus/canonical-v1.png) establishes the portrait, stance, front and profile views, and expressions. No external model or modern game art was used. The technical visual review compared both fighters' native portraits and anchored idle cels to the canonical sheets at 1× and nearest-neighbor 3×. [KDM review](review/kdm-portrait-idle.png) · [Zeus review](review/zeus-portrait-idle.png)

Zeus is **REFERENCE_REVIEWED** by Codex as of 9 December 2026. The swept hair, beard, bracers, greaves and shoulder brooch carry across all three costumes. The alternate outfits now use a crested bronze helmet and cuirass, or a layered storm mantle. The final regular and special attacks use two dedicated original pose atlases drawn from the Zeus model sheet. [All Zeus states and costumes](review/zeus-all-states.png)

## Prabu Siliwangi

The two costumes use original game artwork generated with ImageGen. Mahkota Pakuan pairs a gold diadem and jade drape with the fighter's long black hair, narrow moustache and pointed goatee. Senapati Pakuan gives the same fighter a folded burgundy headwrap, quilted jacket, bronze shoulder scales and crossed straps. The portraits are fantasy interpretations of the legendary king.

The [royal portrait](prabu/selection-chest.png) and [Senapati portrait](prabu/senapati/selection-chest.png) guided the movement, normal-attack and special-attack sheets for each costume. Each outfit supplies one chest-up portrait shared by the selection, VS, result, HUD and super screens. The packed pose comparison was visually reviewed for headgear, silhouette, costume continuity and movement registration. [Both costumes in all 24 animation states](review/prabu-all-states.png)

## Production sources

The model sheets, pose atlases, title landscape and revised fighting courtyard use the built-in image generator. The title and the playable stage have separate paintings. The revised Tatar Pasundan arena depicts a sunset highland valley, tiled timber houses, bamboo, terraced fields, water and a weathered stone courtyard. Its 640×360 indexed composition uses 112 colors. The five registered layers retain a fixed fighting plane at y=282. Run `python tools/pack_stage.py` to rebuild them from the original painting, then refresh the manifest. Original effects, UI icons and synthesized audio retain their source in `tools/generate_assets.py`. [Court artwork](stages/tatar-pasundan/courtyard.png) · [Native gameplay](../docs/qa/hit-native.png)

On December 10 the user chose the original open-smile chest portrait for KDM. The packer samples the chosen source onto the same pixel grid as Zeus using area sampling. Each costume supplies one runtime bust for all screens. The generated Olympus sanctuary painting was packed into an indexed backdrop and a separate marble floor. [User-selected portrait](kdm/selection-chest.png) · [Olympus master](stages/olympus/sanctuary.png)

## Runtime review and reproduction

| Check | Evidence |
| --- | --- |
| Source to sprite | Both default poses and portraits were cut from the canonical raster masters. The original 122×136 review portraits are archived in the review sheets. Runtime portraits share the 208×154 format. Each fighter has three original 12-pose atlases for movement, normal attacks and specials. The dedicated Zeus attack sheets replaced the intermediate articulated poses after the image tool became available again. [Pose briefs](POSE_BRIEFS.md) |
| All costumes and states | Codex checked the 24-state contact sheet for each of six costumes. KDM wears the white iket, peaked cap or beret according to the selected outfit. The strips share right-facing artwork and register the feet at (64,112) in 128×128 cells. [KDM contact sheet](review/kdm-all-states.png) · [Zeus contact sheet](review/zeus-all-states.png) |
| Movement and attacks | All 972 runtime cels have binary alpha, visible pixels and a lower bound at row 112. Each attack maps the authored impact and recovery keys to the simulation's active and recovery ticks. Unit tests exercise these boundaries for both fighters. [Native kick and hitboxes](../docs/qa/hit-native.png) · [3× nearest](../docs/qa/hit-native-3x.png) |
| Fighter selection | The built-in image generator extended the two original busts using the canonical sheets as references. The selection images show both shoulders, terminate at the chest and match the clothing drawn in the movement and attack atlases. Codex reviewed all six variants. The recorded KDM user approval applies to the original canonical sheet, portrait and idle. [KDM selection master](kdm/selection-chest.png) · [Zeus selection master](zeus/selection-chest.png) |
| In-game presentation | The current costume supplies the selection, VS, HUD, result and cut-in art. The shop previews the registered idle strip. Real browser captures, including a confirmed super and training debug boxes, are indexed in [QA](../docs/QA.md). |
| Original materials | The 156 supplied character files are archived in [the starter backup](starter-characters-v1.zip). Production art uses local PNGs and original sources. The dialogue uses text and synthesized cues. Name and likeness clearance is outstanding before public/commercial release. |

Run `python tools/pack_fighters.py --check` with Pillow to inspect the installed cels and selection portrait margins. Use `--selection` to repack the six selection portraits or `--pack` for all character art, then run `python tools/build_manifest.py` and `npm run validate:assets`. The manifest records the scope of human approval.


## Costume and HUD revision

The user supplied a photograph for the governor uniform and requested army clothing for KDM. The four alternate costumes were edited with ImageGen from each fighter's existing bust and three pose atlases. Source PNGs live under each fighter's stable costume directory. Default KDM continues to use the selected open-smile source. Each shipped costume has one chest-up portrait. The HUD takes a face crop of that same texture at runtime. Original user approvals cover the previously reviewed default art. The four new costumes have technical and visual review only.

## Seragam Linmas fabric and cut revision

The user supplied a garment photograph on 12 December 2026. It informed the sage-green fabric, pointed collar, navy undershirt, two flap pockets, shoulder tabs and yellow LINMAS chest label. The photographer and licence were not supplied. The photograph stays outside the distributed assets.

ImageGen edited the existing KDM bust and the three movement and attack sheets in the same costume folder. The smiling face, plain beret, orange sleeve patch and boots are the continuity references. Each in-game view uses the same costume portrait. Rebuild from these PNG masters with `python tools/pack_fighters.py --fighter kdm --pack --check` and `python tools/build_manifest.py`. The earlier recolour recipe now writes to a separate archive folder.

Claude reviewed all 24 packed states on 12 December 2026. The medium-punch impact frames had a green-tinted face and hands from colour quantisation, not from the masters. The packer now uses max-coverage quantisation for this costume only; the skin tones match the masters again. User visual approval of the edited uniform is recorded as the user's own report that the edited result looks better; a separate likeness check was not run because the face is unchanged. After the quantisation fix the user confirmed the costume on 12 December 2026 ("linmas sudah sesuai").

## Adventure world map · 12 December 2026

`public/assets/ui/adventure-map.png` (640×360) is painted entirely by `tools/generate_adventure_map.py` from seeded noise (height field with west-north-west sunset hillshade) and drawn shapes (peaks, volcano, trees, houses, karaton, split gate, watchtower, city, glass tower), then quantised to the colours of the Tatar Pasundan arena layers so it matches the game's palette. No reference image, photograph or third-party map was used. A first, flatter 320×180 version was replaced the same day at the user's request for a consistent pixel style. Place names and geography are fictional (docs/ADVENTURE_STORY.md, section 4).

## First Seragam Linmas recolour · 12 December 2026

At the user's request, the 500-coin KDM costume changed from "Loreng TNI" to "Seragam Linmas" (civil-protection uniform). The skin ID `kdm:wengi-pajajaran`, folder and price are unchanged, so existing saves keep ownership.

- Source: the previous Loreng sheets are archived unchanged in `references/kdm/archive/loreng-tni-v1/`. `python tools/recolor_linmas.py` reconstructs the first recoloured sheets in `references/kdm/archive/linmas-recolor-v1/` from them. Face, hair, hands and boots keep their drawn pixels. Only the uniform is recoloured.
- Changes: camouflage becomes plain olive cloth with the original seams, pockets and collar kept as stitching lines. The Garuda badge on the beret is removed (no national emblem or real insignia). The chest portrait has a plain orange shield on the sleeve as a generic shoulder patch; it is not the official Linmas emblem.
- Reference: the user showed a social-media screenshot of KDM in a Linmas uniform (olive shirt and beret, orange shoulder patch). It is watermarked and is not stored in the repository or used as a pixel source. It only informed the colour choice.
- Review: `references/review/kdm-all-states.png` (all 24 states) and an old/new comparison were inspected at game scale. This is an automated recolour, reviewed technically and visually by Claude; **user approval of the new costume is pending**. The face likeness is unchanged from the approved art.

## Adventure cast, effects and arenas drawn in code · 12–13 December 2026

At the user's request ("kamu saja yang bikin karakternya jangan astra", then "poles tampilan keempat nya kemudian langsung lanjut gambar semua nya … konsisten dengan gambar gambar sebelumnya hasil astra dan buat lebih banyak latar belakang") the Adventure cast, two projectile effects and four arenas were drawn by Claude in code. No image service, photograph, reference image or other game's art was used; every design is fictional and follows docs/ENEMY_ART_SPEC.md and docs/ADVENTURE_STORY.md.

- Cast: `python tools/draw_story_cast.py` (the first-pass `draw_enemies.py` was replaced and deleted). Jointed puppets with muscle-profile limbs; volume shading from an erosion height field lit from the upper front; six-tone ramps (outline, deep, shadow, base, light, highlight) whose shadows lean red and highlights yellow, calibrated on the colours of Prabu's Astra sprite so the cast sits with the roster. Output in `references/<fighter>/<costume>/` (motion, normal and special sheets 1536×1024, 4×3, `selection-chest.png`, and `drawn.json` with the standing height the packer keeps across poses). Enemies: Admin Judol 94 px, Senapati Kalamerta 104, Prajurit Kala and Pemanah Kala 97. Townspeople: Ibu pedagang, Pemuda, Punggawa, Juru tani, Warga bapak, Warga ibu (portrait holds a raised phone so its outline differs from Ibu pedagang's), Warga remaja.
- Effects: `python tools/draw_story_fx.py` writes `public/assets/characters/zeus/{pemanah-kala,admin-judol}/projectile.png` (4 frames, 44×26, drawn pixel by pixel with the same ramps): a bronze-tipped arrow with green fletching, and a pop-up "win" notification card with a coin icon and red badge (no real brand or readable text).
- Arenas: `python tools/paint_stages.py` paints `pasar-malam`, `karaton-pakuan`, `leuweung-sagara` and `gerbang-perbatasan` at 2×, reduces, grains and quantises them to 112 colours like the Tatar Pasundan layers, and splits each into sky, mountains, village, ground and foreground. Masters: `references/stages/<id>/painting.png`. Places, signs and emblems are invented; signs carry abstract strokes, not words.
- Review: packed frames were compared with Prabu's at game scale and the arenas composited at 1× and 2×. They read clearly and share the roster's warm hue-shifted palette, but are simpler than the Astra paintings (figures: faces and hands; arenas: less fine detail than Tatar Pasundan). **User approval of the look is pending.**

## Babak II cast, bullet and arenas drawn in code · 13 December 2026

For Babak II ("oke lanjut ke babak 2 saja, masalah gambar nanti biar astra yang poles") the same scripts drew provisional art, to be polished later by Astra. No image service, photograph, reference image or other game's art was used. Uniforms are plain and carry no insignia, flag or emblem of any real army; the people are fictional, inspired by the 1946 period.

- Cast (`python tools/draw_story_cast.py nyi-sekar serdadu-kompeni kapten-vos jang-seuneu pejuang`): **Nyi Sekar** (`references/sekar/`, 93 px: kebaya, red iket and sash, kain, kujang at the hip, bamboo spear with spear-specific normals and specials), **Serdadu Kompeni** (`zeus/serdadu-kompeni`, 99 px: plain khaki uniform, helmet, rifle), **Kapten Vos** (`prabu/kapten-vos`, 103 px: light officer's uniform, cap, moustache, curved sabre, holster and pistol), and the townspeople **Jang Seuneu** (white shirt, red iket, rope coil) and **Pejuang** (peci, khaki shirt, bamboo spear on the back). Sekar's costume folder copies Prabu's `animations.json` (`TEMPLATE` in `tools/pack_fighters.py`). Packing wrote `references/review/sekar-all-states.png` and refreshed the Prabu and Zeus all-state sheets.
- Effect (`python tools/draw_story_fx.py`): `zeus/serdadu-kompeni/projectile.png`, a brass round with a hot tracer streak and a trailing puff of smoke (4 frames, 44×26).
- Arenas (`python tools/paint_stages.py kota-kembang-1946 kota-kembang-hurung gudang-mesiu`): a colonial street of white walls, red tiles, green shutters, kenari trees and iron lamps under a smoky sepia sky; the same street burning at night (flames on the roofs, lit windows, smoke columns, embers, fallen beam); and a brick powder warehouse at night with a lantern, crates, kegs and a cart track. Masters in `references/stages/<id>/painting.png`.
- Map: `tools/generate_adventure_map.py` draws a new `gudang` landmark east of the river for nodes II-4 and II-5.
- Review: viewed at 1× next to the earlier arenas and cast. They read clearly but are plainer than the Babak I work (repeated house fronts, simple faces). **Provisional; user approval pending; Astra polish requested by the user.**

