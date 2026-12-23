import sys; sys.path.insert(0,"/tmp/zig")
from PIL import Image
# crop.py in out x y w h zoom
a=sys.argv; i=Image.open(a[1]).convert("RGB"); x,y,w,h=map(int,a[3:7]); z=float(a[7]) if len(a)>7 else 2
i.crop((x,y,x+w,y+h)).resize((int(w*z),int(h*z)),Image.NEAREST).save(a[2])
