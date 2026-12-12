import { adventure } from '../content/adventure'

/**
 * Playtest shortcuts, read once from Vite env variables (see .env.example).
 * Everything is off unless VITE_TEST_TOOLS=true, and every active shortcut is
 * listed on a "MODE UJI" badge so a test build is never mistaken for a release.
 * The shortcuts change only what the player can reach and how long a story
 * fight lasts; combat rules and saved progress rules stay as they are.
 */
export interface TestTools {
  enabled: boolean
  /** Adventure node to open straight after loading, skipping the menus. */
  startNode: string | null
  /** Every built Adventure node can be chosen on the map. Progress of nodes that the save has not opened is not stored. */
  unlockAll: boolean
  /** Story enemies start with this HP and fights are one round, so outros and rewards can be reached quickly. */
  enemyHp: number | null
  /** Story cutscenes are skipped (lembur walks still play). */
  skipScenes: boolean
}

type Env = Record<string, string | boolean | undefined>
const on = (value: unknown) => value === 'true' || value === '1'

export function readTestTools(env: Env): TestTools {
  const enabled = on(env.VITE_TEST_TOOLS)
  const node = enabled && typeof env.VITE_TEST_NODE === 'string' ? env.VITE_TEST_NODE.trim() : ''
  let startNode: string | null = null
  if (node) {
    try { startNode = adventure.node(node).node.id } catch { console.warn(`VITE_TEST_NODE: unknown Adventure node "${node}"`) }
  }
  const hp = enabled ? Number(env.VITE_TEST_ENEMY_HP) : NaN
  return Object.freeze({
    enabled,
    startNode,
    unlockAll: enabled && on(env.VITE_TEST_UNLOCK_ALL),
    enemyHp: Number.isInteger(hp) && hp >= 1 ? hp : null,
    skipScenes: enabled && on(env.VITE_TEST_SKIP_SCENES),
  })
}

/** Short labels for the badge, e.g. ["mulai: babak1-5", "HP musuh 1"]. */
export function describeTestTools(tools: TestTools): string[] {
  return [
    tools.startNode && 'mulai: ' + tools.startNode,
    tools.unlockAll && 'semua titik terbuka',
    tools.enemyHp && 'HP musuh ' + tools.enemyHp,
    tools.skipScenes && 'tanpa adegan',
  ].filter((label): label is string => Boolean(label))
}

export const testTools = readTestTools(import.meta.env as Env)
