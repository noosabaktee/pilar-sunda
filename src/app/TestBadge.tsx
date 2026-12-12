import { describeTestTools, testTools } from './testTools'

/** Always visible while playtest shortcuts are on, so a test build is never shipped by mistake. */
export default function TestBadge() {
  if (!testTools.enabled) return null
  const active = describeTestTools(testTools)
  return <div className="test-badge" role="status">MODE UJI{active.length ? ' · ' + active.join(' · ') : ''}</div>
}
