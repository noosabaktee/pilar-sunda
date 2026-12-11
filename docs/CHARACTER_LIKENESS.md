# Character likeness — mandatory production art gate (revision 1.1)

The completed review records the two user responses, per-fighter status, dated source references and production checks in [the art log](../references/ART_LOG.md). The checklist below is the original acceptance specification.

This document supersedes any earlier instruction treating character likeness as optional polish. Game mechanics may be prototyped with the bundled procedural art, but character art cannot be accepted as final merely because the game builds. The bundled sprites are not approved likeness art. Do not misrepresent them as such.

## KDM: recognizable real-person likeness, stylized pixel art
The character is a fictional fantasy portrayal of Kang Dedi Mulyadi. Use recognizable facial proportions, jaw/cheek silhouette, brows, eyes, nose, mouth, skin tones, hairline and customary white Sundanese iket/totopong and pangsi as established by reliable visual references. Do not invent features or rely on generic martial artist anatomy. Do not exaggerate into caricature or make him look like a different person. Maintain reference-informed age and build, with stylized fighting poses. The white outfit, cloth folds and headwear must remain readable at gameplay scale; use a consistent face across all three skins, including when outfits change. No political branding, endorsement, real quotes, voice cloning or photorealistic fabricated footage. All moves and text dialogue are fictional.

## Zeus: consistent original mythology design
There is no authentic photograph of Zeus. Create one original canonical interpretation informed by ancient Greek iconography: mature face, substantial white/silver hair and beard, powerful physique, Greek-inspired drapery and gold armor details, cyan lightning. Avoid copying any modern franchise's character design. Maintain facial proportions, hair, beard and silhouette across skins, poses, portraits and effects.

## Reference intake (before final art production)
1. Check `references/kdm/` for user-supplied or authorized reference images. Prefer 3–10 clear photos showing front, three-quarter, side, full-body clothing and expressions. Record source, creator/rights if known, permission status and what each reference establishes in the reference log. Do not ship photographs as game assets. Do not copy watermarked or third-party art.
2. If references are absent, use permitted research and accessible visual references if tools and rights allow; record sources and uncertainty. If no suitable reference or image-generation/pixel-art capability exists, mark likeness BLOCKED and describe what is needed. Continue implementing the playable game using provisional art. Never fabricate a visual comparison, approval or generation capability.
3. Establish a canonical character sheet before mass animation: front / three-quarter / side facial studies, full-body silhouette, palette, clothing and headwear construction, portrait, idle stance, and facial expression sheet. Store approved design and reference provenance outside runtime assets in `references/`. Use one consistent visual bible and generation references throughout. Seek user review of the canonical KDM design if possible; do not label unreviewed art approved. Do not halt unrelated engineering work.
4. Produce the in-game idle sprite and portrait first. Compare side-by-side with the canonical sheet at 1x and nearest-neighbor 3x. Review KDM's face and silhouette independently of his name, outfit and UI labels. Revise before producing all other strips. Similarity is a human visual quality judgment; do not claim biometric verification or guaranteed identity from automated scores.

## Production workflow
- Use an available image generation or pixel-art editing tool, or human-authored pixel art. A text-only coding agent must not assume access to such tools. Do not pass off simple procedural shapes, recolors, filters on photos or UI mockups as finished likeness assets.
- Match detailed late-1990s arcade pixel art: intentional pixel clusters, consistent palette and shadow ramps, expressive readable anatomy, hard transparent edges, no blurry resizing, no inconsistent face across animation frames. Portraits may use a larger native resolution and preserve the same design. Keep the established 128x128 gameplay frames, 64,112 anchor, right-facing horizontal sheets, existing animation IDs and PNG transparency unless a documented manifest migration updates all consumers.
- Produce every required animation and each skin from the same locked design, including idle, movement, crouch, jump, normals, guard, hit, knockdown, recovery, throw, five specials, super, victory and defeat. Distinct attack poses and readable anticipation/impact/recovery; no face morphing, anatomy glitches, flicker or drifting foot origin. Keep hitbox geometry and timing independent of art; test debug overlays.
- UI bust, select portrait, HUD portrait, VS screen, shop, cinematic super cut-in and result screen must show the same recognizable character. Create distinct original effects without obscuring the face for long periods. Skins change clothing/palette, not identity or combat stats.
- Preserve original starter assets in a separate backup outside runtime if replacing them. Update animation metadata and manifest; run tools/build_manifest.py and tools/validate_assets.py; inspect contact sheets and actual gameplay at desktop and mobile sizes. Do not overwrite refined artwork by rerunning procedural generation.

## Required visual acceptance checklist
- [ ] Reference provenance logged; rights review before public release.
- [ ] KDM canonical sheet and portrait reviewed against reliable visual references; user approval recorded only if actually received.
- [ ] KDM is recognizable without a name label, at portrait size and normal gameplay size (human review, not an invented score).
- [ ] Zeus has an original, consistent canonical design.
- [ ] All skins and animation states preserve identity, proportions, palette logic and anchor.
- [ ] Select/VS/HUD/cut-in/result portraits match the gameplay fighter; no generic face or inconsistent design.
- [ ] Manifest, dimensions, alpha, animation metadata and gameplay hitbox alignment checked; screenshot/contact sheet evidence recorded.
- [ ] No copyrighted third-party game assets, real-person voice cloning or claim of endorsement.

Report per fighter: `PROVISIONAL`, `REFERENCE_REVIEWED`, or `USER_APPROVED` (only with actual evidence), plus source files, reviewer, date and outstanding issues. The playable MVP can be delivered while art is provisional; the final visual milestone cannot be marked complete until the above applicable checks pass and unresolved user review is disclosed. Update HANDOFF.md on every milestone. No requirement to wait on visual review before writing code.
