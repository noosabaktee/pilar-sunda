import type { Technique } from './schemas'

export function splitDamage(total:number, index:number, hits:number) {
  return Math.floor(total / hits) + Number(index < total % hits)
}
export function hitDamage(base:number, comboHits:number, counter:boolean, buff:number) {
  const scale = Math.max(35, 100 - (comboHits-1)*10)
  return Math.floor(base * scale * (counter ? 110 : 100) * buff / 10000)
}
export function techniqueDamage(t:Technique) {
  return t.hitOffsets.reduce((total, _, i) =>
    total + hitDamage(splitDamage(t.damage, i, t.hitOffsets.length), i+1, false, 1), 0)
}
