import Phaser from 'phaser'

/**
 * One Phaser instance at a time. Phaser destroys a game on its next frame, so a
 * new arena or story screen waits for the previous game's DESTROY event first
 * (React StrictMode remounts and screen changes both hit this).
 */
let previousDisposal: Promise<void> = Promise.resolve()

export function previousGameGone(): Promise<void> { return previousDisposal }

export function disposeGame(game: Phaser.Game) {
  previousDisposal = new Promise(resolve => game.events.once(Phaser.Core.Events.DESTROY, () => resolve()))
  game.destroy(true)
}
