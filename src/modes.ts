import type { Mode } from './core/types'

interface ModeDetails {
  name: string
  detail: string
  icon: string
  key: string
}

type GameMode<Id extends Mode | 'adventure'> = ModeDetails & (
  Id extends Mode ? { id: Id; enabled: true; rival: string } : { id: Id; enabled: false }
)

export const modes = {
  quick: { id: 'quick', name: 'Quick Fight', detail: 'Tantang petarung CPU', icon: 'sword', key: 'CPU', enabled: true, rival: 'Lawan CPU' },
  versus: { id: 'versus', name: 'Local Versus', detail: 'Duel dua pemain lokal', icon: 'shield', key: '2P', enabled: true, rival: 'Pemain 2' },
  training: { id: 'training', name: 'Training', detail: 'Pelajari jurus dan kombo', icon: 'bolt', key: '1P', enabled: true, rival: 'Lawan latihan' },
  adventure: { id: 'adventure', name: 'Adventure', detail: 'Segera hadir', icon: 'lock', key: '', enabled: false },
} as const satisfies { [Id in Mode | 'adventure']: GameMode<Id> }
