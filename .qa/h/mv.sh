cd /tmp/qa/h; ./run.sh move n 14 160 36; ./run.sh move o 7 200 36; ./run.sh move m 14 260 18; cd /tmp/qa; python3 crop.py c_n.png 230 0 210 200 2 n_t.png n_one.png n_two.png; python3 crop.py c_o.png 350 170 210 200 2 o_t.png o_one.png o_two.png;  python3 - <<'P'
from PIL import Image
ims=[Image.open(f'/tmp/qa/c_{t}.png') for t in ('n','o')]
o=Image.new('RGB',(ims[0].width,sum(i.height+8 for i in ims))); y=0
for i in ims: o.paste(i,(0,y)); y+=i.height+8
o.save('/tmp/qa/crop3.png')
P
