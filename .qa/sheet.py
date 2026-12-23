import sys; from PIL import Image
out,cols,h,*fs=sys.argv[1:]; cols=int(cols); h=int(h); ims=[Image.open('/tmp/qa/'+f).convert('RGB') for f in fs]; ims=[i.resize((int(i.width*h/i.height),h)) for i in ims]; rows=[ims[k:k+cols] for k in range(0,len(ims),cols)]
o=Image.new('RGB',(max(sum(i.width+6 for i in r) for r in rows),(h+6)*len(rows)),(255,0,255)); y=0
for r in rows:
    x=0
    for i in r: o.paste(i,(x,y)); x+=i.width+6
    y+=h+6
o.save('/tmp/qa/'+out)
