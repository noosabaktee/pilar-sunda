import {describe,expect,it} from 'vitest'
import type { CompletedMatch } from '../src/game/contracts'
import { BACKUP_KEY, freshProfile, LocalPlayerRepository, PROFILE_KEY, type StoragePort } from '../src/repositories/profile'

class Memory implements StoragePort {
  data = new Map<string,string>()
  writable = true
  getItem(key:string) { return this.data.get(key) ?? null }
  setItem(key:string,value:string) {
    if (!this.writable) throw new Error('QuotaExceededError')
    this.data.set(key,value)
  }
}
function receipt(matchId:string,winner:CompletedMatch['winner']=1,mode:CompletedMatch['mode']='quick'):CompletedMatch {
  return {matchId,mode,p1:'kdm',p2:'zeus',winner,rounds:winner===1?[2,1]:winner===2?[0,2]:[1,1],roundCount:winner==='draw'?5:3,reason:'ko'}
}
function open() { const storage=new Memory();return {storage,repo:new LocalPlayerRepository(()=>storage)} }
describe('single-envelope offline profile',()=>{
  it('upgrades legacy saves and buys and equips fighter-specific techniques atomically',async()=>{
    const {repo,storage}=open()
    const {ownedTechniqueIds, equippedTechniqueByFighter, ...legacy}=freshProfile()
    const olderRoster = {ownedSkinIds:['kdm:default','zeus:default'], equippedSkinByFighter:{kdm:'kdm:default',zeus:'zeus:default'}}
    storage.setItem(PROFILE_KEY, JSON.stringify({...legacy,...olderRoster,coins:400}))
    const loaded=(await repo.load()).profile
    expect(loaded.ownedTechniqueIds).toEqual(ownedTechniqueIds)
    expect(loaded.equippedTechniqueByFighter).toEqual(equippedTechniqueByFighter)
    expect(loaded.equippedSkinByFighter.prabu).toBe('prabu:default')
    expect((await repo.equipTechnique('kdm','kdm:tri-maung')).ok).toBe(false)
    const purchases=await Promise.all([repo.purchaseTechnique('kdm:tri-maung'),repo.purchaseTechnique('kdm:tri-maung')])
    expect(purchases.map(p=>p.ok)).toEqual([true,false])
    expect(purchases[1].profile.coins).toBe(0)
    expect((await repo.purchaseTechnique('zeus:guntur')).ok).toBe(false)
    expect((await repo.equipTechnique('zeus','kdm:tri-maung')).ok).toBe(false)
    expect((await repo.equipTechnique('kdm','kdm:tri-maung')).ok).toBe(true)
    const restored=(await new LocalPlayerRepository(()=>storage).load()).profile
    expect(restored.equippedTechniqueByFighter).toEqual({kdm:'kdm:tri-maung',zeus:'zeus:tinju',prabu:'prabu:tapak-raja'})
    expect(restored.ownedSkinIds).toEqual(legacy.ownedSkinIds)
  })
  it('starts all fighters with default costumes and 150 coins; incomplete purchases leave all fields intact',async()=>{
    const {repo}=open()
    const base=(await repo.load()).profile
    expect(base.coins).toBe(150);expect(base.ownedSkinIds).toEqual(['kdm:default','zeus:default','prabu:default'])
    for (const id of ['kdm:default','kdm:maung-emas','removed']) expect((await repo.purchaseSkin(id)).ok).toBe(false)
    expect((await repo.equipSkin('zeus:storm-king')).ok).toBe(false)
    expect((await repo.load()).profile).toEqual(base)
  })
  it('queues simultaneous settlement/purchase, debits once, equips, reloads, and refuses stale revisions',async()=>{
    const {storage,repo}=open()
    const old=(await repo.load()).profile
    const [a,b]=await Promise.all([repo.settleMatch(receipt('win')),repo.settleMatch(receipt('win'))])
    expect(b.value).toEqual(a.value);expect(b.profile.stats.wins).toBe(1)
    expect((await repo.settleMatch(receipt('win2'))).profile.coins).toBe(350)
    const purchases=await Promise.all([repo.purchaseSkin('kdm:maung-emas'),repo.purchaseSkin('kdm:maung-emas')])
    expect(purchases.map(p=>p.ok)).toEqual([true,false])
    await repo.equipSkin('kdm:maung-emas')
    const next=new LocalPlayerRepository(()=>storage)
    const p=(await next.load()).profile
    expect(p.coins).toBe(50);expect(p.equippedSkinByFighter.kdm).toBe('kdm:maung-emas')
    expect((await next.save(old)).ok).toBe(false)
    await next.updateSettings({mute:true})
    expect((await repo.load()).profile.settings.mute).toBe(true)
  })
  it('settles wins, losses and draws at the configured values and leaves Quick Fight stats out of other modes',async()=>{
    const {repo}=open()
    for(const [winner,amount] of [[1,100],[2,25],['draw',40]] as const) expect((await repo.settleMatch(receipt(String(winner),winner))).value?.coinsAwarded).toBe(amount)
    for(const mode of ['versus','training'] as const) expect((await repo.settleMatch(receipt(mode,1,mode))).value?.coinsAwarded).toBe(0)
    const p=(await repo.load()).profile
    expect(p.coins).toBe(315);expect(p.stats).toEqual({wins:1,losses:1,draws:1})
    expect((await repo.settleMatch({...receipt('invalid'),rounds:[0,2]})).ok).toBe(false)
    expect((await repo.settleMatch({...receipt('unfinished'),rounds:[1,0],roundCount:1})).ok).toBe(false)
  })
  it.each(['{',JSON.stringify({...freshProfile(),coins:-1})])('recovers unreadable data with backup and warning',async raw=>{
    const {storage,repo}=open()
    storage.setItem(PROFILE_KEY,raw)
    const p=await repo.load()
    expect(p.warning).toMatch(/rusak/);expect(p.profile.coins).toBe(150);expect(storage.getItem(BACKUP_KEY)).toBe(raw)
  })
  it('migrates v0, repairs stale cosmetics, preserves a future envelope until explicit reset',async()=>{
    const {storage,repo}=open()
    const raw=JSON.stringify({schemaVersion:0,coins:380,ownedSkinIds:['kdm:maung-emas','old']})
    storage.setItem(PROFILE_KEY,raw)
    const p=(await repo.load()).profile
    expect(p.coins).toBe(380);expect(p.ownedSkinIds).toEqual(['kdm:default','zeus:default','prabu:default','kdm:maung-emas'])
    expect(storage.getItem(BACKUP_KEY)).toBe(raw)
    const future=JSON.stringify({schemaVersion:9,coins:20})
    storage.setItem(PROFILE_KEY,future)
    expect((await repo.load()).durable).toBe(false)
    await repo.settleMatch(receipt('future'));await repo.updateSettings({music:0})
    expect(storage.getItem(PROFILE_KEY)).toBe(future)
    await repo.reset()
    expect(storage.getItem(BACKUP_KEY)).toBe(future)
    expect((await repo.load()).profile.coins).toBe(150)
  })
  it('keeps an unsaved purchase and awards session-only; retry commits exactly once when space returns',async()=>{
    const {storage,repo}=open()
    storage.setItem(PROFILE_KEY,JSON.stringify({...freshProfile(),coins:350}))
    storage.writable=false
    const item=await repo.purchaseSkin('kdm:maung-emas')
    expect(item.ok).toBe(true);expect(item.durable).toBe(false);expect(item.warning).toMatch(/sesi/)
    expect(JSON.parse(storage.getItem(PROFILE_KEY)!).coins).toBe(350)
    await repo.settleMatch(receipt('q'))
    expect((await repo.settleMatch(receipt('q'))).profile.coins).toBe(150)
    storage.writable=true
    expect((await repo.retrySave()).durable).toBe(true)
    expect(JSON.parse(storage.getItem(PROFILE_KEY)!).coins).toBe(150)
  })
  it('protects a concurrent tab against a stale quota retry and supports a disabled storage session',async()=>{
    const {storage,repo}=open()
    storage.writable=false
    await repo.updateSettings({crt:true})
    storage.writable=true;storage.setItem(PROFILE_KEY,JSON.stringify({...freshProfile(),coins:510}))
    expect((await repo.retrySave()).ok).toBe(false)
    expect(JSON.parse(storage.getItem(PROFILE_KEY)!).coins).toBe(510)
    const blocked=new LocalPlayerRepository(()=>{throw new Error('SecurityError')})
    expect((await blocked.load()).warning).toMatch(/sesi/)
    expect((await blocked.settleMatch(receipt('blocked'))).profile.coins).toBe(250)
    expect((await blocked.retrySave()).durable).toBe(false)
  })
  it('bounds receipts and settlement keys independently and rejects replay of an expired receipt still in the key window',async()=>{
    const {storage,repo}=open()
    const p=freshProfile()
    p.settledMatchIds=Array.from({length:510},(_,i)=>'key'+i)
    p.history=p.settledMatchIds.slice(0,105).map(id=>({...receipt(id),coinsAwarded:100,endedAt:'2026-12-01T00:00:00.000Z'}))
    storage.setItem(PROFILE_KEY,JSON.stringify(p))
    const loaded=(await repo.load()).profile
    expect(loaded.history).toHaveLength(100);expect(loaded.settledMatchIds).toHaveLength(500)
    expect((await repo.settleMatch(receipt('key101'))).ok).toBe(false)
    expect((await repo.load()).profile.coins).toBe(150)
  })
})
