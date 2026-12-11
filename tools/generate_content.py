from pathlib import Path
import json
R=Path(__file__).resolve().parents[1]; C=R/'content'
def dump(name,obj): (C/name).write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
def move(id,name,input,anim,start,active,recovery,damage,stun,block,reach,level='mid',**kw):
    return dict(id=id,name=name,input=input,animation=anim,startup=start,active=active,recovery=recovery,damage=damage,hitstun=stun,blockstun=block,reach=reach,level=level,**kw)
base=[move('light','Jab','L','light',4,3,9,35,16,10,38,cancel=['medium','special1','special2','super']),move('medium','Straight','M','medium',7,4,12,65,23,13,52,cancel=['heavy','special1','special2','special3','super']),move('heavy','Power strike','H','heavy',12,4,21,100,28,17,61,cancel=['special1','special2','special3','super']),move('low','Sweep','2+H','low',9,4,20,75,22,14,58,'low',knockdown=True),move('air','Jump strike','air+H','air',7,5,12,75,19,14,55,'overhead'),move('throw','Throw','L+M','throw',5,2,23,105,0,0,32,'throw',knockdown=True)]
k=[move('special1','Maung Siliwangi','236+L','special1',10,6,20,115,29,16,88,chip=8,fx='maung',sfx='maung',dialog='MAUNG SILIWANGI!',forward=22,cancel=['super']),move('special2','Leuweung Murka','236+M','special2',14,5,25,130,32,18,116,chip=10,fx='dust',sfx='heavy_hit',dialog='BUMI PASUNDAN!',launch=85,cancel=['super']),move('special3','Pamungkas Pajajaran','236+H','special3',12,17,26,150,31,17,64,chip=10,fx='maung',dialog='HAYU, LAWAN!',hitOffsets=[0,5,10,16],cancel=['super']),move('special4','Amarah Pasundan','214+L','special4',18,1,21,0,0,0,0,'buff',buff={'duration':300,'damageMultiplier':1.12},dialog='SING WANI!',fx='super',meterCost=25),move('special5','Tapak Siliwangi','214+M','special5',4,12,25,110,26,16,57,'counter',dialog='TEU SIEUN!',fx='guard'),move('super','MODARR SIA!!!','S','super',8,21,35,300,38,22,96,chip=20,fx='maung',sfx='super_kdm',dialog='MODARR SIA!!!',meterCost=100,hitOffsets=[0,4,8,12,16,20],knockdown=True,cinematic=True)]
z=[move('special1','Thunderbolt','236+L','special1',13,1,23,105,25,16,0,'projectile',projectile={'speed':6,'life':95,'width':22,'height':13},chip=7,fx='projectile',sfx='lightning',dialog='THUNDERBOLT!'),move('special2','Wrath of Olympus','236+M','special2',17,5,29,145,31,18,103,chip=10,fx='lightning',dialog='WRATH OF OLYMPUS!',cancel=['super']),move('special3','Divine Ascension','623+H','special3',9,7,29,130,29,17,65,launch=105,fx='lightning',dialog='ASCEND!',cancel=['super']),move('special4',"Heaven's Judgment",'214+L','special4',25,4,32,155,32,18,0,'targeted',target={'telegraphFrames':25,'width':44,'maxDistance':210},chip=11,fx='lightning',dialog='JUDGMENT!'),move('special5',"God King's Fury",'214+M','special5',18,1,23,0,0,0,0,'buff',buff={'duration':300,'damageMultiplier':1.15},meterCost=25,dialog='POWER OF OLYMPUS!',fx='super'),move('super','Olympus Shall Prevail','S','super',12,21,38,320,38,24,112,chip=22,fx='lightning',sfx='super_zeus',dialog='OLYMPUS SHALL PREVAIL!',meterCost=100,hitOffsets=[0,5,10,15,20],knockdown=True,cinematic=True)]
# Per-character normals deliberately differ; start/active/recovery are 60 Hz simulation frames.
import copy
zb=copy.deepcopy(base)
for m in zb:
    if m['id'] in ['light','medium','heavy']: m['startup']+=2; m['damage']+=10; m['reach']+=6; m['recovery']+=2
for m in zb:
    if m['id']=='heavy': m['cancel']=['special1','special2','super']
for m in [*base,*zb]:
    if m['id'] in ['light','medium','heavy','low','air','throw']: m.setdefault('fx','hit'); m.setdefault('sfx', 'heavy_hit' if m['id'] in ('heavy','throw','low') else 'medium_hit' if m['id']=='medium' else 'light_hit')
fighters=[dict(id='kdm',name='Kang Dedi Mulyadi',title='The Guardian of Sunda',unlocked=True,hp=1000,walk=2.2,backwalk=1.7,dash=4.7,jumpVelocity=-8.9,gravity=.39,pushbox=[-14,-83,28,83],hurtbox=[-19,-95,38,95],palette='#e5ba63',moves=base+k,taunts=['HAYU ATUH!','SING WANI!'],victory='JAGA TANAH SUNDA!'),dict(id='zeus',name='Zeus',title='The King of Olympus',unlocked=True,hp=1050,walk=1.8,backwalk=1.4,dash=3.9,jumpVelocity=-8.3,gravity=.39,pushbox=[-16,-85,32,85],hurtbox=[-21,-99,42,99],palette='#8edfff',moves=zb+z,taunts=['FACE THE STORM!'],victory='OLYMPUS STANDS!')]
# The royal fighter trades walking speed for forward reach and a delayed ground strike.
prabu_normals = copy.deepcopy(base)
for attack in prabu_normals:
    if attack['id'] == 'light':
        attack.update(name='Patuk Elang', damage=40, startup=5)
    if attack['id'] == 'medium':
        attack.update(name='Telapak Karaton', reach=57)
prabu_specials = [
    move('special1','Langkah Lodaya','236+L','special1',11,5,19,125,30,16,95,forward=29,chip=7,fx='maung',sfx='maung',cancel=['super']),
    move('special2','Gelombang Pakuan','236+M','special2',15,5,24,138,30,18,108,chip=9,fx='dust',sfx='heavy_hit',cancel=['super']),
    move('special3','Cakar Sang Raja','236+H','special3',12,13,25,155,29,16,79,hitOffsets=[0,6,12],chip=9,fx='maung',cancel=['super']),
    move('special4','Wibawa Karaton','214+L','special4',19,1,20,0,0,0,0,'buff',buff={'duration':260,'damageMultiplier':1.17},meterCost=25,fx='super',dialog='PAJAJARAN!'),
    move('special5','Gema Mandala','214+M','special5',24,4,28,142,28,17,0,'targeted',target={'telegraphFrames':24,'width':52,'maxDistance':165},chip=9,fx='dust'),
    move('super','Auman Pajajaran','S','super',10,19,35,310,38,22,100,hitOffsets=[0,6,12,18],chip=18,knockdown=True,cinematic=True,meterCost=100,fx='maung',sfx='maung',dialog='AUMAN PAJAJARAN!'),
]
fighters.append(dict(id='prabu',name='Prabu Siliwangi',title='Raja Pajajaran',unlocked=True,hp=1020,
    walk=2.0,backwalk=1.55,dash=4.3,jumpVelocity=-8.6,gravity=.39,pushbox=[-14,-83,28,83],
    hurtbox=[-19,-97,38,97],palette='#63b393',moves=prabu_normals+prabu_specials,
    taunts=['PAKUAN SIAGA!'],victory='PAJAJARAN JAYA!'))
for fighter in fighters:
    for attack in fighter['moves']:
        if not attack['reach']:
            continue
        near = 0 if attack['level'] == 'throw' else 12
        top, bottom = {'low':(-22,0), 'overhead':(-92,-15)}.get(attack['level'],(-75,-22))
        if attack.get('launch'):
            top = -120
        if attack.get('cinematic'):
            top, bottom = -165, 0
        attack['hitbox'] = [near,top,attack['reach']-near,bottom-top]
dump('fighters.json',fighters)
dump('skins.json',[{'id':f'{cid}:{sid}','fighterId':cid,'assetFolder':f'characters/{cid}/{sid}','name':name,'price':price,'unlockedByDefault':price==0,'cosmeticOnly':True} for cid,skins in [('kdm',[('default','Pangsi Putih',0),('maung-emas','Dinas Gubernur',300),('wengi-pajajaran','Loreng TNI',500)]),('zeus',[('default','Olympian Gold',0),('olympus-royal','Hoplites Perunggu',300),('storm-king','Jubah Badai',500)]),('prabu',[('default','Mahkota Pakuan',0),('senapati','Senapati Pakuan',300)])] for sid,name,price in skins])
pasundan = {'id':'tatar-pasundan','name':'Tatar Pasundan — The Sacred Land','unlocked':True,'width':640,'height':360,'groundY':282,'bounds':[36,604],'spawn':[205,435],'layers':[{'file':f'stages/tatar-pasundan/{name}.png','depth':i,'parallax':parallax} for i,(name,parallax) in enumerate([('sky',0),('mountains',.1),('village',.25),('ground',1),('foreground',1.1)])],'bgm':'audio/bgm/fight.wav'}
olympus = dict(pasundan, id='olympus', name='Olympus — Kuil Halilintar', layers=[
    dict(file='stages/olympus/sanctuary.png', depth=0, parallax=0),
    dict(file='stages/olympus/marble.png', depth=3, parallax=1)])
dump('stages.json', [pasundan, olympus])
combos = [
{'fighterId':'kdm','name':'Maung Rush','steps':['light','medium','special1'],'difficulty':'easy','condition':'close, all hit; use cancel windows','expectedHits':3},
{'fighterId':'kdm','name':'Pajajaran Barrage','steps':['light','medium','special3'],'difficulty':'intermediate','condition':'close, all hit','expectedHits':6},
{'fighterId':'kdm','name':'Pasundan Pamungkas','steps':['light','medium','special3','super'],'difficulty':'advanced','condition':'close, meter 100 before super','expectedHits':12},
{'fighterId':'kdm','name':'Leuweung Punish','steps':['medium','special2','super'],'difficulty':'advanced','condition':'close, cancel into super on last hit; meter 100','expectedHits':8},
{'fighterId':'zeus','name':'Thunder Rush','steps':['light','medium','special2'],'difficulty':'easy','condition':'close, all hit','expectedHits':3},
{'fighterId':'zeus','name':'Olympian Ascension','steps':['medium','special3','super'],'difficulty':'advanced','condition':'close, meter 100; confirm super can hit launched enemy','expectedHits':7},
{'fighterId':'zeus','name':'God King Judgment','steps':['light','medium','special2','super'],'difficulty':'advanced','condition':'close, meter 100','expectedHits':8}]
for combo,damage in zip(combos,[185,189,294,349,228,382,389]):
    combo['verifiedDamage'] = damage
combos.append(dict(fighterId='prabu',name='Terjangan Lodaya',steps=['light','medium','special1'],
    difficulty='easy',condition='close, all hit; use cancel windows',expectedHits=3,verifiedDamage=198))
dump('combos.json',combos)
