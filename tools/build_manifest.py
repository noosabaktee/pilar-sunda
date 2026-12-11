from pathlib import Path
import json,hashlib,struct,wave
R=Path(__file__).resolve().parents[1]; A=R/'public/assets'; files=[]
for p in sorted(A.rglob('*')):
    if not p.is_file(): continue
    b=p.read_bytes(); e={'path':p.relative_to(A).as_posix(),'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
    if p.suffix=='.png':e['dimensions']=list(struct.unpack('>II',b[16:24]))
    elif p.suffix=='.wav':
        with wave.open(str(p)) as w: e.update(durationSeconds=round(w.getnframes()/w.getframerate(),3),sampleRate=w.getframerate(),channels=w.getnchannels())
    files.append(e)
manifest_path=R/'ASSET_MANIFEST.json'
previous=json.loads(manifest_path.read_text(encoding='utf-8')) if manifest_path.exists() else {}
manifest={'version':1,'root':'public/assets','origin':previous.get('origin','Original procedural starter assets; no third-party media; no recorded voices'),'files':files}
if 'characterArtStatus' in previous: manifest['characterArtStatus']=previous['characterArtStatus']
manifest_path.write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
