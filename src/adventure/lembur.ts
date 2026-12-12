import type { Lembur, Npc } from '../content/adventure'

/** Walking speed in pixels per second. */
export const WALK_SPEED = 96
/** How close the hero must stand to talk to someone. */
export const TALK_RANGE = 72
const LEFT_EDGE = 20

/**
 * The free-walk part of a lembur node: the hero walks left and right, talks to
 * people nearby, and may leave by the exit once everyone required has been heard.
 */
export class LemburWalk {
  x: number
  facing: 1 | -1 = 1
  private readonly heard = new Set<string>()

  constructor(readonly walk: Lembur) {
    this.x = walk.start
  }

  /** Moves the hero; `direction` is -1, 0 or 1. Returns whether the hero moved. */
  step(elapsedMs: number, direction: -1 | 0 | 1): boolean {
    if (!direction) return false
    this.facing = direction
    const before = this.x
    this.standAt(this.x + direction * WALK_SPEED * elapsedMs / 1000)
    return this.x !== before
  }

  /** Places the hero at `x`, kept inside the street. */
  standAt(x: number) { this.x = Math.min(this.walk.exit, Math.max(LEFT_EDGE, x)) }

  /** The closest person within talking range, if any. */
  nearest(): Npc | null {
    let best: Npc | null = null
    for (const npc of this.walk.npcs) {
      const distance = Math.abs(npc.x - this.x)
      if (distance <= TALK_RANGE && (!best || distance < Math.abs(best.x - this.x))) best = npc
    }
    return best
  }

  talkedTo(id: string) { this.heard.add(id) }
  hasHeard(id: string) { return this.heard.has(id) }

  /** Required people the hero has not talked to yet. */
  get pending(): Npc[] { return this.walk.npcs.filter(n => n.required && !this.heard.has(n.id)) }
  get atExit() { return this.x >= this.walk.exit }
  get canLeave() { return this.atExit && this.pending.length === 0 }
}
