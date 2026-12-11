"""Original procedural starter pixel-art + synthesized audio. Run with Python 3, Pillow, numpy."""
from PIL import Image, ImageDraw
from pathlib import Path
import math, random, json, wave
import numpy as np
ROOT=Path(__file__).resolve().parents[1]; A=ROOT/'public/assets'; rng=random.Random(174)
W=128; H=128
ANIMS={'idle':6,'walk':8,'backwalk':8,'dash':6,'crouch':3,'jump':6,'light':5,'medium':6,'heavy':8,'low':6,'air':6,'block':4,'hit':4,'knockdown':8,'getup':6,'throw':7,'special1':8,'special2':8,'special3':10,'special4':8,'special5':6,'super':12,'victory':8,'defeat':5}
PAL={'kdm':{'cloth':['#777e77','#aab1a4','#e1e1c8','#fff5d8'],'trim':'#c9a057','skin':['#69443b','#a36d50','#d7a17a','#f2c39a'],'hair':'#35302c','energy':'#ffcf68'},'zeus':{'cloth':['#514137','#8b6b3e','#d6a855','#ffec9d'],'trim':'#f9e9b0','skin':['#69443b','#ad795b','#e2ad81','#ffe1af'],'hair':'#e0e3df','energy':'#9de9ff'}}
SKINS={'kdm':{'default':None,'maung-emas':['#705033','#ac763a','#e0b657','#fff0a4'],'wengi-pajajaran':['#2e394b','#465773','#7388a1','#b1c7dd']},'zeus':{'default':None,'olympus-royal':['#3f3261','#654891','#a37ccb','#e6c8ff'],'storm-king':['#233f58','#42698d','#79a8cc','#d0ecff']}}
O='#25242a'
def poly(d,pts,fill,outline=O): d.polygon([(round(x),round(y)) for x,y in pts],fill=fill,outline=outline)
def limb(d,a,b,width,c,highlight):
    x,y=a; xx,yy=b; length=max(1,math.hypot(xx-x,yy-y)); nx=-(yy-y)/length*width/2; ny=(xx-x)/length*width/2
    poly(d,[(x+nx,y+ny),(xx+nx,yy+ny),(xx-nx,yy-ny),(x-nx,y-ny)],c)
    d.line((round(x-nx*.55),round(y-ny*.55),round(xx-nx*.55),round(yy-ny*.55)),fill=highlight,width=2)
def pose(anim,i,n):
    t=i/max(1,n-1); s=math.sin(math.pi*t); cyc=math.sin(2*math.pi*i/n)
    p={'dx':0,'dy':round(cyc*1.5),'lean':0,'front_hand':(90,48),'back_hand':(70,60),'front_elbow':(80,63),'back_elbow':(47,64),'fk':(77,89),'ff':(88,112),'bk':(52,90),'bf':(42,112),'tilt':0}
    if anim in ('walk','backwalk','dash'):
        z=math.sin(i/n*2*math.pi); p.update(lean=5 if anim=='dash' else 1, fk=(70+19*z,88),ff=(67+28*z,112-max(0,round(8*z))),bk=(57-19*z,88),bf=(57-28*z,112-max(0,round(-8*z))),front_hand=(83-9*z,54),back_hand=(65+9*z,62))
    elif anim=='crouch' or anim=='low': p.update(dy=20,lean=4,fk=(88,96),ff=(98,112),bk=(43,98),bf=(35,112),front_hand=(92+18*s,73),front_elbow=(82,79),back_hand=(69,76),back_elbow=(51,84))
    elif anim=='jump' or anim=='air': p.update(dy=-8, fk=(80,76),ff=(98,92),bk=(49,81),bf=(57,103),front_hand=(88,34),back_hand=(58,40),front_elbow=(78,48),back_elbow=(45,50));
    elif anim in ('light','medium','heavy','special1','special2','special3','special4','super','throw'):
        q=math.sin(math.pi*t)**.65; p.update(dx=round(q*4),lean=round(q*8),front_hand=(90+26*q,48-8*q),front_elbow=(80+17*q,63-15*q),back_hand=(62,61),fk=(79+8*q,89),ff=(89+8*q,112))
        if anim in ('heavy','special2'): p.update(front_hand=(85,22+47*q),front_elbow=(90,44+25*q))
        if anim=='special3': p.update(front_hand=(88+18*q,46-20*q),back_hand=(78+15*q,55+8*math.sin(i*2)),front_elbow=(88,53),back_elbow=(64,63))
        if anim in ('special4','super'): p.update(front_hand=(94,19+7*math.cos(i)),back_hand=(38,23+8*math.sin(i)),front_elbow=(85,39),back_elbow=(42,42))
        if anim=='throw': p.update(back_hand=(93+16*q,52),back_elbow=(74,60))
    elif anim in ('block','special5'): p.update(front_hand=(77,35),back_hand=(85,55),front_elbow=(87,62),back_elbow=(62,64),lean=-4)
    elif anim=='hit': p.update(dx=-round(s*7),lean=-round(s*12),front_hand=(87,70),back_hand=(38,55),front_elbow=(82,60),back_elbow=(45,63))
    elif anim in ('knockdown','defeat','getup'):
        q=(t if anim=='knockdown' else 1-t if anim=='getup' else 1); p.update(tilt=round(78*q),dy=round(7*q))
    elif anim=='victory': p.update(front_hand=(86,17),front_elbow=(83,42),back_hand=(49,68),back_elbow=(42,64))
    return p

def fighter(cid,skin,anim,i,n):
    pal=PAL[cid]; c=SKINS[cid][skin] or pal['cloth']; sk=pal['skin']; p=pose(anim,i,n); im=Image.new('RGBA',(W,H)); d=ImageDraw.Draw(im)
    dx=p['dx']; dy=p['dy']; lean=p['lean']; crouch=anim in ('crouch','low'); hip=(64+dx,78+(12 if crouch else dy//2)); shoulder=(64+dx+lean,43+dy); head=(shoulder[0]+2,shoulder[1]-17)
    def pt(k): return (p[k][0]+dx,p[k][1]+(dy if 'hand' in k or 'elbow' in k else 0))
    # rear leg + sandal, fore leg
    for knee,foot,dark in [('bk','bf',True),('fk','ff',False)]:
        k=pt(knee); f=pt(foot); cc=c[0] if dark else c[1]; hi=c[1] if dark else c[2]
        limb(d,hip,k,16,cc,hi); limb(d,k,(f[0],f[1]-4),13,cc,hi)
        poly(d,[(f[0]-8,f[1]-6),(f[0]+5,f[1]-6),(f[0]+11,f[1]),(f[0]-8,f[1])], '#443731' if cid=='kdm' else c[1]); d.line((f[0]-5,f[1]-4,f[0]+5,f[1]-4),fill=pal['trim'],width=2)
    # back arm
    be,bh=pt('back_elbow'),pt('back_hand'); fe,fh=pt('front_elbow'),pt('front_hand')
    limb(d,(shoulder[0]-10,shoulder[1]+3),be,13,c[0] if cid=='kdm' else sk[0],c[1] if cid=='kdm' else sk[1]); limb(d,be,bh,10,sk[1],sk[2]); d.ellipse((bh[0]-5,bh[1]-5,bh[0]+5,bh[1]+5),fill=sk[2],outline=O)
    # torso garment/armor
    x,y=shoulder; hx,hy=hip
    poly(d,[(x-15,y-5),(x+11,y-6),(x+18,y+9),(hx+12,hy),(hx-13,hy),(x-16,y+17)],c[2] if cid=='kdm' else sk[2]);
    poly(d,[(x-15,y-5),(x-5,y+4),(hx-5,hy-2),(hx-13,hy),(x-16,y+17)],c[1] if cid=='kdm' else sk[1]);
    if cid=='kdm':
        d.line((x-8,y-2,x+1,y+11,x+8,y-3),fill=c[0],width=2); d.line((x+1,y+11,hx+2,hy-6),fill=c[0],width=1)
        for k in range(3): d.point((x+2,y+15+k*5),fill=pal['trim'])
        d.line((x+8,y+15,hx+10,hy-6),fill=c[3],width=2)
    else:
        poly(d,[(x-14,y-5),(x-5,y-6),(x+10,y+18),(x+5,y+24)],c[2]); d.line((x-10,y-5,x+10,y+19),fill=c[3],width=2); d.line((x-7,y+14,x+3,y+14),fill=sk[1],width=2); d.line((x-5,y+22,x+9,y+22),fill=sk[1],width=2)
    poly(d,[(hx-14,hy-6),(hx+13,hy-6),(hx+14,hy),(hx-14,hy)],c[0]); d.rectangle((hx-3,hy-6,hx+4,hy-1),fill=pal['trim'],outline=O)
    # face + hair / iket
    x,y=head; poly(d,[(x-10,y-10),(x+8,y-10),(x+12,y-1),(x+14,y+2),(x+11,y+4),(x+8,y+12),(x-5,y+12),(x-11,y+5)],sk[2]); poly(d,[(x-10,y-7),(x-5,y-4),(x-4,y+8),(x+6,y+11),(x-5,y+12),(x-11,y+5)],sk[1]); d.line((x+3,y-2,x+9,y-2),fill=O,width=2); d.point((x+8,y-1),fill='#fff0d5'); d.line((x+6,y+6,x+10,y+6),fill=sk[0],width=1)
    if cid=='kdm':
        poly(d,[(x-13,y-6),(x-12,y-14),(x-3,y-19),(x+7,y-13),(x+13,y-7),(x+9,y-4),(x-6,y-6)],c[2]); d.line((x-10,y-12,x+7,y-8),fill=c[3],width=2); poly(d,[(x-10,y-8),(x-17,y-3),(x-14,y+9),(x-8,y+1)],c[1]); d.line((x-9,y-6,x+7,y-6),fill=c[0],width=2)
    else:
        poly(d,[(x-14,y+3),(x-14,y-11),(x-8,y-17),(x+6,y-18),(x+13,y-10),(x+9,y-7),(x-4,y-9),(x-7,y+4)],pal['hair']); poly(d,[(x-6,y+2),(x+1,y+5),(x+12,y+3),(x+10,y+14),(x+3,y+20),(x-5,y+14)],'#d7d9d6'); d.line((x-3,y+7,x+2,y+15),fill='#909da4',width=2); d.line((x-11,y-12,x+4,y-14),fill='#fff7e6',width=2); d.line((x-6,y-17,x+6,y-16),fill=pal['trim'],width=2)
    # front arm and fist
    limb(d,(shoulder[0]+12,shoulder[1]+4),fe,14,c[1] if cid=='kdm' else sk[1],c[3] if cid=='kdm' else sk[3]); limb(d,fe,fh,11,sk[2],sk[3]); d.ellipse((fh[0]-6,fh[1]-5,fh[0]+6,fh[1]+5),fill=sk[2],outline=O); d.line((fh[0]+1,fh[1]-3,fh[0]+4,fh[1]+1),fill=sk[1],width=1)
    if cid=='zeus': d.line((fe[0]-3,fe[1],fe[0]+4,fe[1]+4),fill=c[3],width=4)
    if p['tilt']:
        im=im.rotate(-p['tilt'],resample=Image.Resampling.NEAREST,center=(64,75)); box=im.getbbox(); shifted=Image.new('RGBA',(W,H)); shifted.alpha_composite(im,(0,112-box[3])); im=shifted
    return im

def save(im,path): path.parent.mkdir(parents=True,exist_ok=True); im.save(path)
for cid in PAL:
    for skin in SKINS[cid]:
        folder=A/'characters'/cid/skin; folder.mkdir(parents=True,exist_ok=True); frames={}
        for anim,n in ANIMS.items():
            sheet=Image.new('RGBA',(W*n,H))
            for i in range(n): sheet.alpha_composite(fighter(cid,skin,anim,i,n),(i*W,0))
            save(sheet,folder/f'{anim}.png'); frames[anim]={'file':f'{anim}.png','frameWidth':W,'frameHeight':H,'frames':n,'origin':[0.5,0.875],'fps':10 if anim in ('idle','walk','backwalk') else 12,'loop':anim in ('idle','walk','backwalk','dash')}
        save(fighter(cid,skin,'idle',0,6).crop((35,5,96,73)).resize((122,136),Image.Resampling.NEAREST),folder/'portrait.png')
        (folder/'animations.json').write_text(json.dumps(frames,indent=2))
# Stage separated into 640x360 layers; deterministic original landscape.
SW,SH=640,360; S=A/'stages/tatar-pasundan'; S.mkdir(parents=True,exist_ok=True)
colors=['#35374d','#55516a','#8b6573','#c38876','#ecb283','#f6d29b']; sky=Image.new('RGBA',(SW,SH)); d=ImageDraw.Draw(sky)
for y in range(SH): d.line((0,y,SW,y),fill=colors[min(5,y//39)])
d.ellipse((417,48,502,133),fill='#ffe2aa');
for y in range(53,131,6): d.line((418,y,501,y),fill='#f8d39b') if y>108 else None
for i in range(22):
    x=rng.randrange(-30,640); y=rng.randrange(22,145); ww=rng.randrange(24,100); d.rectangle((x,y,x+ww,y+2),fill='#d69a8a'); d.rectangle((x+8,y-3,x+ww-12,y-1),fill='#e2ab92')
save(sky,S/'sky.png')
far=Image.new('RGBA',(SW,SH)); d=ImageDraw.Draw(far)
for idx,(base,col,hi) in enumerate([(207,'#575b70','#747288'),(236,'#3b555d','#526c68'),(259,'#304e48','#45645a')]):
    pts=[(-25,base)]+[(x,base-rng.randrange(18,95)) for x in range(0,700,43)]+[(665,SH),(-25,SH)]; d.polygon(pts,fill=col)
    for x,y in pts[1:-2]: d.line((x,y,x+15,y+18),fill=hi,width=3)
save(far,S/'mountains.png')
mid=Image.new('RGBA',(SW,SH)); d=ImageDraw.Draw(mid)
for k in range(6):
    y=192+k*15; points=[(x,y+round(8*math.sin(x/85+k))) for x in range(-10,660,10)]; d.polygon(points+[(650,SH),(-10,SH)],fill=['#536b48','#657b49','#7c8a4a'][k%3]); d.line(points,fill='#a4a35d',width=2)
    for j in range(60):
        x=rng.randrange(SW); yy=y+round(8*math.sin(x/85+k))+rng.randrange(2,11); d.line((x,yy,x+1,yy-3),fill='#314e40')
def house(x,y,scale=1):
    def P(pts):return [(x+int(a*scale),y+int(b*scale)) for a,b in pts]
    d.polygon(P([(5,28),(81,28),(81,69),(5,69)]),fill='#a07a52',outline='#493a33'); d.polygon(P([(-6,30),(14,8),(49,1),(88,23),(98,31)]),fill='#493c39',outline='#302c2c'); d.line(P([(-6,30),(98,31)]),fill='#d6ac69',width=2)
    for yy in range(35,69,5): d.line(P([(7,yy),(80,yy)]),fill='#795739')
    for xx in (13,68): d.line(P([(xx,69),(xx,80)]),fill='#483a32',width=3)
    d.polygon(P([(31,45),(49,45),(49,69),(31,69)]),fill='#44392d'); d.polygon(P([(57,42),(73,42),(73,54),(57,54)]),fill='#f0c37b');
    for yy in range(12,28,4): d.line(P([(20,yy),(70,yy+2)]),fill='#70534a')
house(45,169,1.1);house(175,190,.72);house(490,181,.95)
for x in (13,25,605,622,632):
    y=rng.randrange(116,160); d.line((x,281,x+7,y),fill='#354d39',width=5); d.line((x+2,281,x+9,y),fill='#789055',width=2)
    for yy in range(y+7,270,19): d.line((x+4,yy,x+8,yy),fill='#c1b77a',width=2); d.polygon([(x+5,yy),(x-17,yy-9),(x-24,yy-3),(x-5,yy+2)],fill='#456a46'); d.polygon([(x+5,yy),(x+26,yy-12),(x+32,yy-9),(x+12,yy+1)],fill='#759052')
save(mid,S/'village.png')
ground=Image.new('RGBA',(SW,SH)); d=ImageDraw.Draw(ground); d.rectangle((0,278,640,359),fill='#665544'); d.rectangle((0,278,640,282),fill='#c9a16f');
for row in range(5):
    y=284+row*15; d.line((0,y,640,y),fill='#3d3a34',width=2)
    for x in range(-30+(row%2)*21,640,43): d.line((x,y,x-5,y+15),fill='#393a34',width=2); d.line((x+3,y+3,x+26,y+3),fill='#8a7356',width=2)
for _ in range(350):
    x=rng.randrange(640); y=rng.randrange(285,360); d.point((x,y),fill=rng.choice(['#997a56','#453e34','#71654b']))
save(ground,S/'ground.png')
fg=Image.new('RGBA',(SW,SH)); d=ImageDraw.Draw(fg)
for x0 in (0,615):
    for j in range(30):
        x=x0+rng.randrange(-8,28); y=350+rng.randrange(-12,12); d.line((x,y,x+rng.randrange(-9,9),y-rng.randrange(5,20)),fill=rng.choice(['#344d38','#657b42','#8c9952']),width=2)
save(fg,S/'foreground.png')
# FX sprite sheets: six cells each with transparent alpha.
for kind,color in [('hit','#fff1a9'),('guard','#adf4ff'),('maung','#ffd179'),('lightning','#9eefff'),('dust','#bda17b'),('super','#fff2ce'),('projectile','#b5eaff')]:
    im=Image.new('RGBA',(96*8,96))
    for i in range(8):
        f=Image.new('RGBA',(96,96)); d=ImageDraw.Draw(f); r=5+i*5; a=max(0,255-i*27); rgb=tuple(int(color[j:j+2],16) for j in (1,3,5))+(a,)
        if kind=='lightning' or kind=='projectile':
            d.line([(50,2),(36,28),(53,31),(28,55),(48,55),(39,91)],fill=rgb,width=max(1,7-i//2)); d.line([(50,2),(36,28),(53,31),(28,55),(48,55),(39,91)],fill=(255,255,245,a),width=2)
        elif kind=='maung':
            poly(d,[(48-r,48),(48-r//2,48-r),(48-r//3,48-r//2),(48+r//3,48-r//2),(48+r//2,48-r),(48+r,48),(48,48+r)],rgb,rgb); d.line((48-r//2,47,48-r//6,49),fill='#573f36',width=2); d.line((48+r//6,49,48+r//2,47),fill='#573f36',width=2)
        elif kind=='guard': d.ellipse((48-r,48-r,48+r,48+r),outline=rgb,width=3)
        elif kind=='dust':
            for j in range(7):
                x=48+round(math.cos(j*2.4)*r); y=61+round(math.sin(j*2.4)*r*.45); d.ellipse((x-5,y-3,x+5,y+3),fill=rgb)
        else:
            pts=[]
            for j in range(16):
                theta=j*math.pi/8; rr=r if j%2==0 else r*.3; pts.append((48+math.cos(theta)*rr,48+math.sin(theta)*rr))
            d.polygon(pts,fill=rgb)
        im.alpha_composite(f,(96*i,0))
    save(im,A/'effects'/f'{kind}.png')
# UI icons and decorative title mark, no third-party fonts.
for name,col in [('coin','#efbf58'),('lock','#a7a7ae'),('sword','#e6d8b3'),('shield','#8ed2d5'),('bolt','#b1eaff'),('maung','#efc470')]:
    im=Image.new('RGBA',(32,32)); d=ImageDraw.Draw(im)
    if name=='coin': d.ellipse((4,4,27,27),fill='#906039',outline=O,width=2); d.ellipse((7,6,24,25),fill=col,outline='#fff0a7'); d.polygon([(16,9),(21,16),(16,23),(11,16)],fill='#865a35')
    elif name=='lock': d.arc((9,3,23,19),180,360,fill=col,width=4); d.rectangle((6,14,26,27),fill=col,outline=O); d.rectangle((15,18,17,24),fill=O)
    elif name=='sword': d.polygon([(26,3),(24,14),(12,25),(7,20)],fill=col,outline=O); d.line((7,15,17,25),fill='#c99d57',width=3); d.line((12,21,5,28),fill='#684938',width=4)
    elif name=='shield': poly(d,[(5,5),(27,5),(25,19),(16,28),(7,19)],col); d.line((16,7,16,24),fill='#37696e',width=3)
    elif name=='bolt': poly(d,[(17,2),(6,18),(14,18),(11,30),(27,12),(18,12)],col)
    else: poly(d,[(4,5),(11,10),(21,10),(28,5),(28,20),(16,28),(4,20)],col); d.line((8,15,13,17),fill=O,width=2); d.line((19,17,24,15),fill=O,width=2); d.rectangle((14,20,18,22),fill=O)
    save(im,A/'ui'/f'{name}.png')
# BGM and SFX: original synth approximations of plucked strings, metallophone and percussion.
SR=22050; nr=np.random.default_rng(72)
def writewav(path,arr):
    path.parent.mkdir(parents=True,exist_ok=True); arr=np.clip(arr,-1,1); 
    with wave.open(str(path),'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((arr*32767).astype('<i2').tobytes())
def tone(freq,dur,kind):
    t=np.arange(int(SR*dur))/SR; noise=nr.uniform(-1,1,len(t)); a=np.minimum(1,t/.008)
    if kind=='gong': y=(np.sin(2*np.pi*freq*t)+.35*np.sin(2*np.pi*freq*2.71*t))*np.exp(-3*t)
    elif kind=='drum': y=(np.sin(2*np.pi*(freq*t+13*(1-np.exp(-24*t))))*.8+noise*.22)*np.exp(-18*t)
    elif kind=='pluck': y=(np.sin(2*np.pi*freq*t)+.35*np.sin(2*np.pi*freq*2*t)+.16*np.sin(2*np.pi*freq*3*t))*np.exp(-9*t)
    elif kind=='flute': y=(np.sin(2*np.pi*freq*t+.23*np.sin(2*np.pi*5*t))+.12*noise)*np.minimum(1,t/.06)*np.minimum(1,(dur-t)/.08)
    elif kind=='chip': y=np.sign(np.sin(2*np.pi*freq*t))*np.exp(-8*t)*.7
    else: y=noise*np.exp(-10*t)
    return y*a*.55

def bgm(name,bpm,mode,bars=8):
    beat=60/bpm; total=beat*4*bars; arr=np.zeros(int(SR*total)); scale=[261.63,293.66,329.63,392,440] # original pentatonic-inspired, not traditional tuning
    def add(st,y,vol):
        ids=(np.arange(len(y))+int(st*SR))%len(arr); np.add.at(arr,ids,y*vol)
    seq=[0,2,3,2,1,0,4,3,2,1,3,4,3,2,1,0]
    for b in range(bars*4):
        if mode!='defeat': add(b*beat,tone(105 if b%4==0 else 150,.24,'drum'),.55 if mode=='fight' else .22)
        if b%4==0: add(b*beat,tone(65.41,1.7,'gong'),.43)
        for j in range(2):
            k=(b*2+j)%len(seq); f=scale[seq[k]]*(2 if b%8>=4 else 1); add((b+j*.5)*beat,tone(f,beat*.7,'pluck'),.29)
            if mode=='fight': add((b+j*.5)*beat,tone(scale[(b//4)%5]/2,beat*.42,'chip'),.17)
        if b%2==0: add(b*beat,tone(scale[seq[b%16]]*2,beat*1.7,'flute'),.24)
    writewav(A/'audio/bgm'/f'{name}.wav',arr*.7)
for n,b,m in [('select',112,'menu'),('fight',144,'fight'),('victory',132,'menu'),('defeat',72,'defeat')]: bgm(n,b,m,4 if n in ('victory','defeat') else 8)
for n,f,d,k in [('ui_move',660,.09,'chip'),('ui_confirm',880,.15,'pluck'),('ui_back',330,.12,'chip'),('light_hit',160,.12,'drum'),('medium_hit',100,.19,'drum'),('heavy_hit',65,.35,'drum'),('block',420,.15,'gong'),('perfect_block',790,.30,'gong'),('jump',480,.16,'chip'),('land',85,.15,'drum'),('whoosh',220,.18,'noise'),('maung',82,.55,'drum'),('lightning',110,.65,'noise'),('super_kdm',75,1.35,'gong'),('super_zeus',58,1.4,'gong'),('ko',55,.9,'gong'),('countdown',440,.18,'chip'),('fight_start',98,.55,'gong'),('coin',1047,.2,'pluck')]: writewav(A/'audio/sfx'/f'{n}.wav',tone(f,d,k))
# Preview with original starter assets only.
preview=Image.new('RGBA',(640,360));
for f in ('sky','mountains','village','ground','foreground'): preview.alpha_composite(Image.open(S/f'{f}.png'))
for cid,x in [('kdm',205),('zeus',440)]:
    f=fighter(cid,'default','idle',1,6); f=f if cid=='kdm' else f.transpose(Image.Transpose.FLIP_LEFT_RIGHT); preview.alpha_composite(f,(x-64,170))
d=ImageDraw.Draw(preview); d.rectangle((17,15,293,31),fill='#25242a',outline='#e1bc6b',width=2); d.rectangle((347,15,623,31),fill='#25242a',outline='#e1bc6b',width=2); d.rectangle((20,18,290,28),fill='#98b75a'); d.rectangle((350,18,620,28),fill='#98b75a'); d.text((25,36),'KANG DEDI',fill='#fff0c1'); d.text((565,36),'ZEUS',fill='#fff0c1'); d.text((313,17),'99',fill='#fff0c1'); d.text((280,336),'PILAR SUNDA',fill='#fff0c1'); save(preview,ROOT/'ASSET_PREVIEW.png')
print('Generated assets',len(list(A.rglob('*.png'))),len(list(A.rglob('*.wav'))))
