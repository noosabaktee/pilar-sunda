"""Single authoring source for the content catalogs in content/*.json.

Edit the tables in this file, then run:

    python tools/generate_content.py

The script rewrites fighters.json, skins.json, stages.json, combos.json and
techniques.json. The TypeScript registry validates the result at boot and the
unit tests replay every combo route against the simulation.

Frame values are 60 Hz simulation ticks. Damage values are base values before
combo scaling. `verifiedDamage` in COMBOS must be re-measured with
`npm test -- tests/core.test.ts` whenever a move used by that route changes.
"""
from __future__ import annotations

import copy
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content'

# Hitstop per strength class, in ticks.
HITSTOP = {'light': 4, 'medium': 6, 'heavy': 9, 'special': 10, 'super': 12}

# Vertical extent of a melee hitbox by attack level, relative to the feet.
HIT_HEIGHT = {'low': (-22, 0), 'overhead': (-92, -15), 'mid': (-75, -22)}
LAUNCHER_TOP = -120
CINEMATIC_EXTENT = (-165, 0)


def move(id, name, input, animation, frames, damage, stun, reach, level='mid', **extra):
    """Build one move. `frames` is (startup, active, recovery); `stun` is (hitstun, blockstun)."""
    startup, active, recovery = frames
    hitstun, blockstun = stun
    return dict(id=id, name=name, input=input, animation=animation, startup=startup, active=active,
                recovery=recovery, damage=damage, hitstun=hitstun, blockstun=blockstun, reach=reach,
                level=level, **extra)


def with_hitbox(attack):
    """Derive the melee hitbox from reach so the box always ends at the declared reach."""
    if not attack['reach']:
        return attack
    near = 0 if attack['level'] == 'throw' else 12
    top, bottom = HIT_HEIGHT.get(attack['level'], HIT_HEIGHT['mid'])
    if attack.get('launch'):
        top = LAUNCHER_TOP
    if attack.get('cinematic'):
        top, bottom = CINEMATIC_EXTENT
    attack['hitbox'] = [near, top, attack['reach'] - near, bottom - top]
    return attack


# ---------------------------------------------------------------------------
# Normal moves. Every fighter must provide light, medium, heavy, low, air,
# throw and super (see src/core/moves.ts). Each fighter has its own names and
# frame data so the three archetypes feel different in neutral.
# ---------------------------------------------------------------------------

def normals(names, light, medium, heavy, low, air, throw, heavy_cancel):
    """`names` maps move id -> display name. Each move tuple is (frames, damage, stun, reach)."""
    def normal(id, input, level, data, hitstop, sfx, **extra):
        frames, damage, stun, reach = data
        return move(id, names[id], input, id, frames, damage, stun, reach, level,
                    hitstop=hitstop, fx='hit', sfx=sfx, **extra)
    return [
        normal('light', 'L', 'mid', light, HITSTOP['light'], 'light_hit',
               cancel=['medium', 'special1', 'special2', 'super']),
        normal('medium', 'M', 'mid', medium, HITSTOP['medium'], 'medium_hit',
               cancel=['heavy', 'special1', 'special2', 'special3', 'super']),
        normal('heavy', 'H', 'mid', heavy, HITSTOP['heavy'], 'heavy_hit', cancel=heavy_cancel),
        normal('low', '2+H', 'low', low, HITSTOP['heavy'], 'heavy_hit', knockdown=True),
        normal('air', 'air+H', 'overhead', air, HITSTOP['light'], 'light_hit'),
        normal('throw', 'L+M', 'throw', throw, HITSTOP['heavy'], 'heavy_hit', knockdown=True),
    ]


ALL_SPECIALS = ['special1', 'special2', 'special3', 'super']

# KDM: fastest rushdown. Short reach, quick sweep and throw.
KDM_NORMALS = normals(
    {'light': 'Peupeuh Gancang', 'medium': 'Tonjok Lempeng', 'heavy': 'Gebug Maung',
     'low': 'Sapuan Handap', 'air': 'Tajong Luhur', 'throw': 'Banting Pasundan'},
    light=((4, 3, 9), 35, (16, 10), 38),
    medium=((7, 4, 12), 65, (23, 13), 52),
    heavy=((12, 4, 21), 100, (28, 17), 61),
    low=((9, 4, 20), 75, (22, 14), 58),
    air=((7, 5, 12), 75, (19, 14), 55),
    throw=((5, 2, 23), 105, (0, 0), 32),
    heavy_cancel=ALL_SPECIALS,
)

# Zeus: slow, heavy and long-reaching. Every normal trades speed for range.
ZEUS_NORMALS = normals(
    {'light': 'Sentak Petir', 'medium': 'Hantaman Titan', 'heavy': 'Palu Olympus',
     'low': 'Sapuan Badai', 'air': 'Terkam Rajawali', 'throw': 'Cengkeram Dewa'},
    light=((6, 3, 11), 45, (16, 10), 44),
    medium=((9, 4, 14), 75, (23, 13), 58),
    heavy=((14, 4, 23), 110, (28, 17), 67),
    low=((11, 4, 23), 85, (23, 14), 68),
    air=((9, 6, 13), 85, (20, 15), 60),
    throw=((6, 2, 26), 120, (0, 0), 36),
    heavy_cancel=['special1', 'special2', 'super'],
)

# Prabu: balanced footsies. Long sweep and kujang slash, average speed.
PRABU_NORMALS = normals(
    {'light': 'Patuk Elang', 'medium': 'Telapak Karaton', 'heavy': 'Sabet Kujang',
     'low': 'Sapuan Pakuan', 'air': 'Lompatan Lodaya', 'throw': 'Bantingan Raja'},
    light=((5, 3, 9), 40, (16, 10), 38),
    medium=((7, 4, 12), 65, (23, 13), 57),
    heavy=((13, 4, 22), 105, (29, 17), 66),
    low=((10, 4, 21), 80, (22, 14), 65),
    air=((8, 5, 12), 80, (19, 14), 58),
    throw=((5, 2, 24), 110, (0, 0), 34),
    heavy_cancel=ALL_SPECIALS,
)


def special(id, name, input, frames, damage, stun, reach, level='mid', **extra):
    hitstop = HITSTOP['super'] if extra.get('cinematic') else HITSTOP['special']
    return move(id, name, input, id, frames, damage, stun, reach, level, hitstop=hitstop, **extra)


KDM_SPECIALS = [
    special('special1', 'Maung Siliwangi', '236+L', (10, 6, 20), 115, (29, 16), 88, chip=8, fx='maung',
            sfx='maung', dialog='MAUNG SILIWANGI!', forward=22, cancel=['super']),
    special('special2', 'Leuweung Murka', '236+M', (14, 5, 25), 130, (32, 18), 116, chip=10, fx='dust',
            sfx='heavy_hit', dialog='BUMI PASUNDAN!', launch=85, cancel=['super']),
    # Four hits; tuned so the harder Pajajaran Barrage out-damages the 3-hit Maung Rush.
    special('special3', 'Pamungkas Pajajaran', '236+H', (12, 17, 26), 200, (31, 17), 64, chip=12, fx='maung',
            dialog='HAYU, LAWAN!', hitOffsets=[0, 5, 10, 16], cancel=['super']),
    special('special4', 'Amarah Pasundan', '214+L', (18, 1, 21), 0, (0, 0), 0, 'buff',
            buff={'duration': 300, 'damageMultiplier': 1.12}, dialog='SING WANI!', fx='super', meterCost=25),
    special('special5', 'Tapak Siliwangi', '214+M', (4, 12, 25), 110, (26, 16), 57, 'counter',
            dialog='TEU SIEUN!', fx='guard'),
    special('super', 'MODARR SIA!!!', 'S', (8, 21, 35), 300, (38, 22), 96, chip=20, fx='maung',
            sfx='super_kdm', dialog='MODARR SIA!!!', meterCost=100, hitOffsets=[0, 4, 8, 12, 16, 20],
            knockdown=True, cinematic=True),
]

ZEUS_SPECIALS = [
    special('special1', 'Thunderbolt', '236+L', (13, 1, 23), 105, (25, 16), 0, 'projectile',
            projectile={'speed': 6, 'life': 95, 'width': 22, 'height': 13}, chip=7, fx='projectile',
            sfx='lightning', dialog='THUNDERBOLT!'),
    special('special2', 'Wrath of Olympus', '236+M', (17, 5, 29), 145, (31, 18), 103, chip=10, fx='lightning',
            dialog='WRATH OF OLYMPUS!', cancel=['super']),
    special('special3', 'Divine Ascension', '623+H', (9, 7, 29), 130, (29, 17), 65, launch=105, fx='lightning',
            dialog='ASCEND!', cancel=['super']),
    special('special4', "Heaven's Judgment", '214+L', (25, 4, 32), 155, (32, 18), 0, 'targeted',
            target={'telegraphFrames': 25, 'width': 44, 'maxDistance': 210}, chip=11, fx='lightning',
            dialog='JUDGMENT!'),
    special('special5', "God King's Fury", '214+M', (18, 1, 23), 0, (0, 0), 0, 'buff',
            buff={'duration': 300, 'damageMultiplier': 1.15}, meterCost=25, dialog='POWER OF OLYMPUS!', fx='super'),
    special('super', 'Olympus Shall Prevail', 'S', (12, 21, 38), 320, (38, 24), 112, chip=22, fx='lightning',
            sfx='super_zeus', dialog='OLYMPUS SHALL PREVAIL!', meterCost=100, hitOffsets=[0, 5, 10, 15, 20],
            knockdown=True, cinematic=True),
]

PRABU_SPECIALS = [
    special('special1', 'Langkah Lodaya', '236+L', (11, 5, 19), 125, (30, 16), 95, forward=29, chip=7, fx='maung',
            sfx='maung', cancel=['super']),
    special('special2', 'Gelombang Pakuan', '236+M', (15, 5, 24), 138, (30, 18), 108, chip=9, fx='dust',
            sfx='heavy_hit', cancel=['super']),
    # Three hits; tuned so Cakar Karaton clearly out-damages the 3-hit Terjangan Lodaya.
    special('special3', 'Cakar Sang Raja', '236+H', (12, 13, 25), 190, (29, 16), 79, hitOffsets=[0, 6, 12], chip=11,
            fx='maung', cancel=['super']),
    special('special4', 'Wibawa Karaton', '214+L', (19, 1, 20), 0, (0, 0), 0, 'buff',
            buff={'duration': 260, 'damageMultiplier': 1.17}, meterCost=25, fx='super', dialog='PAJAJARAN!'),
    special('special5', 'Gema Mandala', '214+M', (24, 4, 28), 142, (28, 17), 0, 'targeted',
            target={'telegraphFrames': 24, 'width': 52, 'maxDistance': 165}, chip=9, fx='dust'),
    special('super', 'Auman Pajajaran', 'S', (10, 19, 35), 310, (38, 22), 100, hitOffsets=[0, 6, 12, 18], chip=18,
            knockdown=True, cinematic=True, meterCost=100, fx='maung', sfx='maung', dialog='AUMAN PAJAJARAN!'),
]

# Nyi Sekar: story-only hero of Babak II (fictional, inspired by the women's
# militias of 1946). Bamboo spear: quick like KDM, longest normals of the cast,
# slightly less health. No projectile; she closes distance with lunges.
SEKAR_NORMALS = normals(
    {'light': 'Tusuk Gancang', 'medium': 'Sodok Awi', 'heavy': 'Sabet Awi',
     'low': 'Sapuan Awi', 'air': 'Tumbak Luhur', 'throw': 'Bantingan Laskar'},
    light=((4, 3, 10), 34, (16, 10), 46),
    medium=((7, 4, 13), 60, (22, 13), 62),
    heavy=((12, 4, 22), 95, (28, 17), 74),
    low=((9, 4, 21), 72, (22, 14), 72),
    air=((7, 5, 12), 72, (19, 14), 60),
    throw=((5, 2, 23), 100, (0, 0), 32),
    heavy_cancel=ALL_SPECIALS,
)

SEKAR_SPECIALS = [
    special('special1', 'Tumbak Kilat', '236+L', (10, 5, 20), 115, (29, 16), 100, forward=30, chip=7, fx='hit',
            sfx='whoosh', dialog='TUMBAK KILAT!', cancel=['super']),
    special('special2', 'Pager Awi', '236+M', (14, 5, 25), 128, (31, 18), 108, chip=9, fx='dust',
            sfx='heavy_hit', dialog='PAGER AWI!', launch=85, cancel=['super']),
    # Four thrusts; tuned against Tumbak Kilat like the other fighters' multi-hit specials.
    special('special3', 'Hujan Tusukan', '236+H', (12, 15, 26), 188, (30, 17), 82, chip=11, fx='hit',
            dialog='HUJAN TUSUKAN!', hitOffsets=[0, 4, 9, 14], cancel=['super']),
    special('special4', 'Semangat Laskar', '214+L', (18, 1, 21), 0, (0, 0), 0, 'buff',
            buff={'duration': 280, 'damageMultiplier': 1.14}, meterCost=25, dialog='MERDEKA!', fx='super'),
    special('special5', 'Tangkis Awi', '214+M', (4, 12, 25), 105, (26, 16), 66, 'counter',
            dialog='ULAH SIEUN!', fx='guard'),
    special('super', 'Api Parahyangan', 'S', (9, 20, 35), 300, (38, 22), 104, chip=20, fx='super',
            sfx='super_kdm', dialog='API PARAHYANGAN!', meterCost=100, hitOffsets=[0, 5, 10, 15, 19],
            knockdown=True, cinematic=True),
]

FIGHTERS = [
    dict(id='kdm', name='Kang Dedi Mulyadi', title='The Guardian of Sunda', unlocked=True, hp=1000,
         walk=2.2, backwalk=1.7, dash=4.7, jumpVelocity=-8.9, gravity=.39,
         pushbox=[-14, -83, 28, 83], hurtbox=[-19, -95, 38, 95], palette='#e5ba63',
         moves=KDM_NORMALS + KDM_SPECIALS, taunts=['HAYU ATUH!', 'SING WANI!'], victory='JAGA TANAH SUNDA!'),
    dict(id='zeus', name='Zeus', title='The King of Olympus', unlocked=True, hp=1050,
         walk=1.8, backwalk=1.4, dash=3.9, jumpVelocity=-8.3, gravity=.39,
         pushbox=[-16, -85, 32, 85], hurtbox=[-21, -99, 42, 99], palette='#8edfff',
         moves=ZEUS_NORMALS + ZEUS_SPECIALS, taunts=['FACE THE STORM!'], victory='OLYMPUS STANDS!'),
    dict(id='prabu', name='Prabu Siliwangi', title='Raja Pajajaran', unlocked=True, hp=1020,
         walk=2.0, backwalk=1.55, dash=4.3, jumpVelocity=-8.6, gravity=.39,
         pushbox=[-14, -83, 28, 83], hurtbox=[-19, -97, 38, 97], palette='#63b393',
         moves=PRABU_NORMALS + PRABU_SPECIALS, taunts=['PAKUAN SIAGA!'], victory='PAJAJARAN JAYA!'),
    dict(id='sekar', name='Nyi Sekar', title='Laskar Kota Kembang', unlocked=True, hp=980,
         walk=2.3, backwalk=1.8, dash=4.9, jumpVelocity=-9.0, gravity=.39,
         pushbox=[-13, -80, 26, 80], hurtbox=[-18, -92, 36, 92], palette='#d9544a',
         moves=SEKAR_NORMALS + SEKAR_SPECIALS, taunts=['ULAH SIEUN!'], victory='KOTA IEU MILIK URANG!',
         storyOnly=True),
]

# ---------------------------------------------------------------------------
# Costumes. `hudFace` is the top-left corner of the 114x114 face crop in the
# 208x154 selection portrait; the HUD reduces it 3:1 to a 38x38 icon.
# ---------------------------------------------------------------------------
DEFAULT_HUD_FACE = [47, 0]
COSTUMES = {
    'kdm': [('default', 'Pangsi Putih', 0), ('maung-emas', 'Dinas Gubernur', 300),
            ('wengi-pajajaran', 'Seragam Linmas', 500)],
    'zeus': [('default', 'Olympian Gold', 0), ('olympus-royal', 'Hoplites Perunggu', 300),
             ('storm-king', 'Jubah Badai', 500)],
    'prabu': [('default', 'Mahkota Pakuan', 0), ('senapati', 'Senapati Pakuan', 300)],
}
# Adventure cast drawn by tools/draw_story_cast.py. Enemies borrow the fighter's
# moves; townspeople only stand, walk and talk. None of them appear in the shop
# or on character select, and they cannot be owned.
STORY_COSTUMES = {
    'zeus': [('admin-judol', 'Admin Judol'), ('pemanah-kala', 'Pemanah Kala'), ('serdadu-kompeni', 'Serdadu Kompeni')],
    'prabu': [('senapati-kalamerta', 'Senapati Kalamerta'), ('prajurit-kala', 'Prajurit Kala'),
              ('ibu-pedagang', 'Ibu pedagang'), ('pemuda', 'Pemuda'), ('punggawa', 'Punggawa'),
              ('juru-tani', 'Juru tani'), ('warga-bapak', 'Warga (bapak)'), ('warga-ibu', 'Warga (ibu)'),
              ('warga-remaja', 'Warga (remaja)'), ('kapten-vos', 'Kapten Vos'), ('jang-seuneu', 'Jang Seuneu'),
              ('pejuang', 'Pejuang')],
    # Babak II hero: the story-only fighter's own costume.
    'sekar': [('default', 'Laskar 1946')],
}
SKINS = [
    {'id': f'{fighter}:{folder}', 'fighterId': fighter, 'assetFolder': f'characters/{fighter}/{folder}',
     'name': name, 'price': price, 'unlockedByDefault': price == 0, 'cosmeticOnly': True,
     'hudFace': DEFAULT_HUD_FACE}
    for fighter, costumes in COSTUMES.items() for folder, name, price in costumes
] + [
    {'id': f'{fighter}:{folder}', 'fighterId': fighter, 'assetFolder': f'characters/{fighter}/{folder}',
     'name': name, 'price': 0, 'unlockedByDefault': False, 'cosmeticOnly': True, 'storyOnly': True,
     'hudFace': DEFAULT_HUD_FACE}
    for fighter, costumes in STORY_COSTUMES.items() for folder, name in costumes
]

# ---------------------------------------------------------------------------
# Stages
# ---------------------------------------------------------------------------
PASUNDAN_LAYERS = [('sky', 0), ('mountains', .1), ('village', .25), ('ground', 1), ('foreground', 1.1)]
TATAR_PASUNDAN = {
    'id': 'tatar-pasundan', 'name': 'Tatar Pasundan — The Sacred Land', 'unlocked': True,
    'width': 640, 'height': 360, 'groundY': 282, 'bounds': [36, 604], 'spawn': [205, 435],
    'layers': [{'file': f'stages/tatar-pasundan/{name}.png', 'depth': depth, 'parallax': parallax}
               for depth, (name, parallax) in enumerate(PASUNDAN_LAYERS)],
    'bgm': 'audio/bgm/fight.wav',
}
OLYMPUS = dict(TATAR_PASUNDAN, id='olympus', name='Olympus — Kuil Halilintar', bgm='audio/bgm/olympus.wav',
               layers=[{'file': 'stages/olympus/sanctuary.png', 'depth': 0, 'parallax': 0},
                       {'file': 'stages/olympus/marble.png', 'depth': 3, 'parallax': 1}])
# Adventure arenas painted in code by tools/paint_stages.py, split into the same five layers.
PAINTED_STAGES = [
    ('pasar-malam', 'Pasar Malam — Kota Kembang Anyar'),
    ('karaton-pakuan', 'Karaton Pakuan Pasir — Alun-alun'),
    ('leuweung-sagara', 'Leuweung Sagara — Hutan Larangan'),
    ('gerbang-perbatasan', 'Gerbang Perbatasan — Menara Jaga'),
    ('kota-kembang-1946', 'Kota Kembang 1946 — Jalan Raya'),
    ('gudang-mesiu', 'Gudang Mesiu Dayeuh Wetan'),
    ('kota-kembang-hurung', 'Kota Kembang 1946 — Lautan Api'),
]
STAGES = [TATAR_PASUNDAN, OLYMPUS] + [
    dict(TATAR_PASUNDAN, id=stage_id, name=name,
         layers=[{'file': f'stages/{stage_id}/{layer}.png', 'depth': depth, 'parallax': parallax}
                 for depth, (layer, parallax) in enumerate(PASUNDAN_LAYERS)])
    for stage_id, name in PAINTED_STAGES
]

# ---------------------------------------------------------------------------
# Combo routes. verifiedDamage is measured by tests/core.test.ts.
# ---------------------------------------------------------------------------

def combo(fighter, name, steps, difficulty, condition, hits, damage):
    return {'fighterId': fighter, 'name': name, 'steps': steps, 'difficulty': difficulty,
            'condition': condition, 'expectedHits': hits, 'verifiedDamage': damage}


COMBOS = [
    combo('kdm', 'Maung Rush', ['light', 'medium', 'special1'], 'easy',
          'close, all hit; use cancel windows', 3, 185),
    combo('kdm', 'Pajajaran Barrage', ['light', 'medium', 'special3'], 'intermediate',
          'close, all hit', 6, 223),
    combo('kdm', 'Pasundan Pamungkas', ['light', 'medium', 'special3', 'super'], 'advanced',
          'close, meter 100 before super', 12, 328),
    combo('kdm', 'Leuweung Punish', ['medium', 'special2', 'super'], 'advanced',
          'close, cancel into super on last hit; meter 100', 8, 349),
    combo('zeus', 'Thunder Rush', ['light', 'medium', 'special2'], 'easy', 'close, all hit', 3, 228),
    combo('zeus', 'Olympian Ascension', ['medium', 'special3', 'super'], 'advanced',
          'close, meter 100; confirm super can hit launched enemy', 7, 382),
    combo('zeus', 'God King Judgment', ['light', 'medium', 'special2', 'super'], 'advanced',
          'close, meter 100', 8, 389),
    combo('prabu', 'Terjangan Lodaya', ['light', 'medium', 'special1'], 'easy',
          'close, all hit; use cancel windows', 3, 198),
    combo('prabu', 'Cakar Karaton', ['light', 'medium', 'special3'], 'intermediate',
          'close, all hit', 5, 230),
    combo('prabu', 'Gelombang Raja', ['medium', 'special2', 'super'], 'advanced',
          'close, cancel into super on last hit; meter 100', 6, 389),
    combo('prabu', 'Pamungkas Pakuan', ['light', 'medium', 'special3', 'super'], 'advanced',
          'close, meter 100 before super', 9, 352),
]

# ---------------------------------------------------------------------------
# Shop techniques for the 214+H slot. The 400-coin combo costs meter so it
# cannot replace the free starter as a no-risk damage button.
# ---------------------------------------------------------------------------
TECHNIQUE_HITSTOP = HITSTOP['special']
COMBO_TECHNIQUE_METER = 30


def technique(id, fighter, name, kind, price, base, damage, offsets, sequence, meter=0):
    return {'id': id, 'fighterId': fighter, 'name': name, 'kind': kind, 'price': price, 'baseMove': base,
            'damage': damage, 'hitOffsets': offsets, 'sequence': sequence, 'meterCost': meter,
            'hitstop': TECHNIQUE_HITSTOP}


# (fighter, starter, 150-coin strike, 400-coin combo, poses shown by the combo's three hits)
TECHNIQUE_TIERS = [
    ('kdm', ('tapak', 'Tapak Pamuka'), ('sapu', 'Sapu Leuweung'), ('tri-maung', 'Tiga Cakar Maung'),
     ['light', 'medium', 'special3']),
    ('zeus', ('tinju', 'Tinju Awan'), ('guntur', 'Hantam Guntur'), ('tri-olympus', 'Trilogi Olympus'),
     ['light', 'heavy', 'special2']),
    ('prabu', ('tapak-raja', 'Tapak Raja'), ('hentak-pakuan', 'Hentak Pakuan'), ('tri-lodaya', 'Tri Lodaya'),
     ['light', 'medium', 'special3']),
]
TECHNIQUES = []
for fighter, starter, strike, tri, poses in TECHNIQUE_TIERS:
    TECHNIQUES += [
        technique(f'{fighter}:{starter[0]}', fighter, starter[1], 'jurus', 0, 'medium', 85, [0], ['medium']),
        technique(f'{fighter}:{strike[0]}', fighter, strike[1], 'jurus', 150, 'special2', 155, [0], ['special2']),
        technique(f'{fighter}:{tri[0]}', fighter, tri[1], 'kombo', 400, 'special2', 240, [0, 6, 12], poses,
                  meter=COMBO_TECHNIQUE_METER),
    ]


def write(name, data):
    (CONTENT / name).write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def main():
    fighters = copy.deepcopy(FIGHTERS)
    for fighter in fighters:
        fighter['moves'] = [with_hitbox(attack) for attack in fighter['moves']]
    write('fighters.json', fighters)
    write('skins.json', SKINS)
    write('stages.json', STAGES)
    write('combos.json', COMBOS)
    write('techniques.json', TECHNIQUES)


if __name__ == '__main__':
    main()
