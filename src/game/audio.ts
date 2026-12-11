import { assetUrl, type GameSettings } from './contracts'

let music: HTMLAudioElement | null = null
let unlocked = false
let visibilityBound = false
let gains: GameSettings | undefined
const effects = new Set<HTMLAudioElement>()

function syncMusic() {
  if (!music || !gains) return
  music.volume = gains.mute ? 0 : gains.master * gains.music
  if (unlocked && !document.hidden && !gains.mute && music.paused && !music.ended) {
    void music.play().catch(() => { /* A new user activation can retry playback. */ })
  } else if (document.hidden || gains.mute) {
    music.pause()
  }
}

export function unlockAudio() {
  unlocked = true
  syncMusic()
}

export function setMenuMusic(active: boolean, settings: GameSettings) {
  gains = settings
  if (!visibilityBound && active) {
    document.addEventListener('visibilitychange', syncMusic)
    visibilityBound = true
  }
  if (active && !music) {
    music = new Audio(assetUrl('audio/bgm/menu.mp3'))
    music.loop = true
  }
  if (!active && visibilityBound) {
    music?.pause()
    music = null
    document.removeEventListener('visibilitychange', syncMusic)
    visibilityBound = false
    for (const sound of effects) sound.pause()
    effects.clear()
  }
  syncMusic()
}

export function uiSound(id: 'ui_move' | 'ui_confirm' | 'ui_back' | 'coin', settings: GameSettings) {
  if (!unlocked || document.hidden || settings.mute || !settings.master || !settings.sfx || effects.size >= 4) return
  const sound = new Audio(assetUrl(`audio/sfx/${id}.wav`))
  sound.volume = settings.master * settings.sfx
  effects.add(sound)
  const remove = () => effects.delete(sound)
  sound.addEventListener('ended', remove, { once: true })
  sound.addEventListener('error', remove, { once: true })
  void sound.play().catch(remove)
}
