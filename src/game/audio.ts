import { assetUrl, type GameSettings } from './contracts'

let music: HTMLAudioElement | null = null
let track: string | null = null
let sting: HTMLAudioElement | null = null
let unlocked = false
let visibilityBound = false
let gains: GameSettings | undefined
const effects = new Set<HTMLAudioElement>()
/** Background music volume while a one-shot cue plays over it. */
const DUCK = .3

const musicVolume = (settings: GameSettings) => settings.mute ? 0 : settings.master * settings.music

function syncMusic() {
  if (!gains) return
  if (sting && (document.hidden || gains.mute)) stopSting()
  if (!music) return
  music.volume = musicVolume(gains) * (sting ? DUCK : 1)
  if (unlocked && !document.hidden && !gains.mute && music.paused && !music.ended) {
    void music.play().catch(() => { /* A new user activation can retry playback. */ })
  } else if (document.hidden || gains.mute) {
    music.pause()
  }
}

function stopSting() {
  sting?.pause()
  sting = null
}

export function unlockAudio() {
  unlocked = true
  syncMusic()
}

/**
 * Loops one background track for every screen outside the arena: the menu
 * theme, or the story's current mood. Changing the file swaps the track;
 * null stops all menu-side audio (the arena plays its own music).
 */
export function setMusic(file: string | null, settings: GameSettings) {
  gains = settings
  if (file !== track) {
    music?.pause()
    music = null
    track = file
    if (file) {
      music = new Audio(assetUrl(file))
      music.loop = true
    }
  }
  if (file && !visibilityBound) {
    document.addEventListener('visibilitychange', syncMusic)
    visibilityBound = true
  }
  if (!file) {
    if (visibilityBound) document.removeEventListener('visibilitychange', syncMusic)
    visibilityBound = false
    stopSting()
    for (const sound of effects) sound.pause()
    effects.clear()
  }
  syncMusic()
}

/** Plays a short music cue once over the background track, which ducks until it ends. One cue at a time. */
export function playSting(file: string, settings: GameSettings) {
  gains = settings
  stopSting()
  if (!unlocked || document.hidden || settings.mute || !settings.master || !settings.music) return
  const cue = new Audio(assetUrl(file))
  cue.volume = musicVolume(settings)
  sting = cue
  const done = () => {
    if (sting !== cue) return
    sting = null
    syncMusic()
  }
  cue.addEventListener('ended', done, { once: true })
  cue.addEventListener('error', done, { once: true })
  void cue.play().catch(done)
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
