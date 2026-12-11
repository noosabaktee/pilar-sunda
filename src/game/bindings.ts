export const defaultBindings = {
  'p1.left': 'KeyA', 'p1.right': 'KeyD', 'p1.up': 'KeyW', 'p1.down': 'KeyS',
  'p1.light': 'KeyJ', 'p1.medium': 'KeyK', 'p1.heavy': 'KeyL', 'p1.guard': 'KeyI', 'p1.super': 'KeyU',
  'p2.left': 'ArrowLeft', 'p2.right': 'ArrowRight', 'p2.up': 'ArrowUp', 'p2.down': 'ArrowDown',
  'p2.light': 'Numpad1', 'p2.medium': 'Numpad2', 'p2.heavy': 'Numpad3', 'p2.guard': 'Numpad0', 'p2.super': 'Numpad5',
} as const
export const fallbackBindings = {
  'p2.light': 'KeyF', 'p2.medium': 'KeyG', 'p2.heavy': 'KeyH', 'p2.guard': 'KeyR', 'p2.super': 'KeyT',
} as const
export function keyLabel(code: string) {
  return code.replace(/^Key/, '').replace(/^Numpad/, 'Num ').replace(/^Arrow/, '')
}

export function keyboardCommand(notation:string, side:'p1'|'p2', bindings:Record<string,string>, facing:1|-1) {
  const keys:Record<string,string>={...defaultBindings,...bindings}
  const key=(action:string)=>keyLabel(keys[side+'.'+action])
  const f=key(facing===1?'right':'left'), b=key(facing===1?'left':'right'), d=key('down')
  const directions:Record<string,string>={'2':d,'3':d+'+'+f,'6':f,'1':d+'+'+b,'4':b,'8':key('up')}
  const actions:Record<string,string>={L:key('light'), M:key('medium'), H:key('heavy'), S:key('super'), air:'Di udara'}
  return notation.split('+').map(token=>actions[token] ?? Array.from(token,n=>directions[n] ?? n).join(' → ')).join(' + ')
}

export function touchCommand(notation:string, facing:1|-1) {
  const dirs:Record<string,string>={'1':facing===1?'↙':'↘','2':'↓','3':facing===1?'↘':'↙','4':facing===1?'←':'→','6':facing===1?'→':'←','8':'↑'}
  return notation.replace(/air/g,'Di udara').replace(/[123468]/g,d=>dirs[d]).replace(/\+/g,' + ')
}
