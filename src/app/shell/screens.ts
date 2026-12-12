export type Screen = 'home' | 'fighters' | 'stage' | 'vs' | 'fight' | 'result' | 'collection' | 'shop' | 'settings' |
  'adventure' | 'adventure-run'

/** Screens that take the whole window and own the keyboard. */
export const fullScreen = (screen: Screen) => screen === 'fight' || screen === 'adventure-run'

/** Where Escape and the back controls lead from each screen. */
export function previousScreen(screen: Screen): Screen {
  switch (screen) {
    case 'vs': return 'stage'
    case 'stage': return 'fighters'
    case 'adventure-run': return 'adventure'
    default: return 'home'
  }
}
