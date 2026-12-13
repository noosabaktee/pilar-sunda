import { test, expect, type Page } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import fighterCatalog from '../../content/fighters.json' with { type: 'json' }
import skinCatalog from '../../content/skins.json' with { type: 'json' }

/** Costumes on sale or owned; story-only Adventure enemies are excluded. */
// Story-only fighters (Nyi Sekar) and costumes never reach the select screen.
const fighters=fighterCatalog.filter(f=>!('storyOnly' in f))
const roster=skinCatalog.filter(s=>!('storyOnly' in s))
const storyCostumes=skinCatalog.filter(s=>'storyOnly' in s)
const PROFILE_KEY = 'pilar-sunda:profile'

const qa = 'docs/qa'
const button = (p:Page,name:string) => p.getByRole('button',{name,exact:true})
const status = (p:Page) => p.getByLabel('Status pertarungan')
test('first paint shows the centered arcade loader before JavaScript starts',async({page})=>{
  let resume!:()=>void
  const gate=new Promise<void>(resolve=>{resume=resolve})
  await page.route('**/*.js',async route=>{await gate;await route.continue()})
  try {
    await page.goto('/',{waitUntil:'commit'})
    const splash=page.locator('.startup-screen')
    await expect(splash.getByRole('status')).toHaveText('Menyiapkan permainan…')
    await expect(splash).toHaveCSS('display','grid')
    const title=await splash.getByRole('heading').boundingBox()
    const viewport=page.viewportSize()!
    expect(Math.abs(title!.x+title!.width/2-viewport.width/2)).toBeLessThan(2)
    expect(title!.y).toBeGreaterThan(viewport.height/3)
    await screenshot(page,'first-paint')
  } finally {resume()}
  await expect(button(page,'Mulai bertarung')).toBeVisible()
})
async function screenshot(p:Page,name:string) { await mkdir(qa,{recursive:true}); await p.screenshot({path: qa+'/'+name+'.png'}) }
async function pauseBeforeTrainingInput(page:Page) {
  // Leave enough simulated time for the protocol round trip on a busy browser.
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+10_000))
}
async function captureCutIn(page:Page, caption:string, path:string) {
  const browser=await page.context().newCDPSession(page)
  try {
    await page.keyboard.press('u')
    for (let i=0;i<24;i++) {
      await page.clock.runFor(36)
      if (!(await status(page).textContent())?.includes(caption)) continue
      const {data}=await browser.send('Page.captureScreenshot',{format:'png',fromSurface:true})
      // DOM feedback and a composited canvas can arrive on consecutive paints.
      // The area right of the lettering changes from the sunset to the dark portrait banner.
      const visible=await page.evaluate(async encoded=>{
        const image=new Image()
        image.src='data:image/png;base64,'+encoded
        await image.decode()
        const sample=document.createElement('canvas')
        sample.width=sample.height=1
        const context=sample.getContext('2d')!
        context.drawImage(image,Math.floor(image.naturalWidth*.844),Math.floor(image.naturalHeight*.415),1,1,0,0,1,1)
        const [red,green,blue]=context.getImageData(0,0,1,1).data
        return Math.max(red,green,blue)<65
      },data)
      if (visible) {
        await writeFile(path,Buffer.from(data,'base64'))
        return
      }
    }
    throw new Error('Confirmed caption and painted portrait strip were not captured together: '+caption)
  } finally { await browser.detach() }
}
async function choose(p:Page, mode:'Quick Fight'|'Training'|'Local Versus', select?:string) {
  await p.goto('/')
  await p.getByRole('button',{name:new RegExp(mode)}).click()
  await expect(p.getByRole('heading',{name:'Pilih petarung'})).toBeVisible()
  if (select) {
    const name=p.locator('.side-p1 .fighter-name')
    for (let i=0;i<fighters.length && await name.textContent()!==select;i++) {
      await button(p,'Petarung berikutnya untuk Pemain 1').click()
    }
    await expect(name).toHaveText(select)
  }
}
async function enter(p:Page, vsEvidence?:string) {
  await button(p,'Lanjut').click()
  await expect(p.getByRole('heading',{name:/Tatar Pasundan/})).toBeVisible()
  if (vsEvidence) await button(p,'Mudah').click()
  if (vsEvidence==='vs-mobile') {
    await button(p,'Arena berikutnya').click()
    await expect(p.getByRole('heading',{name:/Olympus/})).toBeVisible()
    await p.getByRole('region',{name:'Pilihan arena'}).press('ArrowRight')
    await expect(p.getByRole('heading',{name:/Pasar Malam/})).toBeVisible()
    await button(p,'Arena sebelumnya').click()
    await expect(p.getByRole('heading',{name:/Olympus/})).toBeVisible()
  }
  await button(p,'Masuk arena').click()
  if (vsEvidence) await screenshot(p,vsEvidence)
  await button(p,'Mulai sekarang').click()
  await expect(status(p)).toContainText('P1 ',{timeout:30_000})
}
async function quit(p:Page) {
  await p.keyboard.press('Escape')
  await button(p,'Keluar ke menu').click()
  await button(p,'Ya, keluar').click()
  await expect(button(p,'Mulai bertarung')).toBeVisible()
}

test('fresh menu and settings persist, keyboard remaps are unique, confirmed reset restores defaults',async({page})=>{
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  await page.goto('/')
  await expect(page.locator('.mode-card.adventure')).toBeEnabled()
  await expect(page.getByLabel('150 Koin Pasundan')).toBeVisible()
  await screenshot(page,'menu-desktop')
  await button(page,'Koleksi').click()
  await expect(page.getByRole('heading',{name:'Rekor Quick Fight'})).toBeVisible()
  await button(page,'Kembali').click()
  await button(page,'Pengaturan').click()
  await page.getByLabel('Kurangi gerakan dan efek').check()
  await page.getByLabel('Senyapkan audio',{exact:true}).filter({visible:true}).last().check()
  await button(page,'Ubah tombol Ringan').click()
  await page.keyboard.press('k')
  await expect(page.getByRole('status').last()).toContainText('sudah dipakai')
  await page.keyboard.press('v')
  await expect(button(page,'Ubah tombol Ringan')).toContainText('V')
  await page.reload()
  await button(page,'Pengaturan').click()
  await expect(page.getByLabel('Kurangi gerakan dan efek')).toBeChecked()
  await expect(button(page,'Ubah tombol Ringan')).toContainText('V')
  await button(page,'Reset simpanan').click()
  await button(page,'Batal').click()
  await expect(button(page,'Ubah tombol Ringan')).toContainText('V')
  await button(page,'Reset simpanan').click()
  await button(page,'Ya, reset simpanan').click()
  await expect(button(page,'Ubah tombol Ringan')).toContainText('J')
  expect(errors).toEqual([])
})

test('shop checks funds, confirms costs, equips an owned costume and retains it at selection after reload',async({page})=>{
  await page.goto('/')
  await button(page,'Toko').click()
  await expect(page.getByRole('button',{name:/Kurang .* koin/}).first()).toBeDisabled()
  await screenshot(page,'shop-desktop')
  // Fund inventory setup only. The purchase, equip and reload use the normal UI.
  await button(page,'Senyapkan audio').click()
  await page.evaluate(key => {
    const profile = JSON.parse(localStorage.getItem(key)!)
    profile.coins = 350
    localStorage.setItem(key,JSON.stringify(profile))
  },PROFILE_KEY)
  await page.reload()
  await button(page,'Toko').click()
  await page.getByRole('article').filter({hasText:'Dinas Gubernur'}).getByRole('button',{name:'Beli kostum'}).click()
  await button(page,'Konfirmasi pembelian').click()
  await button(page,'Pakai kostum').click()
  await expect(button(page,'Sedang dipakai')).toBeDisabled()
  await page.reload()
  await expect(page.getByLabel('50 Koin Pasundan')).toBeVisible()
  await button(page,'Mulai bertarung').click()
  await expect(page.getByRole('group',{name:'Kostum Pemain 1',exact:true}).getByRole('button',{name:'Dinas Gubernur'})).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('.side-p1 .entry-figure img')).toHaveAttribute('src',/maung-emas\/selection\.png$/)
  await button(page,'Koleksi').click()
  await button(page,'Pakai Pangsi Putih').click()
  await expect(button(page,'Pakai Pangsi Putih')).toHaveAttribute('aria-pressed','true')
  await page.reload()
  await button(page,'Koleksi').click()
  await expect(button(page,'Pakai Pangsi Putih')).toHaveAttribute('aria-pressed','true')
})

test('required scene file failure can retry; a corrupt profile can still train, strike, reset and remount',async({page})=>{
  await page.clock.install()
  await page.addInitScript(key=>{ if (!sessionStorage.once) {localStorage.setItem(key,'{');sessionStorage.once='yes'} },PROFILE_KEY)
  await choose(page,'Training')
  await expect(page.getByRole('alert')).toContainText('rusak')
  await page.route('**/characters/kdm/default/idle.png',route=>route.abort())
  await button(page,'Lanjut').click();await button(page,'Masuk arena').click();await button(page,'Mulai sekarang').click()
  await expect(page.getByRole('alert')).toContainText('Gagal memuat arena')
  await page.unroute('**/characters/kdm/default/idle.png')
  await button(page,'Coba lagi').click()
  await expect(status(page)).toContainText('P2 1050 HP')
  await button(page,'Latihan').click()
  await page.getByLabel('Tampilkan hitbox').check(); await page.getByLabel('Pulihkan HP').uncheck()
  await page.getByLabel('Lawan latihan').selectOption('jump')
  await page.getByLabel('Lawan latihan').selectOption('idle')
  await button(page,'Kembali bertarung').click()
  await page.keyboard.down('d');await expect(status(page)).toContainText('Jarak 30 px');await page.keyboard.up('d')
  await page.keyboard.press('j');await expect(status(page)).toContainText('P2 1015 HP')
  await page.waitForTimeout(500)
  await pauseBeforeTrainingInput(page)
  await captureCutIn(page,'MODARR SIA!!!',qa+'/super-desktop.png')
  await page.clock.resume()
  await expect(status(page)).not.toContainText('P2 1015 HP')
  await page.waitForTimeout(1800)
  await screenshot(page,'training-debug-desktop')
  await button(page,'Jurus').click();await expect(page.getByText('Maung Rush',{exact:true})).toBeVisible()
  await button(page,'Kembali bertarung').click()
  await button(page,'Latihan').click();await button(page,'Reset posisi').click();await expect(status(page)).toContainText('P2 1050 HP')
  await quit(page)
  await choose(page,'Training','Zeus');await enter(page)
  await expect(page.locator('canvas')).toHaveCount(1)
  await quit(page)
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k) || 'null')?.stats ?? null,PROFILE_KEY).catch(()=>null)).toBeNull()
})

test('local mirror match accepts independent inputs, pauses on blur and resumes once',async({page})=>{
  await choose(page,'Local Versus','Zeus'); await enter(page)
  await expect(status(page)).toContainText('Bertarung')
  await page.keyboard.down('d'); await page.keyboard.down('ArrowLeft')
  await expect(status(page)).toContainText('Jarak 32 px');await page.keyboard.up('d');await page.keyboard.up('ArrowLeft')
  await page.keyboard.press('f')
  await expect(status(page)).toContainText('P1 1005 HP')
  await page.waitForTimeout(350);await page.keyboard.press('j')
  await expect(status(page)).toContainText('P2 1005 HP')
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await expect(page.getByRole('heading',{name:'Jeda'})).toBeVisible()
  const before = await status(page).textContent()
  await page.waitForTimeout(250);expect(await status(page).textContent()).toBe(before)
  await button(page,'Lanjutkan').click();await quit(page)
})

test('chest-up selection portraits fit both shoulders inside the cards across screen sizes',async({page})=>{
  await choose(page,'Quick Fight')
  for (const viewport of [{width:1280,height:720},{width:740,height:360},{width:390,height:844},{width:320,height:568}]) {
    await page.setViewportSize(viewport)
    for (const side of ['p1','p2']) {
      const card=page.locator('.side-'+side+' .entry-illustration')
      const portrait=card.getByRole('img')
      const fighter=side==='p1'?'kdm':'zeus'
      await expect(portrait).toHaveAttribute('src',new RegExp(fighter+'/default/selection\\.png$'))
      await portrait.evaluate((img:HTMLImageElement)=>img.decode())
      await expect(portrait).toHaveJSProperty('naturalWidth',208)
      await expect(portrait).toHaveCSS('object-fit','contain')
      await expect(portrait).toHaveCSS('object-position','50% 100%')
      const frame=await portrait.boundingBox()
      const panel=await card.boundingBox()
      const info=await card.locator('.entry-info').boundingBox()
      if (!frame || !panel || !info) throw new Error('Missing fighter selection preview')
      expect(frame.width).toBeGreaterThan(96)
      expect(frame.y).toBeGreaterThanOrEqual(panel.y-1)
      expect(frame.y+frame.height).toBeLessThanOrEqual(panel.y+panel.height+1)
      expect(info.y+info.height).toBeLessThanOrEqual(panel.y+panel.height+1)
      expect(frame.x).toBeGreaterThanOrEqual(side==='p1'?info.x+info.width-1:panel.x-1)
      expect(frame.x+frame.width).toBeLessThanOrEqual(side==='p2'?info.x+1:panel.x+panel.width+1)
      await expect(portrait).toHaveCSS('transform',side==='p1'?'none':'matrix(-1, 0, 0, 1, 0, 0)')
    }
    if (viewport.width===390) await screenshot(page,'select-portrait')
  }
})

test('independent fighter slots, physical training keys and facing-aware keyboard commands',async({page})=>{
  await choose(page,'Quick Fight')
  const costumes=page.getByRole('group',{name:'Kostum Pemain 1'})
  await costumes.getByRole('button',{name:'Dinas Gubernur'}).click()
  await expect(page.locator('.side-p1 .entry-figure img')).toHaveAttribute('src',/maung-emas/)
  await expect(button(page,'Lanjut')).toBeDisabled()
  await costumes.getByRole('button',{name:'Pangsi Putih'}).click()
  await expect(button(page,'Lanjut')).toBeEnabled()
  await expect(page.locator('.entry-picker select')).toHaveCount(0)
  const first=page.locator('.side-p1 .fighter-name'), second=page.locator('.side-p2 .fighter-name')
  const cpuCostumes=page.getByRole('group',{name:'Kostum Lawan CPU'})
  await cpuCostumes.getByRole('button',{name:'Hoplites Perunggu'}).click()
  await button(page,'Petarung berikutnya untuk Pemain 1').click()
  await expect(first).toHaveText('Zeus')
  await expect(second).toHaveText('Zeus')
  await expect(cpuCostumes.getByRole('button',{name:'Hoplites Perunggu'})).toHaveAttribute('aria-pressed','true')
  await expect(button(page,'Lanjut')).toBeDisabled()
  await button(page,'Petarung berikutnya untuk Lawan CPU').click()
  await expect(first).toHaveText('Zeus')
  await expect(second).toHaveText('Prabu Siliwangi')
  await button(page,'Petarung sebelumnya untuk Pemain 1').click()
  await expect(first).toHaveText('Kang Dedi Mulyadi')
  await expect(second).toHaveText('Prabu Siliwangi')
  await button(page,'Petarung sebelumnya untuk Lawan CPU').click()
  await button(page,'Petarung berikutnya untuk Pemain 1').click()
  await expect(second).toHaveText('Zeus')
  await expect(button(page,'Lanjut')).toBeEnabled()
  await choose(page,'Training');await enter(page)
  for (const key of ['d','l','j']) await page.keyboard.press(key)
  await expect(status(page)).toContainText('Tombol D · L · J')
  await button(page,'Jurus').click()
  const jab=page.locator('.arena-moves > div').filter({hasText:'Peupeuh Gancang'})
  await expect(jab.locator('kbd')).toHaveText('J')
  const heavy=page.locator('.arena-moves > div').filter({hasText:'Gebug Maung'})
  await expect(heavy.locator('kbd')).toHaveText('L')
  const tiger=page.locator('.arena-moves > div').filter({hasText:'Maung Siliwangi'})
  await expect(tiger.locator('kbd')).toHaveText('S → S+D → D + J')
  await page.getByRole('combobox',{name:'Tampilkan perintah'}).selectOption('touch')
  await expect(tiger.locator('kbd')).toHaveText('↓↘→ + L')
})

for (const {id,name:fighter} of fighters) test.describe(fighter,()=>{
  if (fighter==='Zeus') test.use({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1})
  test('Quick Fight reaches a real first-to-two result and settles once',async({page})=>{
  test.setTimeout(180000)
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(){
      if (this.src.includes('/bgm/')) Object.assign(window,{lastMusic:this})
      return play.call(this)
    }
  })
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await choose(page,'Quick Fight',fighter)
  if (fighter==='Kang Dedi Mulyadi') await screenshot(page,'select-desktop')
  await expect(page.locator('.side-p2 .fighter-name')).toHaveText('Zeus')
  await enter(page,id==='prabu'?'vs-prabu':id==='zeus'?'vs-mobile':'vs-desktop')
  // Repeated key edges and physical movement traverse two or more complete rounds.
  const hitKey = fighter==='Zeus'?'k':'l'
  for(let i=0;i<800 && !(await page.locator('.result').count());i++) {
    if(i%20===0) { await page.keyboard.up('d');await page.keyboard.down('d') }
    await page.keyboard.press(i%8===0?'u':hitKey)
    await page.waitForTimeout(110)
    if (i===30 && fighter==='Kang Dedi Mulyadi') await screenshot(page,'fight-desktop')
  }
  await page.keyboard.up('d')
  await expect(page.locator('.result .award')).toContainText('Koin Pasundan',{timeout:40000})
  await expect(page.locator('.result-art img').first()).toHaveAttribute('src',/\/selection\.png$/)
  await expect.poll(()=>page.evaluate(()=>{
    const music=(window as unknown as {lastMusic?:HTMLMediaElement}).lastMusic
    return music && !music.paused && music.src
  })).toEqual(expect.stringContaining('/bgm/menu.mp3'))
  if (fighter==='Zeus') await expect(page.locator('.result .scoreline')).toBeInViewport()
  await screenshot(page,id==='prabu'?'result-prabu':id==='zeus'?'result-mobile':'result-desktop')
  const save = await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),PROFILE_KEY)
  expect(save.history).toHaveLength(1)
  const receipt=save.history[0]
  expect(receipt.p1).toBe(id)
  expect(receipt.p2).toBe('zeus')
  expect(Math.max(...receipt.rounds)).toBe(2)
  expect(receipt.coinsAwarded).toBe(receipt.winner===1?100:receipt.winner===2?25:40)
  expect(save.coins).toBe(150+receipt.coinsAwarded)
  await button(page,'Tanding ulang').click(); await button(page,'Mulai sekarang').click()
  await expect(status(page)).toContainText('Ronde 1')
  await expect(page.locator('canvas')).toHaveCount(1)
  await quit(page);await page.reload()
  const again=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),PROFILE_KEY)
  expect(again.history).toEqual(save.history);expect(again.coins).toBe(save.coins)
  expect(errors).toEqual([])
  })
})

test('Web Audio and menu tracks start on gesture and release on scene teardown; mute survives reload',async({page})=>{
  await page.addInitScript(()=>{
    const items = new Set<HTMLMediaElement>()
    const state = { musicPlayers: () => Array.from(items).filter(e=>e.src.includes('/bgm/')).length,
      playing: () => Array.from(items).filter(e=>!e.paused && !e.ended && e.src.includes('/bgm/')).map(e=>e.src), starts: 0 }
    Object.defineProperty(window,'audioEvidence',{value:state})
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function(){items.add(this);return play.call(this)}
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function(...args:Parameters<typeof start>){state.starts++;return start.apply(this,args)}
  })
  const playing=()=>page.evaluate(()=> (window as unknown as {audioEvidence:{playing():string[]}}).audioEvidence.playing())
  await page.goto('/')
  await expect(button(page,'Mulai bertarung')).toBeVisible()
  expect(await playing()).toEqual([])
  for (const name of ['Koleksi','Toko','Pengaturan','Kembali']) {
    await button(page,name).click()
    await expect.poll(playing).toEqual([expect.stringContaining('/bgm/menu.mp3')])
  }
  await page.getByRole('button',{name:/Training/}).click()
  for (const name of ['Lanjut','Masuk arena','Mulai sekarang']) {
    await expect.poll(playing).toEqual([expect.stringContaining('/bgm/menu.mp3')])
    expect(await page.evaluate(()=> (window as unknown as {audioEvidence:{musicPlayers():number}}).audioEvidence.musicPlayers())).toBe(1)
    await button(page,name).click()
  }
  await expect(status(page)).toContainText('P1 ',{timeout:30_000})
  await page.keyboard.press('j')
  await expect.poll(()=>page.evaluate(()=> (window as unknown as {audioEvidence:{starts:number}}).audioEvidence.starts)).toBeGreaterThan(0)
  expect(await playing()).toEqual([])
  await quit(page)
  await expect.poll(playing).toEqual([expect.stringContaining('/bgm/menu.mp3')])
  await button(page,'Senyapkan audio').click()
  await expect.poll(playing).toEqual([])
  await page.reload();await expect(button(page,'Aktifkan audio')).toBeVisible()
})

test('training continues offline with a reduced-motion Zeus super and persistent mixer levels',async({page,context})=>{
  await page.clock.install()
  await page.goto('/')
  await button(page,'Pengaturan').click()
  await page.getByLabel('Kurangi gerakan dan efek').check()
  const music=page.getByRole('slider',{name:'Volume musik'})
  await music.focus(); await page.keyboard.press('Home'); await page.keyboard.press('ArrowRight')
  await expect(music).toHaveValue('0.05')
  await page.reload(); await button(page,'Pengaturan').click()
  await expect(music).toHaveValue('0.05')
  await choose(page,'Training','Zeus'); await enter(page)
  await context.setOffline(true)
  await page.keyboard.down('d');await expect(status(page)).toContainText('Jarak 32 px');await page.keyboard.up('d')
  await pauseBeforeTrainingInput(page)
  await page.keyboard.press('u'); await page.clock.runFor(450)
  await expect(status(page)).not.toContainText('P2 1050 HP')
  await expect(status(page)).not.toContainText('OLYMPUS SHALL PREVAIL!')
  await screenshot(page,'super-reduced-desktop')
  await context.setOffline(false)
  await page.clock.resume()
  await quit(page)
})

test('all roster costumes carry the selected artwork into the arena and confirmed super',async({page})=>{
  test.setTimeout(180_000)
  await page.clock.install()
  await page.goto('/'); await button(page,'Senyapkan audio').click()
  // This is a production-art check. Purchase and entitlement checks have their own cases.
  await page.evaluate(({key,owned})=>{
    const profile=JSON.parse(localStorage.getItem(key)!)
    profile.ownedSkinIds=owned
    localStorage.setItem(key,JSON.stringify(profile))
  },{key:PROFILE_KEY,owned:roster.map(s=>s.id)})
  const evidence=qa+'/supers'
  await mkdir(evidence,{recursive:true})
  for (const skin of roster) {
    const fighter=fighters.find(f=>f.id===skin.fighterId)!
    await choose(page,'Training',fighter.name)
    // Adventure-only costumes never appear among the selectable outfits.
    for (const story of storyCostumes.filter(s=>s.fighterId===fighter.id))
      await expect(page.getByRole('group',{name:'Kostum Pemain 1',exact:true}).getByRole('button',{name:story.name,exact:true})).toHaveCount(0)
    await page.getByRole('group',{name:'Kostum Pemain 1',exact:true}).getByRole('button',{name:skin.name,exact:true}).click()
    await expect(page.locator('.side-p1 .entry-figure img')).toHaveAttribute('src',new RegExp(skin.assetFolder+'/selection\\.png$'))
    if (skin.id==='prabu:default') await screenshot(page,'prabu-selection')
    await button(page,'Lanjut').click();await button(page,'Masuk arena').click()
    await expect(page.locator('.contender-0 .portrait')).toHaveAttribute('src',new RegExp(skin.assetFolder+'/selection.png'))
    await button(page,'Mulai sekarang').click()
    await expect(status(page)).toContainText('Bertarung',{timeout:30_000})
    if (skin.id==='prabu:default') await screenshot(page,'prabu-fight')
    await page.keyboard.down('d')
    await expect(status(page)).toContainText(fighter.id==='zeus'?'Jarak 32 px':'Jarak 30 px')
    await page.keyboard.up('d')
    if (skin.id==='kdm:default') {
      await button(page,'Latihan').click();await page.getByLabel('Tampilkan hitbox').check();await button(page,'Kembali bertarung').click()
      await pauseBeforeTrainingInput(page)
      await page.keyboard.press('l'); await page.clock.runFor(255)
      await screenshot(page,'hitbox-desktop')
      await page.clock.resume()
      await expect(status(page)).toContainText('P2 950 HP')
      await button(page,'Latihan').click();await page.getByLabel('Tampilkan hitbox').uncheck();await button(page,'Reset posisi').click()
      await expect(status(page)).toContainText('Jarak 230 px')
      await page.keyboard.down('d');await expect(status(page)).toContainText('Jarak 30 px');await page.keyboard.up('d')
    }
    await pauseBeforeTrainingInput(page)
    await captureCutIn(page,fighter.moves.find(m=>m.id==='super')!.dialog!,evidence+'/'+skin.id.replace(':','-')+'.png')
    await page.clock.resume(); await quit(page)
  }
})

test('blocked storage and quota failures show session-only progress and a working save retry',async({page})=>{
  await page.addInitScript(()=>{
    const set = Storage.prototype.setItem
    let fail=true
    Object.defineProperty(window,'enableSave',{value:()=>{fail=false}})
    Storage.prototype.setItem=function(key,value) {
      if (key==='pilar-sunda:profile' && fail) throw new DOMException('full','QuotaExceededError')
      return set.call(this,key,value)
    }
  })
  await page.goto('/')
  await button(page,'Senyapkan audio').click()
  await expect(page.getByRole('alert')).toContainText('sesi')
  expect(await page.evaluate(k=>localStorage.getItem(k),PROFILE_KEY)).toBeNull()
  await page.evaluate(()=> (window as unknown as {enableSave():void}).enableSave())
  await button(page,'Coba simpan lagi').click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.reload();await expect(button(page,'Aktifkan audio')).toBeVisible()
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get:()=>{throw new DOMException('disabled','SecurityError')}}))
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('Penyimpanan tidak tersedia')
  await button(page,'Mulai bertarung').click()
  await expect(page.getByRole('heading',{name:'Pilih petarung'})).toBeVisible()
})

test('two standard gamepads move and attack independently through the browser adapter',async({page})=>{
  await page.addInitScript(()=>{
    const pads = Array.from({length:2},()=>({connected:true,mapping:'standard',axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}))
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads})
    Object.defineProperty(window,'setTestPad',{value:(side:number,x:number,id:number)=>{
      pads[side].axes[0]=x
      pads[side].buttons.forEach((button,i)=>{button.pressed=i===id})
    }})
  })
  const pad=(side:number,x:number,id=-1)=>page.evaluate(([s,axis,button])=>(window as unknown as {setTestPad(s:number,axis:number,b:number):void}).setTestPad(s,axis,button),[side,x,id])
  await choose(page,'Local Versus'); await enter(page)
  await expect(status(page)).toContainText('Bertarung')
  await pad(0,1); await pad(1,-1); await expect(status(page)).toContainText('Jarak 30 px')
  await pad(0,0); await pad(1,0,0)
  await expect(status(page)).toContainText('P1 955 HP')
  await pad(1,0); await page.waitForTimeout(500); await pad(0,0,2)
  await expect(status(page)).toContainText('P2 985 HP')
  await pad(0,0,9)
  await expect(page.getByRole('heading',{name:'Jeda'})).toBeVisible()
})

test('ten consecutive rematches produce separate receipts and release every canvas',async({page})=>{
  test.setTimeout(600_000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  // Exercise Phaser's Canvas fallback, including texture disposal, on a device without WebGL.
  await page.addInitScript(()=>{
    const getContext = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{value:function(this:HTMLCanvasElement,kind:string,...options:unknown[]) {
      return kind.includes('webgl') ? null : Reflect.apply(getContext,this,[kind,...options])
    }})
  })
  await page.clock.install()
  await choose(page,'Local Versus')
  await enter(page)
  // Advance ordinary animation frames and send real key edges throughout each round.
  // The core clock, combat state, opponent health and result handling stay in the game.
  for(let match=0;match<=10;match++) {
    await expect(page.locator('canvas')).toHaveCount(1)
    await expect(status(page)).toContainText('Ronde 1')
    await page.keyboard.down('d')
    for(let attack=0;attack<120 && !(await page.locator('.result').count());attack++) {
      await page.keyboard.press('l')
      await page.clock.runFor(805)
    }
    await page.keyboard.up('d')
    await expect(page.locator('.result .award')).toContainText('+0 Koin Pasundan')
    await expect(page.locator('canvas')).toHaveCount(0)
    if (match<10) {
      await button(page,'Tanding ulang').click(); await button(page,'Mulai sekarang').click()
    }
  }
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),PROFILE_KEY)
  expect(new Set(saved.settledMatchIds).size).toBe(11)
  expect(saved.history).toHaveLength(11)
  expect(saved.coins).toBe(150)
  expect(errors).toEqual([])
})
test('buy a combo, equip it independently and land three hits with the saved loadout',async({page})=>{
  await page.clock.install()
  await page.goto('/')
  await button(page,'Senyapkan audio').click()
  await page.evaluate(key=>{
    const profile=JSON.parse(localStorage.getItem(key)!)
    profile.coins=550
    localStorage.setItem(key,JSON.stringify(profile))
  },PROFILE_KEY)
  await page.reload()
  await button(page,'Toko').click()
  const categories=page.getByRole('group',{name:'Kategori toko'})
  await expect(categories.getByRole('button',{name:'Kostum'})).toHaveText('')
  const techniques=categories.getByRole('button',{name:'Jurus & kombo'})
  await expect(techniques).toHaveText('')
  await techniques.click()
  await expect(techniques).toHaveAttribute('aria-pressed','true')
  await screenshot(page,'technique-shop')
  await page.getByRole('article').filter({hasText:'Sapu Leuweung'}).getByRole('button',{name:'Beli jurus'}).click()
  await button(page,'Konfirmasi pembelian').click()
  const combo=page.getByRole('article').filter({hasText:'Tiga Cakar Maung'})
  await expect(combo).toContainText('216 DMG')
  await combo.getByRole('button',{name:'Beli kombo'}).click()
  await button(page,'Konfirmasi pembelian').click()
  await expect(combo.getByRole('button',{name:'Dimiliki'})).toBeDisabled()
  await choose(page,'Local Versus')
  await button(page,'Petarung sebelumnya untuk Pemain 2').click()
  const first=button(page,'Pilih jurus Pemain 1')
  const second=button(page,'Pilih jurus Pemain 2')
  const picker=page.getByRole('dialog',{name:'Pilih jurus Pemain 1'})
  await first.click()
  await expect(picker.getByRole('button',{pressed:true})).toContainText('Tapak Pamuka')
  await page.keyboard.press('Escape')
  await expect(picker).toBeHidden()
  await expect(first).toBeFocused()
  await first.click()
  await page.screenshot({path:qa+'/technique-selection.png'})
  await picker.getByRole('button',{name:/Tiga Cakar Maung/}).click()
  await expect(picker).toBeHidden()
  await expect(first).toContainText('Tiga Cakar Maung')
  await expect(second).toContainText('Tapak Pamuka')
  await choose(page,'Training')
  await expect(first).toContainText('Tiga Cakar Maung')
  await enter(page)
  await button(page,'Jurus').click()
  await expect(page.locator('.arena-moves > div').filter({hasText:'Tiga Cakar Maung'})).toContainText('S → S+A → A + L')
  await button(page,'Kembali bertarung').click()
  await page.keyboard.down('d')
  await expect(status(page)).toContainText('Jarak 30 px')
  await page.keyboard.up('d')
  await pauseBeforeTrainingInput(page)
  await page.keyboard.down('s')
  await page.clock.runFor(40)
  await page.keyboard.down('a')
  await page.clock.runFor(40)
  await page.keyboard.up('s')
  await page.keyboard.press('l')
  await page.clock.runFor(40)
  await page.keyboard.up('a')
  await page.clock.runFor(1150)
  await expect(status(page)).toContainText('P2 834 HP')
})
