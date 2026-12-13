import type Phaser from 'phaser'
import manifest from '../../ASSET_MANIFEST.json'
import type { Skin } from '../content/schemas'
import type { AnimationSet } from './animation'
import { assetUrl } from './contracts'

export const textureKey = (skin: string, animation: string) => skin + '/' + animation
const metaKey = (skinId: string) => 'meta:' + skinId

/** First pass: each costume's animation metadata, which names the strips to load next. */
export function queueSkinMetadata(load: Phaser.Loader.LoaderPlugin, skins: readonly Skin[]) {
  for (const skin of skins) load.json(metaKey(skin.id), assetUrl(skin.assetFolder + '/animations.json'))
}

/** The loaded metadata of a costume, or undefined if it is missing or malformed. */
export function skinAnimations(scene: Phaser.Scene, skinId: string): AnimationSet | undefined {
  const metadata: unknown = scene.cache.json.get(metaKey(skinId))
  if (!metadata || typeof metadata !== 'object' || !('idle' in metadata)) return undefined
  return metadata as AnimationSet
}

/**
 * Second pass: every animation strip and the selection portrait of a costume.
 * Returns an error message instead of queueing anything when the metadata is broken.
 */
export function queueSkinSheets(scene: Phaser.Scene, skin: Skin): string | null {
  const strips = skinAnimations(scene, skin.id)
  if (!strips) return 'Metadata animasi rusak: ' + skin.name
  for (const [name, info] of Object.entries(strips)) {
    if (!info || !info.file || !info.frameWidth || !info.frameHeight || !info.frames || !Array.isArray(info.origin)) {
      return 'Data animasi rusak: ' + name
    }
  }
  for (const [name, info] of Object.entries(strips)) {
    scene.load.spritesheet(textureKey(skin.id, name), assetUrl(skin.assetFolder + '/' + info.file), {
      frameWidth: info.frameWidth, frameHeight: info.frameHeight, endFrame: info.frames - 1,
    })
  }
  scene.load.image(textureKey(skin.id, 'portrait'), assetUrl(skin.assetFolder + '/selection.png'))
  return null
}

/** Texture key of a costume's own projectile sheet (four 44x26 frames pointing right). */
export const projectileKey = (skinId: string) => 'fx:projectile:' + skinId
export const PROJECTILE_FRAME = { frameWidth: 44, frameHeight: 26 } as const

/** Queue the projectile sheet of every costume that ships one; the others keep their fighter's shared bolt. */
export function queueSkinProjectiles(load: Phaser.Loader.LoaderPlugin, skins: readonly Skin[]) {
  const files = new Set(manifest.files.map(file => file.path))
  for (const skin of skins) {
    const file = skin.assetFolder + '/projectile.png'
    if (files.has(file)) load.spritesheet(projectileKey(skin.id), assetUrl(file), PROJECTILE_FRAME)
  }
}

/** The spoken three-two-one-fight call that opens every round (user-supplied). */
export const ROUND_CALL = { key: 'round_call', file: 'audio/bgm/hitungan-fight.mp3' } as const
/** The knockout call (user-supplied, ~1.6 s). */
export const KO_CALL = { key: 'ko_call', file: 'audio/bgm/KO.mp3' } as const

/** Every bundled sound effect, keyed by its file name without folder or extension, plus the round and KO calls. */
export function queueSoundEffects(load: Phaser.Loader.LoaderPlugin) {
  for (const file of manifest.files) {
    if (file.path.startsWith('audio/sfx/')) load.audio(file.path.slice(10, -4), assetUrl(file.path))
  }
  for (const call of [ROUND_CALL, KO_CALL]) load.audio(call.key, assetUrl(call.file))
}
