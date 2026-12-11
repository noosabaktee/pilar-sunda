# Raster production briefs

**Tatar Pasundan fighting courtyard.** The built-in ImageGen brief requested one wide, level side-on 1990s arcade environment in a West Java highland village at golden hour. Use crisp pixel clusters, stepped cloud and volcanic ridgelines, bamboo groves, gold and jade rice terraces, an irrigation channel and Sundanese timber stilt houses to the sides. Keep the center open for fighters. Across the bottom quarter, place a horizontal weathered stone courtyard with small cracks and moss near the edges. Exclude figures, writing and HUD elements. [Retained original](stages/tatar-pasundan/courtyard.png)

The KDM model sheet uses three government portrait references documented in ART_LOG.md. The Zeus model sheet uses the original mythology interpretation described there. Both sheets establish front, three-quarter and profile heads, expressions, costume palette and a right-facing full-body stance. The landscape was generated separately for the title screen. All image generation used the built-in tool.

## Shared atlas brief

Use the supplied canonical design as the model sheet. Generate a professional side-view 2D fighting game KEY POSE ATLAS. Canvas LANDSCAPE 3:2 with EXACTLY FOUR COLUMNS by THREE ROWS of TWELVE distinct isolated sprites. Each of the 12 equal-size cells contains exactly one COMPLETE FULL BODY of the same fighter with intact feet and hands, enough empty padding, aligned to its own invisible baseline. Keep every pose facing the screen RIGHT. Every sprite equal anatomical scale, designed for a logical 128x128 frame, with rightward reach, same near three-quarter viewing angle. Each reads at 1x. Keep the exact referenced face and head proportions, hair, clothes, colors and apparent age; no duplicate poses. Clean hard edged high-end hand-pixelled 1990s arcade sprite clusters, consistent indexed palette, no smoothing. Transparent empty background. Nobody else, no reference portraits or panels, no text/numbers, no cell borders, no floor, NO ground shadows, NO motion trails, NO projectile/effect graphics. Keep maximum breathing room at EVERY cell boundary. Reading order left to right each row.

## KDM

Only Kang Dedi Mulyadi from the supplied character sheet. His friendly middle-aged Sunda face, dark hair crown above tied white iket, narrow dark moustache shadow, white folded closed silat tunic with dark toggles, dark sash white trousers and bare feet, natural human build.

## Zeus

Only the supplied original Zeus, swept silver waves and forked silver beard, muscular bronze skin, TEAL knee-length chiton, diagonal ivory sash, square spiral gold shoulder clasp, gold bracers and greaves, brown sandals.

## Movement and reactions

Row 1: (1) advancing from guard with rear heel lifted, (2) passing step with legs crossing and knee lifted, (3) long reaching step forward, (4) very low forward dash leaning right. Row 2: (1) crouched defensive pose, (2) jump with both knees tucked, (3) standing forearms raised blocking, (4) recoiling backwards from a hit. Row 3: (1) falling diagonally backward, (2) fully horizontal knocked down on back with head to the LEFT, (3) recovering up from one knee, (4) upright victory salute with one hand overhead and a proud expression.

## Basic attacks

Row 1: (1) light jab startup, (2) snapping fast front-hand short jab to the right, (3) medium strike with weight loaded onto rear foot, (4) back fist straight cross extended right. Row 2: (1) chambering heavy side kick, (2) fully extended high forward side kick to right, (3) dropping low to wind up a sweep, (4) deep crouched long leg sweep close to the floor. Row 3: (1) airborne knee tucked to attack, (2) leaping horizontal kick toward the right, (3) both arms reaching forward to grab, (4) follow-through of a shoulder throw facing right without the other character shown.

## Special attacks

Show twelve different iconic silat move keyframes. Row 1: (1) fingers curled into tiger claws at chest in lunge windup, (2) broad forward lunging open tiger claw thrust, (3) low stance winding up from the earth, (4) rising dual palm launcher angled upward. Row 2: (1) crossed forearms coiled for rapid hand strikes, (2) weight far forward in a fast double-handed silat strike, (3) quiet gathering posture open hands folded inwards, (4) tall empowered stance both hands opened high. Row 3: (1) enticing counter stance one palm held forward, (2) active counter parry sweeping to side, (3) ultimate attack startup lowered head crouching with claw hands, (4) full-body dynamic forward ultimate tiger palm attack, emphatic diagonal sweep of both arms to the RIGHT. No glow, lettering or separate effects.

Show twelve different mythical spellcasting keyframes. Row 1: (1) winds right arm back with open palm, (2) launches thunderbolt right with hand fully extended, (3) low powerful stance both hands braced at hips, (4) releases a ground burst with both powerful hands thrust down. Row 2: (1) crouched to launch skyward, (2) powerful upward palm rising diagonally facing right, (3) sighting a distant target with a single finger raised, (4) calling down judgment with a commanding downward point. Row 3: (1) fists crossed over chest gathering power, (2) god-king flex with arms spread and lifted, (3) super start low with both fists close together, (4) dramatic super release, both hands high and forward, chest twisted to the right. Empty hands, no lightning effects in sprites.

The first Zeus normal and special requests returned HTTP 429. During that interval the playable strips used locally articulated drawings. The built-in generator subsequently returned both original Zeus attack atlases on 9 December 2026. The final packer reads `zeus/normal.png` and `zeus/special.png`.

For both Zeus sheets the generation used the canonical model and existing movement sheet as references, with this shared brief. Draw exactly twelve complete isolated right-facing key poses in four equal columns and three rows on a 1536×1024 transparent canvas. Retain the swept silver hair, forked white beard, warm skin, teal chiton, diagonal ivory sash, spiral clasp, bracers, greaves and sandals. Leave room inside each cell and keep the hands empty for separately rendered effects.

The normal sheet requested jab windup/impact, cross windup/impact, chambered knee/high side kick, deep crouch/low sweep, tucked jump/horizontal flying kick, and grab/shoulder-throw follow-through. The special sheet requested drawn-back cast/extended thunderbolt hand, low stance/downward ground burst, rising palm, targeted pointing motion, crossed fists/raised-elbow power flex, and crouched windup/two-handed ultimate release. The individual source sheets and the packing script reproduce the runtime art without calling the image service.

The four alternate outfits use the existing selection portrait and individual motion, normal and special sheets as editing references. Each edit keeps the pose order and facing of its reference. KDM wears a white governor's uniform with a peaked cap or camouflage fatigues with a beret. Zeus wears a bronze cuirass and crested helmet or a layered dark mantle with silver trim. Each skin directory under `references/kdm` and `references/zeus` contains the four source images. [Packed costumes](review/costumes.png)
