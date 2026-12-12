import type { Mode } from './core/types'

interface ModeDetails {
  name: string
  detail: string
  icon: string
  key: string
}

type GameMode<Id extends Mode> = ModeDetails & { id: Id; enabled: boolean; rival: string }

export const modes = {
  quick: { id: 'quick', name: 'Quick Fight', detail: 'Tantang petarung CPU', icon: 'sword', key: 'CPU', enabled: true, rival: 'Lawan CPU' },
  versus: { id: 'versus', name: 'Local Versus', detail: 'Duel dua pemain lokal', icon: 'shield', key: '2P', enabled: true, rival: 'Pemain 2' },
  training: { id: 'training', name: 'Training', detail: 'Pelajari jurus dan kombo', icon: 'bolt', key: '1P', enabled: true, rival: 'Lawan latihan' },
  adventure: { id: 'adventure', name: 'Adventure', detail: 'Kisah Lima Pilar', icon: 'maung', key: 'CERITA', enabled: true, rival: 'Musuh' },
} as const satisfies { [Id in Mode]: GameMode<Id> }
