export type Screen = 'home' | 'fighters' | 'stage' | 'vs' | 'fight' | 'result' | 'collection' | 'shop' | 'settings'

/** Where Escape and the back controls lead from each screen. */
export function previousScreen(screen: Screen): Screen {
  switch (screen) {
    case 'vs': return 'stage'
    case 'stage': return 'fighters'
    default: return 'home'
  }
}
