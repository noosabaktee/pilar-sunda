"""Pack original, artist-reviewed raster poses to PILAR SUNDA's fixed runtime frames.

Run the default review pass before building strips. Source artwork is retained in
references/. This tool crops, indexes colors and registers existing drawings.
"""
from pathlib import Path
import argparse
import json
import math
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
REF = ROOT / "references"
LIVE = ROOT / "public/assets/characters"
PIXEL = Image.Resampling.NEAREST
# Median cut splits the most populous colour boxes first. On the Linmas masters
# the broad sage gradients absorbed the small skin areas (green faces and hands
# in the medium punch). Max coverage keeps minority hues; other costumes keep
# median cut so their reviewed cels stay byte-identical.
QUANTIZER = {("kdm", "wengi-pajajaran"): Image.Quantize.MAXCOVERAGE}
MODEL_SHEETS = ("kdm", "zeus")
# Story fighters drawn by tools/draw_story_cast.py borrow strip lengths from a roster fighter.
TEMPLATE = {"sekar": "prabu"}
CANON = {
    "kdm": {"portrait": (24, 6, 582, 570), "idle": (570, 106, 1200, 909), "height": 98},
    "zeus": {"portrait": (2, 7, 474, 606), "idle": (467, 151, 981, 898), "height": 103},
}

def matte(source, key, cutoff=128, largest=True):
    image = source.convert("RGBA")
    mask = bytearray(image.width * image.height)
    for i, (r, g, b, a) in enumerate(image.getdata()):
        if key == "teal":
            bg = g > r + 11 and b > r + 11 and g >= b - 13
        elif key == "pink":
            bg = r > g + 42 and b > g + 33
        else:
            bg = False
        mask[i] = 255 if a >= cutoff and not bg else 0
    if largest:
        # One character per crop. Adjacent studies and disconnected FX belong
        # to the reference sheet, while actual projectiles render independently.
        w, h = image.size
        best = []
        for start in range(len(mask)):
            if mask[start] != 255:
                continue
            group = [start]
            mask[start] = 1
            for pos in group:
                x = pos % w
                neighbors = ((pos - 1 if x else -1), (pos + 1 if x+1 < w else -1), pos-w, pos+w)
                for n in neighbors:
                    if 0 <= n < w*h and mask[n] == 255:
                        mask[n] = 1
                        group.append(n)
            if len(group) > len(best):
                best = group
        mask = bytearray(w*h)
        for p in best:
            mask[p] = 255
    alpha = Image.frombytes("L", image.size, bytes(mask))
    image.putalpha(alpha)
    return image.crop(alpha.getbbox()) if alpha.getbbox() else image

def cel(image, height, width=118, *, portrait=False, method=Image.Quantize.MEDIANCUT):
    ratio = min(height/image.height, width/image.width)
    size = (max(1,round(image.width*ratio)), max(1,round(image.height*ratio)))
    im = image.resize(size, Image.Resampling.BOX if portrait else PIXEL)
    # Index each drawing after reduction, keeping transparency binary.
    colors = im.convert("RGB").quantize(colors=96 if portrait else 58, method=method, dither=Image.Dither.NONE).convert("RGBA")
    colors.putalpha(im.getchannel("A").point(lambda a: 255 if a >= 128 else 0))
    return colors

def register(image, width=128, height=128, foot=112, shift=0):
    frame = Image.new("RGBA",(width,height))
    x = max(0, min(width-image.width, (width-image.width)//2 + shift))
    frame.alpha_composite(image, (x,foot-image.height))
    return frame

def canonical(fighter):
    art = Image.open(REF/fighter/"canonical-v1.png")
    data = CANON[fighter]
    key = "teal" if fighter == "kdm" else "pink"
    portrait = cel(matte(art.crop(data["portrait"]),key),136,122)
    idle = cel(matte(art.crop(data["idle"]),key),data["height"])
    return register(portrait,122,136,136), register(idle)

def review():
    out = REF/"review"
    out.mkdir(exist_ok=True)
    for fighter in MODEL_SHEETS:
        portrait, idle = canonical(fighter)
        sheet = Image.new("RGB", (780, 585), "#282b2b")
        for image, x, y, zoom in [(portrait,20,20,1),(idle,160,20,1),(portrait,8,170,3),(idle,387,170,3)]:
            sample = image.resize((image.width*zoom,image.height*zoom),PIXEL)
            sheet.paste(sample, (x,y), sample)
        draw = ImageDraw.Draw(sheet)
        draw.text((324,62),"PORTRAIT + IDLE   1x",fill="#eee4c1")
        draw.text((324,80),"Below: nearest-neighbor 3x",fill="#eee4c1")
        sheet.save(out/(fighter+"-portrait-idle.png"))

MOTION_HEIGHTS = (98, 99, 91, 73, 73, 74, 97, 92, 71, 33, 71, 108)

def drawn_height(fighter, skin):
    """Costumes drawn by tools/draw_story_cast.py carry a drawn.json marker. They
    keep one body scale in every pose: each cel is reduced by the same factor,
    chosen so the standing pose (motion cell 0) reaches this height in pixels."""
    marker = art_root(fighter, skin)/"drawn.json"
    return json.loads(marker.read_text(encoding="utf-8"))["standing"] if marker.is_file() else None
NORMAL_HEIGHTS = (95, 95, 94, 92, 98, 96, 76, 61, 84, 70, 89, 91)
SPECIAL_HEIGHTS = (94, 91, 71, 102, 94, 86, 96, 99, 91, 89, 79, 89)

def art_root(fighter, skin):
    return REF/fighter if skin == "default" else REF/fighter/skin

def cells(fighter, name, skin):
    sheet = Image.open(art_root(fighter, skin)/(name+".png"))
    width, height = sheet.size
    # The opaque white backing on the KDM movement master has a separate alpha
    # range. Sampled figure interiors are 248–252 while the backing is 169–211.
    threshold = 223 if (fighter, name, skin) == ("kdm", "motion", "default") else 177
    ends = [0, 341, 682, 1024]
    if (fighter,name,skin) == ("zeus","motion","default"):
        ends = [0,340,675,1024]
    columns = [0, width//4, width//2, 3*width//4, width]
    if (fighter, skin) == ("kdm", "wengi-pajajaran"):
        # The extended limbs cross the nominal cell borders in these Linmas
        # masters. Split in the transparent gutters shared by all three rows.
        if name == "motion":
            columns[2] = 754 * width // 1536
        elif name == "normal":
            columns[2:4] = [728 * width // 1536, 1100 * width // 1536]
    result = []
    for i in range(12):
        row, col = divmod(i,4)
        box = (columns[col], ends[row]*height//1024, columns[col+1], ends[row+1]*height//1024)
        result.append(matte(sheet.crop(box), "alpha", threshold))
    return result

def atlas_cels(fighter, group, heights, skin, offset=0):
    result = []
    method = QUANTIZER.get((fighter, skin), Image.Quantize.MEDIANCUT)
    sources = cells(fighter, group, skin)
    standing = drawn_height(fighter, skin)
    if standing:
        factor = standing / cells(fighter, "motion", skin)[0].height
        heights, offset = [round(s.height * factor) for s in sources], 0
    for source, height in zip(sources, heights):
        image = cel(source, min(110,height+offset),120,method=method)
        result.append(register(image))
    return result

def bend(frame, degrees):
    """Pin the planted foot while carrying the body forward into a follow-through."""
    slope = math.tan(math.radians(degrees))
    return frame.transform(frame.size,Image.Transform.AFFINE,(1,slope,-112*slope,0,1,0),PIXEL)

def breathe(frame, pixels):
    bounds = frame.getbbox()
    body = frame.crop(bounds)
    body = body.resize((body.width, max(1,body.height+pixels)),PIXEL)
    result = Image.new("RGBA",frame.size)
    result.alpha_composite(body,(bounds[0],bounds[3]-body.height))
    return result

def keyframes(fighter, skin):
    tall = 4 if fighter=="zeus" else 0
    motion = atlas_cels(fighter,"motion",MOTION_HEIGHTS,skin,tall)
    idle = canonical(fighter)[1] if skin == "default" and fighter in CANON else motion[0]
    movement = {
        "idle":[breathe(idle,n) for n in (0,0,-1,-2,-1,0)],
        "walk":[motion[i] for i in (0,0,1,1,2,2,0,0)],
        "backwalk":[motion[i] for i in (2,2,1,1,0,0,1,1)],
        "dash":[idle,bend(motion[4],5),motion[3],bend(motion[3],3),motion[2],motion[0]],
        "crouch":[breathe(idle,-9),breathe(motion[4],3),motion[4]],
        "jump":[motion[1],motion[5],breathe(motion[5],-2),motion[5],motion[1],motion[4]],
        "block":[bend(motion[6],-3),motion[6],breathe(motion[6],-1),motion[6]],
        "hit":[motion[7],bend(motion[7],-3),motion[7],breathe(motion[7],-2)],
        "knockdown":[motion[7],motion[8],bend(motion[8],-5),motion[9],breathe(motion[9],-2),motion[9],motion[9],motion[9]],
        "getup":[motion[9],motion[10],motion[10],motion[4],motion[0],idle],
        "victory":[idle,motion[0],motion[11],breathe(motion[11],-1),motion[11],motion[11],motion[11],motion[11]],
        "defeat":[motion[7],motion[8],motion[9],breathe(motion[9],-1),motion[9]],
    }
    normal_heights = NORMAL_HEIGHTS if fighter!='zeus' else (101,101,101,96,101,100,75,74,91,78,101,90)
    special_heights = SPECIAL_HEIGHTS if fighter!='zeus' else (101,101,88,84,77,106,102,99,101,104,80,107)
    normals = atlas_cels(fighter,'normal',normal_heights,skin)
    specials = atlas_cels(fighter,'special',special_heights,skin)
    attacks = dict(zip(["light","medium","heavy","low","air","throw"],zip(normals[::2],normals[1::2])))
    attacks.update(zip(["special1","special2","special3","special4","special5","super"],zip(specials[::2],specials[1::2])))
    return idle,movement,attacks

def attack_strip(move, n, idle, poses):
    windup, impact = poses
    peak = max(1,round(n*.32))
    recover = min(n-1,max(peak+1,round(n*.70)))
    poses = []
    for i in range(n):
        if i < peak:
            poses.append(bend(windup,-2*i/max(1,peak-1)))
        elif i < recover:
            cycle = i-peak
            if len(move.get("hitOffsets",[]))>1 and cycle%3==2:
                poses.append(bend(windup,3))
            else:
                poses.append(bend(impact,2 if cycle%2 else 0))
        else:
            poses.append(idle if i==n-1 else bend(windup,2*(n-i)/n))
    return poses,{"impact":peak,"recover":recover}

def pack_selection_portraits(fighter_id=None, skin_id=None):
    skins = json.loads((ROOT/"content/skins.json").read_text(encoding="utf-8"))
    for skin in skins:
        if fighter_id and skin["fighterId"] != fighter_id or skin_id and skin["id"] != skin_id:
            continue
        folder = ROOT/"public/assets"/skin["assetFolder"]
        master = art_root(skin["fighterId"], folder.name)/"selection-chest.png"
        with Image.open(master) as source:
            bust = cel(matte(source, "alpha"), height=146, width=192, portrait=True)
        register(bust, width=208, height=154, foot=154).save(folder/"selection.png", optimize=True)

def pack(fighter_id=None, skin_id=None):
    if not (REF/"starter-characters-v1.zip").is_file():
        raise RuntimeError("Preserve the supplied character archive before replacing runtime strips.")
    fighters = json.loads((ROOT/"content/fighters.json").read_text())
    skins = json.loads((ROOT/"content/skins.json").read_text())
    for fighter in fighters:
        fid = fighter["id"]
        if fighter_id and fid != fighter_id:
            continue
        moves = {m["animation"]:m for m in fighter["moves"]}
        for skin in (s for s in skins if s["fighterId"]==fid and (not skin_id or s["id"]==skin_id)):
            folder = ROOT/"public/assets"/skin["assetFolder"]
            if not (folder/"animations.json").is_file():
                # A new costume starts from the default costume's timing; a new
                # fighter's first costume starts from its template fighter's.
                folder.mkdir(parents=True, exist_ok=True)
                source = LIVE/fid/"default"/"animations.json"
                if not source.is_file():
                    source = LIVE/TEMPLATE[fid]/"default"/"animations.json"
                (folder/"animations.json").write_text(source.read_text())
            idle,movement,attacks = keyframes(fid, folder.name)
            meta_path = folder/"animations.json"
            metadata = json.loads(meta_path.read_text())
            for name, meta in metadata.items():
                if name in attacks:
                    frames, phases = attack_strip(moves[name],meta["frames"],idle,attacks[name])
                    meta["phases"] = phases
                else:
                    frames = movement[name]
                if len(frames)!=meta["frames"]:
                    raise ValueError((name,len(frames),meta["frames"]))
                strip = Image.new("RGBA",(128*len(frames),128))
                for i,frame in enumerate(frames):
                    strip.paste(frame,(128*i,0))
                strip.save(folder/meta["file"],optimize=True)
            meta_path.write_text(json.dumps(metadata,indent=2)+"\n",encoding="utf-8")
        evidence(fid)

def evidence(fighter):
    folders = sorted((LIVE/fighter).iterdir(),key=lambda f:(f.name!="default",f.name))
    page = Image.new("RGB",(6*128,4*151*len(folders)),"#29302d")
    draw=ImageDraw.Draw(page)
    for k,folder in enumerate(folders):
        metadata = json.loads((folder/"animations.json").read_text())
        for i,(name,info) in enumerate(metadata.items()):
            n=info.get("phases",{}).get("impact",info["frames"]//2)
            strip=Image.open(folder/info["file"])
            sample=strip.crop((n*128,0,(n+1)*128,128))
            x=i%6*128; y=(k*4+i//6)*151
            draw.line((x,y+112,x+127,y+112),fill="#596655")
            page.paste(sample,(x,y),sample)
            draw.text((x+4,y+131),name+" / "+str(k+1),fill="#e2dab9")
    page.save(REF/"review"/(fighter+"-all-states.png"))

def check_frames():
    count = 0
    strips = 0
    costumes = sorted(LIVE.glob('*/*/animations.json'))
    silhouettes = {}
    for metadata in costumes:
        with Image.open(metadata.parent/"selection.png") as bust:
            alpha = bust.getchannel("A")
            box = alpha.point(lambda a: 255 if a >= 128 else 0).getbbox()
            if (not box or box[0] < 8 or bust.width - box[2] < 8 or box[1] < 6
                    or bust.height - box[3] > bust.height * .04):
                raise ValueError(f'Selection portrait needs clear shoulder margins, headroom and a chest baseline in {metadata.parent}')
        # Palette-only substitutions share every occupied pixel with another outfit.
        for name in ("selection", "idle", "heavy", "super"):
            with Image.open(metadata.parent/(name + ".png")) as sample:
                outline = sample.getchannel("A").convert("1").tobytes()
            key = (metadata.parent.parent.name, name, outline)
            if key in silhouettes:
                raise ValueError(f'{metadata.parent} duplicates the {name} silhouette of {silhouettes[key]}')
            silhouettes[key] = metadata.parent.name
        for info in json.loads(metadata.read_text(encoding='utf-8')).values():
            path = metadata.parent/info['file']
            with Image.open(path) as sheet:
                for i in range(info['frames']):
                    frame = sheet.crop((128*i,0,128*(i+1),128))
                    alpha = frame.getchannel('A')
                    box = alpha.getbbox()
                    if not box or box[3] != 112 or set(alpha.getdata()) != {0,255}:
                        raise ValueError(f'Empty frame, incorrect foot anchor or nonbinary transparency at {path}, cel {i}')
                    count += 1
                strips += 1
    print(f'PASS: {count} visible cels in {strips} strips have binary alpha and baseline y=112.')
    print(f'PASS: {len(costumes)} selection portraits have clear headroom, shoulder margins and a flush chest baseline.')
    print('PASS: costumes have distinct silhouettes in portraits, idle, heavy and super animations.')

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pack",action="store_true",help="Write reviewed poses into the registered game sheets")
    parser.add_argument("--selection",action="store_true",help="Rebuild chest-up selection portraits")
    parser.add_argument("--check",action="store_true",help="Read runtime frames and verify their transparency and foot registration")
    parser.add_argument("--fighter", choices=[f["id"] for f in json.loads((ROOT/"content/fighters.json").read_text(encoding="utf-8"))], help="Pack only this fighter")
    parser.add_argument("--skin", help="Pack only this costume id, e.g. zeus:admin-judol (needs --fighter)")
    options = parser.parse_args()
    if options.skin and not options.fighter:
        parser.error("--skin needs --fighter")
    if not options.fighter and (options.pack or not (options.check or options.selection)):
        review()
    if options.pack:
        pack(options.fighter, options.skin)
    if options.pack or options.selection:
        pack_selection_portraits(options.fighter, options.skin)
    if options.check:
        check_frames()
