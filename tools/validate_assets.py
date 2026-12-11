"""Verify manifest hashes, dimensions, animation paths and content references (stdlib)."""
from pathlib import Path
import json, hashlib, struct, wave, sys
R=Path(__file__).resolve().parents[1]; A=R/'public/assets'
def read(p): return json.loads(p.read_text(encoding='utf-8'))
manifest=read(R/'ASSET_MANIFEST.json'); errs=[]
for entry in manifest['files']:
    p=A/entry['path']
    if not p.is_file(): errs.append(f'missing {p}'); continue
    if hashlib.sha256(p.read_bytes()).hexdigest()!=entry['sha256']: errs.append(f'hash mismatch {p}')
    if p.suffix=='.png':
        w,h=struct.unpack('>II',p.read_bytes()[16:24]);
        if [w,h]!=entry['dimensions']: errs.append(f'dimensions {p}')
    elif p.suffix=='.wav':
        with wave.open(str(p)) as f:
            if f.getnframes()==0: errs.append(f'empty wave {p}')
actual={str(p.relative_to(A)).replace('\\','/') for p in A.rglob('*') if p.is_file()}
if actual!={e['path'] for e in manifest['files']}: errs.append('manifest inventory differs')
fighters={f['id']:f for f in read(R/'content/fighters.json')}; skins=read(R/'content/skins.json')
states=set('idle walk backwalk dash crouch jump block hit knockdown getup victory defeat'.split())
for skin in skins:
    folder=A/skin['assetFolder']; anim=read(folder/'animations.json'); fighter=fighters[skin['fighterId']]
    attacks={move['animation'] for move in fighter['moves']}
    if set(anim)!=states|attacks: errs.append(f'incomplete animation set {folder}')
    selection = folder/'selection.png'
    size = (208,154)
    if not selection.is_file() or selection.read_bytes()[16:24] != struct.pack('>II',*size):
        errs.append(f'missing or invalid selection portrait {selection}')
    for name,meta in anim.items():
        p=folder/meta['file']; header=p.read_bytes()[:33]; w,h=struct.unpack('>II',header[16:24])
        if (w,h)!=(meta['frameWidth']*meta['frames'],meta['frameHeight']): errs.append(f'wrong sheet {p}')
        if header[24:26]!=bytes([8,6]): errs.append(f'expected 8-bit RGBA {p}')
        if (meta['frameWidth'],meta['frameHeight'],meta['origin'])!=(128,128,[.5,.875]): errs.append(f'wrong frame or origin {p}')
        if not (meta['fps']>0 and meta['frames']>0 and isinstance(meta['loop'],bool)): errs.append(f'bad playback metadata {p}')
        if name in attacks:
            phases=meta.get('phases',{})
            if not 0<phases.get('impact',0)<phases.get('recover',0)<meta['frames']: errs.append(f'bad phase boundaries {p}')
    for move in fighter['moves']:
        if move['animation'] not in anim: errs.append(f'unknown animation {move}')
        for key,dir_,ext in [('fx','effects','png'),('sfx','audio/sfx','wav')]:
            if key in move and not (A/dir_/(move[key]+'.'+ext)).exists(): errs.append(f'unknown {key} {move}')
for f in fighters.values():
    ids={m['id'] for m in f['moves']}
    for m in f['moves']:
        if not set(m.get('cancel',[]))<=ids: errs.append(f'bad cancel {m}')
        if any(x<0 or x>=m['active'] for x in m.get('hitOffsets',[])): errs.append(f'bad hit offsets {m}')
for c in read(R/'content/combos.json'):
    ids={m['id'] for m in fighters[c['fighterId']]['moves']}
    if not set(c['steps'])<=ids: errs.append(f'bad combo {c}')
for s in read(R/'content/stages.json'):
    for p in [s['bgm'],*[x['file'] for x in s['layers']]]:
        if not (A/p).exists(): errs.append(f'missing stage asset {p}')
if errs: print('\n'.join(errs)); sys.exit(1)
print(f'PASS: {len(actual)} assets, {len(fighters)} fighters, {len(skins)} skins. Hashes, dimensions, origins, move phases and references valid.')
