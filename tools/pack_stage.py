"""Build the five Tatar Pasundan parallax layers from the original courtyard painting."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT/'references/stages/tatar-pasundan/courtyard.png'
DEST = ROOT/'public/assets/stages/tatar-pasundan'
W, H, FLOOR = 640, 360, 268

def skyline(points):
    """Interpolate a traced silhouette in native arena coordinates."""
    return [round(y+(v-y)*(x-a)/(b-a)) for (a,y),(b,v) in zip(points,points[1:])
            for x in range(a,b)]

def plane(image, upper, lower, bleed=8):
    layer = Image.new('RGBA',image.size)
    for x,(top,bottom) in enumerate(zip(upper,lower)):
        if top < bottom:
            layer.paste(image.crop((x,top,x+1,bottom)),(x,top))
        if bottom < H and top < bottom:
            ImageDraw.Draw(layer).line((x,bottom,x,min(H-1,bottom+bleed)), fill=image.getpixel((x,bottom-1)))
    return layer

with Image.open(ART) as master:
    original = master.convert('RGB')
    seam = round(original.height*.781)
    native = Image.new('RGB',(W,H))
    for area,box in [((0,0,original.width,seam),(0,0,W,FLOOR)),
                     ((0,seam,original.width,original.height),(0,FLOOR,W,H))]:
        native.paste(original.crop(area).resize((box[2],box[3]-box[1]),Image.Resampling.BOX),box[:2])
    native = native.quantize(colors=112,dither=Image.Dither.NONE).convert('RGBA')

ridge = skyline([(0,106),(126,106),(177,100),(211,99),(242,85),(255,83),(285,95),(314,101),(377,83),(418,70),(445,55),(467,51),(497,65),(541,84),(584,94),(640,98)])
village = skyline([(0,35),(52,57),(96,49),(119,106),(139,122),(170,109),(210,128),(235,145),(294,177),(350,155),(402,157),(455,150),(486,137),(516,114),(543,83),(569,88),(604,110),(640,108)])
# Snap the distant ridge to the first cool mountain-colored pixel near its trace.
for x in range(W):
    for y in range(max(0,ridge[x]-8),min(FLOOR,ridge[x]+9)):
        r,g,b,_ = native.getpixel((x,y))
        if b>g and b>r*.92 and r<189:
            ridge[x]=y
            break
    ridge[x]=min(ridge[x],village[x])

sky=plane(native,[0]*W,ridge,bleed=H)
mountains=plane(native,ridge,village,bleed=18)
settlement=plane(native,village,[FLOOR]*W)
ground=plane(native,[FLOOR]*W,[H]*W)
# Near corner plants sit in front of the floor, clear of the playable fighting area.
near=Image.new('RGBA',native.size)
for coords in [[(0,323),(15,333),(30,333),(54,360),(0,360)],
               [(640,317),(611,329),(592,339),(581,360),(640,360)]]:
    mask=Image.new('L',native.size)
    ImageDraw.Draw(mask).polygon(coords,fill=255)
    near.paste(native,(0,0),mask)
for name,layer in zip(('sky','mountains','village','ground','foreground'),(sky,mountains,settlement,ground,near)):
    layer.save(DEST/(name+'.png'),optimize=True)
