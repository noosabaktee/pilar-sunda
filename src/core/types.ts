export type Mode = 'quick'|'versus'|'training'
export type Difficulty = 'easy'|'normal'|'hard'
export type Player = 0|1
export type Facing = -1|1
export interface Selection {fighterId:string; skinId:string; techniqueId?:string}
export interface MatchConfig {
  matchId:string; mode:Mode; p1:Selection; p2:Selection; stageId:string; seed:number
  difficulty:Difficulty; roundSeconds?:number; bestOf?:number
}
export interface MatchResult {matchId:string; winner:1|2|'draw'; rounds:[number,number]; reason:'ko'|'timeout'}
export interface TrainingOptions {dummy:'idle'|'guard'|'jump'; refillHp:boolean; refillMeter:boolean}
export interface Rect {x:number; y:number; width:number; height:number}
export interface FighterView {
  id:string; skinId:string; x:number; y:number; facing:Facing; hp:number; maxHp:number; meter:number
  animation:string; animTick:number; animDuration:number; moveId:string|null; moveTick:number
  comboHits:number; comboDamage:number; buffTicks:number; targetX:number|null
  hurtbox:Rect; pushbox:Rect; hitbox:Rect|null
}
export interface ProjectileView extends Rect {owner:Player}
export type Phase = 'intro'|'fight'|'roundEnd'|'matchEnd'
export interface MatchState {
  tick:number; phase:Phase; phaseTicks:number; round:number; seconds:number; wins:[number,number]
  hitstop:number; fighters:[FighterView,FighterView]; projectiles:ProjectileView[]; result:MatchResult|null
}
export type ReadonlyView<T> = T extends object ? {readonly [P in keyof T]: ReadonlyView<T[P]>} : T
export type EventType = 'roundStart'|'fightStart'|'moveStart'|'hit'|'block'|'perfectBlock'|'projectileSpawn'|'comboEnd'|
  'superConfirmed'|'ko'|'roundEnd'|'matchEnd'|'jump'|'land'|'throwTech'|'buff'|'counter'
export type CombatEvent = { [T in EventType]: {
  readonly type:T; readonly id:number; readonly tick:number; readonly player?:Player; readonly moveId?:string
  readonly damage?:number; readonly hits?:number; readonly sfx?:string; readonly fx?:string; readonly text?:string
} }[EventType]
export const Button = {
  Left:1, Right:2, Down:4, Up:8, Light:16, Medium:32, Heavy:64, Guard:128, Super:256,
} as const
export interface InputFrame {readonly held:number; readonly pressed?:number; readonly released?:number; readonly shortcut?:string}
export const NEUTRAL: InputFrame = Object.freeze({held:0})
